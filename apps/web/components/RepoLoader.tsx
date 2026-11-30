'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface RepoLoaderProps {
  onIndex: (url: string, token?: string) => void;
  isIndexing: boolean;
  progress: number;
  repo: { owner: string; name: string; filesCount: number } | null;
}

export default function RepoLoader({ onIndex, isIndexing, progress, repo }: RepoLoaderProps) {
  const [url, setUrl] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [token, setToken] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    onIndex(url.trim(), token.trim() || undefined);
  };

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit} className="space-y-2">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">GitHub Repository URL</label>
          <input
            type="url"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://github.com/owner/repo"
            className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            disabled={isIndexing}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowToken(!showToken)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {showToken ? '▾' : '▸'} Private repo? Add GitHub Token
        </button>

        <AnimatePresence>
          {showToken && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              <input
                type="password"
                value={token}
                onChange={e => setToken(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxxxxxx"
                className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={isIndexing || !url.trim()}
          className="w-full py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isIndexing ? '⚡ Indexing…' : repo ? '🔄 Re-Index Repo' : '🚀 Index Repo'}
        </button>
      </form>

      {/* Progress bar */}
      <AnimatePresence>
        {isIndexing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-1"
          >
            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-primary rounded-full"
                initial={{ width: '0%' }}
                animate={{ width: `${progress * 100}%` }}
                transition={{ type: 'spring', stiffness: 50 }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {progress < 0.1 ? 'Fetching file tree…' :
               progress < 0.9 ? `Embedding ${Math.round(progress * 100)}% of files…` :
               'Almost ready…'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Repo badge */}
      {repo && !isIndexing && (
        <div className="flex items-center gap-2 p-2 rounded-lg bg-accent/10 border border-accent/20">
          <span className="text-accent text-sm">✓</span>
          <div>
            <p className="text-xs font-medium text-foreground">{repo.owner}/{repo.name}</p>
            <p className="text-xs text-muted-foreground">{repo.filesCount} files ready</p>
          </div>
        </div>
      )}
    </div>
  );
}
