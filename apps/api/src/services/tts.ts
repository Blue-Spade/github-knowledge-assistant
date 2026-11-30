import OpenAI from 'openai';
import axios from 'axios';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

class TTSService {
  /**
   * Converts text to speech audio (base64 encoded).
   * Uses ElevenLabs if configured, falls back to OpenAI TTS.
   */
  async synthesize(text: string): Promise<string> {
    if (process.env.ELEVENLABS_API_KEY) {
      return this.synthesizeElevenLabs(text);
    }
    return this.synthesizeOpenAI(text);
  }

  private async synthesizeOpenAI(text: string): Promise<string> {
    const response = await openai.audio.speech.create({
      model: 'tts-1',
      voice: 'nova', // Clear, natural voice
      input: text,
      response_format: 'mp3',
      speed: 1.0,
    });

    const buffer = Buffer.from(await response.arrayBuffer());
    return buffer.toString('base64');
  }

  private async synthesizeElevenLabs(text: string): Promise<string> {
    const voiceId = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';
    const { data } = await axios.post(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        text,
        model_id: 'eleven_turbo_v2',
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      },
      {
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        responseType: 'arraybuffer',
      }
    );

    return Buffer.from(data).toString('base64');
  }
}

export const ttsService = new TTSService();
