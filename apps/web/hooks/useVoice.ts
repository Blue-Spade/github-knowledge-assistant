import { useState, useRef, useCallback, useEffect } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface Highlight { file: string; startLine: number; endLine: number; }
interface Turn {
  id: string;
  transcript: string;
  spokenReply: string;
  citations: string[];
  latencyMs?: number;
}

export function useVoice(repoId?: string) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [spokenReply, setSpokenReply] = useState('');
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [citations, setCitations] = useState<string[]>([]);
  const [clarificationChips, setClarificationChips] = useState<string[]>([]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>();

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const startRecording = useCallback(async () => {
    if (!repoId) {
      toast.error('Please index a repo first.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
      });

      chunksRef.current = [];
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.start(100);
      mediaRecorderRef.current = mr;
      setIsRecording(true);
    } catch (err) {
      toast.error('Microphone access denied. Please allow mic permissions.');
    }
  }, [repoId]);

  const stopRecording = useCallback(async () => {
    if (!mediaRecorderRef.current || !repoId) return;
    setIsRecording(false);
    setIsProcessing(true);

    await new Promise<void>(resolve => {
      mediaRecorderRef.current!.onstop = () => resolve();
      mediaRecorderRef.current!.stop();
      mediaRecorderRef.current!.stream.getTracks().forEach(t => t.stop());
    });

    try {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      const arrayBuffer = await blob.arrayBuffer();
      const audioBase64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));

      const res = await fetch(`${API}/api/voice/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoId, sessionId, audioBase64, mimeType: 'audio/webm' }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Voice turn failed');
      }

      const data = await res.json();

      setTranscript(data.transcript);
      setSpokenReply(data.spokenReply);
      setHighlights(data.highlights || []);
      setCitations(data.citations || []);
      setClarificationChips(data.clarificationChips || []);
      if (!sessionId) setSessionId(data.sessionId);

      setTurns(prev => [...prev, {
        id: uuidv4(),
        transcript: data.transcript,
        spokenReply: data.spokenReply,
        citations: data.citations || [],
        latencyMs: data.latencyMs,
      }]);

      // Play TTS audio
      if (data.ttsAudioBase64) {
        const audioBlob = new Blob(
          [Uint8Array.from(atob(data.ttsAudioBase64), c => c.charCodeAt(0))],
          { type: 'audio/mpeg' }
        );
        const url = URL.createObjectURL(audioBlob);
        if (audioRef.current) audioRef.current.pause();
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.play().catch(() => {});
        audio.onended = () => URL.revokeObjectURL(url);
      }
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong. Try again.');
    } finally {
      setIsProcessing(false);
    }
  }, [repoId, sessionId]);

  return {
    isRecording, isProcessing, transcript, spokenReply,
    highlights, citations, clarificationChips, turns,
    startRecording, stopRecording,
  };
}
