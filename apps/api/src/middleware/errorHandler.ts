import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  console.error('[Error]', err.message);

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation error',
      details: err.errors,
    });
  }

  if ('status' in err) {
    return res.status((err as any).status).json({ error: err.message });
  }

  // OpenAI API errors
  if (err.message?.includes('API key')) {
    return res.status(401).json({ error: 'AI service authentication failed. Check your API keys.' });
  }

  if (err.message?.includes('rate limit')) {
    return res.status(429).json({ error: 'AI service rate limit hit. Please try again shortly.' });
  }

  res.status(500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'An internal error occurred.'
      : err.message,
  });
}
