import OpenAI from 'openai';
import FormData from 'form-data';
import axios from 'axios';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

class STTService {
  /**
   * Transcribes audio buffer using OpenAI Whisper.
   * Whisper supports multilingual input including Hindi, Tamil, Telugu + English.
   */
  async transcribe(audioBuffer: Buffer, mimeType: string): Promise<string> {
    // Determine file extension from mime type
    const extMap: Record<string, string> = {
      'audio/webm': 'webm',
      'audio/ogg': 'ogg',
      'audio/wav': 'wav',
      'audio/mp4': 'mp4',
      'audio/mpeg': 'mp3',
      'audio/mp3': 'mp3',
    };
    const ext = extMap[mimeType] || 'webm';

    // Create a File-like object for the OpenAI SDK
    const file = new File([audioBuffer], `audio.${ext}`, { type: mimeType });

    const transcription = await openai.audio.transcriptions.create({
      file,
      model: process.env.WHISPER_MODEL || 'whisper-1',
      language: undefined, // auto-detect (handles Hindi, Tamil, etc.)
      response_format: 'text',
    });

    return (transcription as unknown as string).trim();
  }
}

export const sttService = new STTService();
