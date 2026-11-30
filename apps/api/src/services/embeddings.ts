import OpenAI from 'openai';
import { vectorDb } from '../lib/vectordb';
import { githubService, GitHubFile } from './github';
import { prisma } from '../lib/prisma';
import { v4 as uuidv4 } from 'uuid';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const CHUNK_SIZE = parseInt(process.env.CHUNK_SIZE || '512');
const CHUNK_OVERLAP = parseInt(process.env.CHUNK_OVERLAP || '64');

export interface Chunk {
  id: string;
  repoId: string;
  filePath: string;
  content: string;
  startLine: number;
  endLine: number;
  language: string;
}

function detectLanguage(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  const langMap: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
    py: 'python', java: 'java', go: 'go', rs: 'rust', cpp: 'cpp', c: 'c',
    cs: 'csharp', rb: 'ruby', php: 'php', swift: 'swift', kt: 'kotlin',
    md: 'markdown', sql: 'sql', graphql: 'graphql', yaml: 'yaml', yml: 'yaml',
    json: 'json', sh: 'bash', css: 'css', scss: 'scss', html: 'html',
  };
  return langMap[ext] || 'text';
}

function chunkCode(content: string, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP): Array<{ text: string; startLine: number; endLine: number }> {
  const lines = content.split('\n');
  const chunks: Array<{ text: string; startLine: number; endLine: number }> = [];
  let start = 0;

  while (start < lines.length) {
    // Approximate token count: 1 token ≈ 4 chars
    let end = start;
    let charCount = 0;
    while (end < lines.length && charCount < chunkSize * 4) {
      charCount += lines[end].length + 1;
      end++;
    }
    chunks.push({ text: lines.slice(start, end).join('\n'), startLine: start + 1, endLine: end });
    start = end - overlap;
    if (start >= lines.length) break;
  }
  return chunks;
}

class EmbeddingsService {
  async *indexFiles(
    repoId: string,
    owner: string,
    repo: string,
    branch: string,
    files: GitHubFile[],
    githubToken?: string
  ): AsyncGenerator<{ done: number; total: number }> {
    const BATCH_SIZE = 20;
    let done = 0;

    // Ensure Qdrant collection exists
    await vectorDb.ensureCollection();

    // Delete existing embeddings for this repo
    await this.deleteRepoEmbeddings(repoId);

    for (let i = 0; i < files.length; i += BATCH_SIZE) {
      const batch = files.slice(i, i + BATCH_SIZE);
      const allChunks: Chunk[] = [];

      // Fetch file contents
      for (const file of batch) {
        try {
          const content = await githubService.fetchFileContent(file.url, githubToken);
          if (!content.trim()) continue;

          const language = detectLanguage(file.path);
          const rawChunks = chunkCode(content);

          for (const rawChunk of rawChunks) {
            allChunks.push({
              id: uuidv4(),
              repoId,
              filePath: file.path,
              content: rawChunk.text,
              startLine: rawChunk.startLine,
              endLine: rawChunk.endLine,
              language,
            });
          }

          // Upsert file record
          await prisma.repoFile.upsert({
            where: { repoId_path: { repoId, path: file.path } },
            create: {
              id: uuidv4(), repoId, path: file.path,
              language, size: file.size, linesCount: content.split('\n').length,
            },
            update: { language, size: file.size, linesCount: content.split('\n').length },
          });
        } catch {
          // Skip files that fail to fetch
        }
      }

      if (allChunks.length === 0) {
        done += batch.length;
        yield { done, total: files.length };
        continue;
      }

      // Embed in sub-batches (OpenAI allows 2048 items per request)
      const EMBED_BATCH = 100;
      for (let j = 0; j < allChunks.length; j += EMBED_BATCH) {
        const embedBatch = allChunks.slice(j, j + EMBED_BATCH);
        const inputs = embedBatch.map(c => `# ${c.filePath}\n${c.content}`);

        const { data: embeddings } = await openai.embeddings.create({
          model: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
          input: inputs,
        });

        // Store in Qdrant
        await vectorDb.upsertPoints(
          embedBatch.map((chunk, idx) => ({
            id: chunk.id,
            vector: embeddings[idx].embedding,
            payload: {
              repoId: chunk.repoId,
              filePath: chunk.filePath,
              content: chunk.content,
              startLine: chunk.startLine,
              endLine: chunk.endLine,
              language: chunk.language,
            },
          }))
        );
      }

      done += batch.length;
      yield { done, total: files.length };
    }
  }

  async embedQuery(text: string): Promise<number[]> {
    const { data } = await openai.embeddings.create({
      model: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
      input: text,
    });
    return data[0].embedding;
  }

  async deleteRepoEmbeddings(repoId: string): Promise<void> {
    await vectorDb.deleteByRepoId(repoId);
    await prisma.repoFile.deleteMany({ where: { repoId } });
  }
}

export const embeddingsService = new EmbeddingsService();
