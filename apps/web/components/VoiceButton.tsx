'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface VoiceButtonProps {
  isRecording: boolean;
  isProcessing: boolean;
  onStart: () => void;
  onStop: () => void;
  disabled?: boolean;
}

export default function VoiceButton({ isRecording, isProcessing, onStart, onStop, disabled }: VoiceButtonProps) {
  const handleClick = () => {
    if (disabled) return;
    if (isRecording) onStop();
    else onStart();
  };

  // Spacebar shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault();
        if (!disabled && !isRecording && !isProcessing) onStart();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault();
        if (isRecording) onStop();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isRecording, isProcessing, disabled, onStart, onStop]);

  return (
    <div className="relative flex items-center justify-center">
      {/* Pulse rings when recording */}
      <AnimatePresence>
        {isRecording && (
          <>
            <motion.div
              className="absolute rounded-full border-2 border-destructive/60"
              initial={{ width: 64, height: 64, opacity: 0.8 }}
              animate={{ width: 96, height: 96, opacity: 0 }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
            />
            <motion.div
              className="absolute rounded-full border-2 border-destructive/40"
              initial={{ width: 64, height: 64, opacity: 0.6 }}
              animate={{ width: 120, height: 120, opacity: 0 }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut', delay: 0.4 }}
            />
          </>
        )}
      </AnimatePresence>

      {/* Main button */}
      <motion.button
        onClick={handleClick}
        disabled={disabled || isProcessing}
        whileTap={{ scale: 0.92 }}
        className={`
          relative z-10 w-16 h-16 rounded-full flex items-center justify-center
          text-2xl transition-all duration-200 shadow-lg
          ${isRecording
            ? 'bg-destructive text-white shadow-destructive/40'
            : isProcessing
              ? 'bg-muted text-muted-foreground cursor-not-allowed'
              : disabled
                ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-50'
                : 'bg-primary text-white hover:bg-primary/90 shadow-primary/40 cursor-pointer'
          }
        `}
        style={{ boxShadow: isRecording ? '0 0 20px hsl(var(--destructive) / 0.5)' : undefined }}
      >
        {isProcessing ? (
          <svg className="animate-spin w-6 h-6" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : isRecording ? (
          '⏹'
        ) : (
          '🎙️'
        )}
      </motion.button>

      {/* Sound wave bars when recording */}
      <AnimatePresence>
        {isRecording && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute -right-14 flex items-center gap-0.5 h-8"
          >
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="wave-bar" style={{ animationDelay: `${i * 0.1}s` }} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
