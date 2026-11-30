'use client';

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Highlight {
  file: string;
  startLine: number;
  endLine: number;
}

interface CodeViewerProps {
  repoOwner: string;
  repoName: string;
  highlights: Highlight[];
  citations: string[];
}

// Minimal syntax highlighter using Shiki-like approach (inline for client-side)
function highlightCode(code: string, lang: string): string {
  // Simple token coloring for demo — replace with actual Shiki in production
  return code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default function CodeViewer({ repoOwner, repoName, highlights, citations }: CodeViewerProps) {
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const highlightedLineRef = useRef<HTMLDivElement>(null);

  // Update selected file when highlights change
  useEffect(() => {
    if (highlights.length > 0 && highlights[0].file !== selectedFile) {
      setSelectedFile(highlights[0].file);
    }
  }, [highlights]);

  // Fetch file content from GitHub raw
  useEffect(() => {
    if (!selectedFile) return;
    setIsLoading(true);
    const rawUrl = `https://raw.githubusercontent.com/${repoOwner}/${repoName}/main/${selectedFile}`;
    fetch(rawUrl)
      .then(r => r.text())
      .then(text => setFileContent(text))
      .catch(() => setFileContent('// Could not load file content. Check your GitHub token or repo visibility.'))
      .finally(() => setIsLoading(false));
  }, [selectedFile, repoOwner, repoName]);

  // Scroll to highlighted line
  useEffect(() => {
    if (highlightedLineRef.current) {
      highlightedLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [fileContent, highlights]);

  const activeHighlight = highlights.find(h => h.file === selectedFile);
  const lines = fileContent.split('\n');

  return (
    <div className="flex flex-col h-full">
      {/* File tab bar */}
      {highlights.length > 0 && (
        <div className="flex gap-1 px-4 pt-3 pb-0 border-b border-border overflow-x-auto shrink-0">
          {[...new Set(highlights.map(h => h.file))].map(file => (
            <button
              key={file}
              onClick={() => setSelectedFile(file)}
              className={`px-3 py-1.5 text-xs rounded-t-md border-t border-x border-border whitespace-nowrap transition-colors
                ${selectedFile === file
                  ? 'bg-card text-foreground border-b-card'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
            >
              {file.split('/').pop()}
              {highlights.find(h => h.file === file) && (
                <span className="ml-1.5 w-1.5 h-1.5 rounded-full bg-primary inline-block" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* File path breadcrumb */}
      {selectedFile && (
        <div className="px-4 py-2 text-xs text-muted-foreground font-mono border-b border-border shrink-0 flex items-center gap-2">
          <span>📄</span>
          <span>{selectedFile}</span>
          {activeHighlight && (
            <span className="ml-auto text-primary">
              Lines {activeHighlight.startLine}–{activeHighlight.endLine} highlighted
            </span>
          )}
        </div>
      )}

      {/* Code content */}
      <div className="flex-1 overflow-auto font-mono text-sm">
        {isLoading ? (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <svg className="animate-spin mr-2 w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Loading file…
          </div>
        ) : fileContent ? (
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => {
                const lineNum = idx + 1;
                const isHighlighted = activeHighlight &&
                  lineNum >= activeHighlight.startLine &&
                  lineNum <= activeHighlight.endLine;
                return (
                  <tr
                    key={lineNum}
                    ref={isHighlighted && lineNum === activeHighlight?.startLine ? highlightedLineRef as any : null}
                    className={isHighlighted ? 'bg-primary/15 border-l-2 border-primary' : 'hover:bg-muted/30'}
                  >
                    <td className="select-none text-muted-foreground text-right pr-4 pl-4 py-0 w-12 text-xs align-top leading-6">
                      {lineNum}
                    </td>
                    <td className="pr-4 py-0 leading-6 whitespace-pre">
                      <code>{line || ' '}</code>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : selectedFile ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            Select a file to view its contents
          </div>
        ) : null}
      </div>

      {/* Citations footer */}
      {citations.length > 0 && (
        <div className="px-4 py-2 border-t border-border shrink-0">
          <p className="text-xs text-muted-foreground">
            📍 <span className="font-medium text-foreground">Citations: </span>
            {citations.join(' · ')}
          </p>
        </div>
      )}
    </div>
  );
}
