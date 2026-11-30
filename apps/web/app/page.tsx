'use client';

import { useState } from 'react';
import RepoLoader from '@/components/RepoLoader';
import VoiceButton from '@/components/VoiceButton';
import CodeViewer from '@/components/CodeViewer';
import TranscriptPanel from '@/components/TranscriptPanel';
import FileChips from '@/components/FileChips';
import { useRepo } from '@/hooks/useRepo';
import { useVoice } from '@/hooks/useVoice';

export default function HomePage() {
  const { repo, indexRepo, isIndexing, indexProgress } = useRepo();
  const {
    isRecording,
    isProcessing,
    transcript,
    spokenReply,
    highlights,
    citations,
    clarificationChips,
    turns,
    startRecording,
    stopRecording,
  } = useVoice(repo?.id);

  return (
    <main className="flex flex-col h-screen bg-background overflow-hidden">
      {/* ── Header ──────────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🎙️</span>
          <div>
            <h1 className="text-lg font-bold text-foreground leading-none">GitHub Knowledge Assistant</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Talk to any repo. Built for Indian devs.</p>
          </div>
        </div>
        <a
          href="https://github.com/Blue-Spade/github-knowledge-assistant"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          ⭐ Star on GitHub
        </a>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* ── Left Panel: Repo Loader + Voice + Transcript ──────────── */}
        <aside className="w-96 flex flex-col border-r border-border overflow-hidden shrink-0">
          <div className="p-4 border-b border-border">
            <RepoLoader onIndex={indexRepo} isIndexing={isIndexing} progress={indexProgress} repo={repo} />
          </div>

          {repo && (
            <div className="flex flex-col items-center gap-4 py-6 border-b border-border px-4">
              <VoiceButton
                isRecording={isRecording}
                isProcessing={isProcessing}
                onStart={startRecording}
                onStop={stopRecording}
                disabled={!repo || isIndexing}
              />
              <p className="text-xs text-muted-foreground text-center">
                {isRecording ? '🔴 Listening… release Space to send' :
                 isProcessing ? '⚡ Processing…' :
                 'Press Space or click mic to ask a question'}
              </p>
              {clarificationChips && clarificationChips.length > 0 && (
                <FileChips files={clarificationChips} label="Did you mean one of these?" />
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            <TranscriptPanel turns={turns} />
          </div>
        </aside>

        {/* ── Right Panel: Code Viewer ───────────────────────────────── */}
        <main className="flex-1 overflow-hidden">
          {repo ? (
            <CodeViewer
              repoOwner={repo.owner}
              repoName={repo.name}
              highlights={highlights}
              citations={citations}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-6 text-center px-8">
              <div className="text-6xl">🎙️</div>
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-2">Talk to Any GitHub Repo</h2>
                <p className="text-muted-foreground max-w-md">
                  Paste a GitHub URL on the left → index it → ask questions in plain English or Hinglish.
                  Get instant answers with exact file and line citations.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 max-w-sm w-full text-sm">
                {[
                  { q: '"How is this project set up?"', desc: 'Architecture overview' },
                  { q: '"Yeh auth route kahan hai?"', desc: 'Hinglish supported' },
                  { q: '"Check login token expiry"', desc: 'Bug detection' },
                  { q: '"Last 3 commits summary"', desc: 'Commit history' },
                ].map(({ q, desc }) => (
                  <div key={q} className="p-3 rounded-lg bg-card border border-border text-left">
                    <p className="text-foreground font-medium text-xs mb-1">{q}</p>
                    <p className="text-muted-foreground text-xs">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── Status Bar ──────────────────────────────────────────────── */}
      <footer className="px-6 py-2 border-t border-border flex items-center justify-between text-xs text-muted-foreground shrink-0">
        <span>{repo ? `📁 ${repo.filesCount} files indexed — ${repo.owner}/${repo.name}` : 'No repo loaded'}</span>
        <span>Press <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono">Space</kbd> to toggle recording</span>
      </footer>
    </main>
  );
}
