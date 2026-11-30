'use client';

import { motion, AnimatePresence } from 'framer-motion';

interface Turn {
  id: string;
  transcript: string;
  spokenReply: string;
  citations: string[];
  latencyMs?: number;
}

interface TranscriptPanelProps {
  turns: Turn[];
}

export default function TranscriptPanel({ turns }: TranscriptPanelProps) {
  if (turns.length === 0) {
    return (
      <div className="p-4 text-center text-xs text-muted-foreground">
        Your conversation will appear here
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3">
      <AnimatePresence initial={false}>
        {[...turns].reverse().map(turn => (
          <motion.div
            key={turn.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-2"
          >
            {/* User turn */}
            <div className="flex justify-end">
              <div className="max-w-[85%] px-3 py-2 rounded-2xl rounded-tr-sm bg-primary/20 border border-primary/30 text-sm text-foreground">
                {turn.transcript}
              </div>
            </div>

            {/* Assistant reply */}
            <div className="flex justify-start">
              <div className="max-w-[90%] space-y-1.5">
                <div className="px-3 py-2 rounded-2xl rounded-tl-sm bg-card border border-border text-sm text-foreground leading-relaxed">
                  {turn.spokenReply}
                </div>
                {turn.citations.length > 0 && (
                  <div className="flex flex-wrap gap-1 px-1">
                    {turn.citations.map(c => (
                      <span
                        key={c}
                        className="px-2 py-0.5 text-xs rounded-full bg-muted border border-border font-mono text-muted-foreground"
                      >
                        📍 {c}
                      </span>
                    ))}
                  </div>
                )}
                {turn.latencyMs && (
                  <p className="text-xs text-muted-foreground px-1">
                    ⚡ {turn.latencyMs}ms
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
