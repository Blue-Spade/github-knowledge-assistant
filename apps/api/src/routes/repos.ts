import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { githubService } from '../services/github';
import { embeddingsService } from '../services/embeddings';
import { prisma } from '../lib/prisma';

export const reposRouter = Router();

const IndexRepoSchema = z.object({
  repoUrl: z.string().url().includes('github.com'),
  githubToken: z.string().optional(),
  branch: z.string().optional().default('main'),
});

/**
 * POST /api/repos/index
 * Fetches, chunks, embeds, and stores repo symbols
 */
reposRouter.post('/index', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { repoUrl, githubToken, branch } = IndexRepoSchema.parse(req.body);

    // Parse owner/repo from URL
    const match = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!match) {
      return res.status(400).json({ error: 'Invalid GitHub URL format.' });
    }
    const [, owner, name] = match;

    // Check if already indexed and fresh (< 1 hour old)
    const existing = await prisma.repo.findUnique({ where: { url: repoUrl } });
    if (existing?.status === 'READY' && existing.indexedAt) {
      const ageMs = Date.now() - existing.indexedAt.getTime();
      if (ageMs < 3_600_000) {
        return res.json({
          repoId: existing.id,
          filesIndexed: existing.filesCount,
          message: `Repo ready — ${existing.filesCount} files loaded. Ask about structure, bugs, or commits.`,
          cached: true,
        });
      }
    }

    // Create / update repo record
    const repo = await prisma.repo.upsert({
      where: { url: repoUrl },
      create: { id: uuidv4(), url: repoUrl, owner, name, branch: branch || 'main', status: 'INDEXING' },
      update: { status: 'INDEXING', branch: branch || 'main' },
    });

    // Stream progress back while indexing
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });

    const send = (data: object) => res.write(`data: ${JSON.stringify(data)}\n\n`);
    send({ stage: 'fetching', message: 'Fetching repository file tree…' });

    // Fetch file list from GitHub
    const files = await githubService.fetchFileTree(owner, name, branch || 'main', githubToken);
    send({ stage: 'chunking', message: `Found ${files.length} files. Chunking and embedding…` });

    // Chunk + embed in batches
    let indexed = 0;
    for await (const progress of embeddingsService.indexFiles(repo.id, owner, name, branch || 'main', files, githubToken)) {
      indexed = progress.done;
      send({ stage: 'embedding', message: `Indexed ${progress.done}/${progress.total} files…`, progress: progress.done / progress.total });
    }

    // Mark repo as ready
    await prisma.repo.update({
      where: { id: repo.id },
      data: { status: 'READY', filesCount: indexed, indexedAt: new Date() },
    });

    send({
      stage: 'done',
      repoId: repo.id,
      filesIndexed: indexed,
      message: `Repo ready — ${indexed} files loaded. Ask about structure, bugs, or commits.`,
    });

    res.end();
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/repos/:repoId
 * Returns repo metadata
 */
reposRouter.get('/:repoId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await prisma.repo.findUnique({
      where: { id: req.params.repoId },
      include: { files: { take: 100 } },
    });
    if (!repo) return res.status(404).json({ error: 'Repo not found.' });
    res.json(repo);
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/repos/:repoId
 * Removes a repo and its embeddings
 */
reposRouter.delete('/:repoId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { repoId } = req.params;
    await embeddingsService.deleteRepoEmbeddings(repoId);
    await prisma.repo.delete({ where: { id: repoId } });
    res.json({ message: 'Repo deleted.' });
  } catch (error) {
    next(error);
  }
});
