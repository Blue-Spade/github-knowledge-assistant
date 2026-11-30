import { useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import axios from 'axios';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface Repo {
  id: string;
  owner: string;
  name: string;
  filesCount: number;
  status: string;
}

export function useRepo() {
  const [repo, setRepo] = useState<Repo | null>(null);
  const [isIndexing, setIsIndexing] = useState(false);
  const [indexProgress, setIndexProgress] = useState(0);

  const indexRepo = useCallback(async (url: string, githubToken?: string) => {
    setIsIndexing(true);
    setIndexProgress(0);
    setRepo(null);

    try {
      const response = await fetch(`${API}/api/repos/index`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl: url, githubToken }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) throw new Error('No response body');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n').filter(l => l.startsWith('data: '));

        for (const line of lines) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.progress !== undefined) setIndexProgress(data.progress);
            if (data.stage === 'done') {
              setRepo({
                id: data.repoId,
                owner: url.match(/github\.com\/([^/]+)/)?.[1] || '',
                name: url.match(/github\.com\/[^/]+\/([^/]+)/)?.[1] || '',
                filesCount: data.filesIndexed,
                status: 'READY',
              });
              toast.success(data.message);
            }
          } catch { /* ignore parse errors */ }
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to index repo. Check the URL and try again.');
    } finally {
      setIsIndexing(false);
      setIndexProgress(0);
    }
  }, []);

  return { repo, indexRepo, isIndexing, indexProgress };
}
