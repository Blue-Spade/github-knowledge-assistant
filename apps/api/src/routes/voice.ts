import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { sttService } from '../services/stt';
import { ragService } from '../services/rag';
import { ttsService } from '../services/tts';
import { prisma } from '../lib/prisma';

export const voiceRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const VoiceTurnSchema = z.object({
  repoId: z.string().uuid(),
  sessionId: z.string().uuid().optional(),
  audioBase64: z.string().optional(),
  mimeType: z.string().optional().default('audio/webm'),
  textFallback: z.string().optional(), // typed fallback if voice fails
});

/**
 * POST /api/voice/turn
 * Full pipeline: STT → symbol match + RAG → short spoken reply + UI highlight payload
 */
voiceRouter.post('/turn', async (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();

  try {
    const { repoId, sessionId, audioBase64, mimeType, textFallback } = VoiceTurnSchema.parse(req.body);

    // Verify repo exists and is ready
    const repo = await prisma.repo.findUnique({ where: { id: repoId } });
    if (!repo) return res.status(404).json({ error: 'Repo not found. Please index it first.' });
    if (repo.status !== 'READY') return res.status(400).json({ error: 'Repo is still being indexed. Please wait.' });

    // --- Step 1: Speech-to-Text ---
    let transcript = textFallback || '';
    if (!transcript && audioBase64) {
      const audioBuffer = Buffer.from(audioBase64, 'base64');
      transcript = await sttService.transcribe(audioBuffer, mimeType || 'audio/webm');
    }

    if (!transcript.trim()) {
      return res.status(400).json({ error: 'Could not understand audio. Please try again.' });
    }

    // --- Step 2: RAG — retrieve relevant chunks and generate answer ---
    const ragResult = await ragService.query({
      repoId,
      repoOwner: repo.owner,
      repoName: repo.name,
      question: transcript,
    });

    // --- Step 3: TTS — convert spoken reply to audio ---
    const ttsAudio = await ttsService.synthesize(ragResult.spokenReply);

    // --- Step 4: Persist turn ---
    const session = sessionId
      ? await prisma.voiceSession.findUnique({ where: { id: sessionId } }) ||
        await prisma.voiceSession.create({ data: { id: uuidv4(), repoId } })
      : await prisma.voiceSession.create({ data: { id: uuidv4(), repoId } });

    await prisma.voiceTurn.create({
      data: {
        id: uuidv4(),
        sessionId: session.id,
        transcript,
        spokenReply: ragResult.spokenReply,
        citations: ragResult.citations,
        highlights: ragResult.highlights,
        latencyMs: Date.now() - startTime,
      },
    });

    // --- Response ---
    res.json({
      sessionId: session.id,
      transcript,
      spokenReply: ragResult.spokenReply,
      ttsAudioBase64: ttsAudio,
      highlights: ragResult.highlights,
      citations: ragResult.citations,
      contextFiles: ragResult.contextFiles,
      clarificationChips: ragResult.clarificationChips,
      latencyMs: Date.now() - startTime,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/voice/transcribe  (audio upload form-data)
 */
voiceRouter.post('/transcribe', upload.single('audio'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio file provided.' });
    const transcript = await sttService.transcribe(req.file.buffer, req.file.mimetype);
    res.json({ transcript });
  } catch (error) {
    next(error);
  }
});
