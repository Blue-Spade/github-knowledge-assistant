import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { embeddingsService } from './embeddings';
import { vectorDb } from '../lib/vectordb';
import { githubService } from './github';
import { prisma } from '../lib/prisma';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MAX_WORDS = parseInt(process.env.SPOKEN_REPLY_MAX_WORDS || '60');

// Hinglish/Tanglish → English normalisation hints
const HINGLISH_MAP: Record<string, string> = {
  'kahan hai': 'where is',
  'kya hai': 'what is',
  'kaise kaam karta hai': 'how does it work',
  'dikhao': 'show me',
  'batao': 'explain',
  'yeh': 'this',
  'woh': 'that',
  'theek hai': 'ok',
  'nahi': 'no',
  'haan': 'yes',
};

function normalizeHinglish(text: string): string {
  let normalized = text.toLowerCase();
  for (const [hin, eng] of Object.entries(HINGLISH_MAP)) {
    normalized = normalized.replace(new RegExp(hin, 'gi'), eng);
  }
  return normalized;
}

export interface RAGResult {
  spokenReply: string;
  citations: string[];
  highlights: Array<{ file: string; startLine: number; endLine: number }>;
  contextFiles: string[];
  clarificationChips?: string[];
}

class RAGService {
  async query(params: {
    repoId: string;
    repoOwner: string;
    repoName: string;
    question: string;
  }): Promise<RAGResult> {
    const { repoId, repoOwner, repoName, question } = params;

    // Normalize Hinglish/Tanglish
    const normalizedQ = normalizeHinglish(question);

    // Embed query
    const queryVector = await embeddingsService.embedQuery(normalizedQ);

    // Vector search — top 8 chunks
    const hits = await vectorDb.search(queryVector, repoId, 8);

    // Handle vague / no-results case
    if (hits.length === 0) {
      const files = await prisma.repoFile.findMany({ where: { repoId }, take: 5 });
      return {
        spokenReply: 'I couldn\'t find a close match. Here are some key files you might want to check.',
        citations: [],
        highlights: [],
        contextFiles: [],
        clarificationChips: files.map(f => f.path),
      };
    }

    // Build context string
    const context = hits
      .map(h => `### ${h.payload.filePath} (lines ${h.payload.startLine}–${h.payload.endLine})\n${h.payload.content}`)
      .join('\n\n---\n\n');

    // Build LLM prompt
    const systemPrompt = `You are a voice assistant that helps developers understand code repositories.
Rules:
- Reply in PLAIN ENGLISH. Max ${MAX_WORDS} words. Never read raw code or punctuation aloud.
- Always cite the EXACT file and line numbers where you found the answer.
- If unsure or if context is incomplete, say "I can't verify this across the full call chain."
- Support Hinglish/Tanglish questions but reply in clear English.
- Format: one or two short sentences + file:line citation.`;

    const userPrompt = `Repository: ${repoOwner}/${repoName}

Relevant code context:
${context}

User question: ${question}

Answer in under ${MAX_WORDS} words, citing exact file and line numbers.`;

    // Try GPT-4o first, fall back to Claude
    let spokenReply: string;
    try {
      const completion = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 150,
        temperature: 0.3,
      });
      spokenReply = completion.choices[0].message.content || '';
    } catch {
      // Fallback to Claude
      const msg = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 150,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      });
      spokenReply = (msg.content[0] as { text: string }).text;
    }

    // Enforce word limit
    const words = spokenReply.split(/\s+/);
    if (words.length > MAX_WORDS) {
      spokenReply = words.slice(0, MAX_WORDS).join(' ') + '…';
    }

    // Build highlights and citations
    const highlights = hits.slice(0, 3).map(h => ({
      file: h.payload.filePath as string,
      startLine: h.payload.startLine as number,
      endLine: h.payload.endLine as number,
    }));

    const citations = highlights.map(h => `${h.file}:${h.startLine}`);
    const contextFiles = [...new Set(hits.map(h => h.payload.filePath as string))];

    return { spokenReply, citations, highlights, contextFiles };
  }
}

export const ragService = new RAGService();
