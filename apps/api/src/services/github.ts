import OpenAI from 'openai';
import axios from 'axios';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const GITHUB_API = 'https://api.github.com';

// File extensions to index (skip binaries, images, etc.)
const INDEXABLE_EXTENSIONS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs',
  'py', 'java', 'go', 'rs', 'cpp', 'c', 'h', 'cs', 'rb', 'php', 'swift', 'kt',
  'json', 'yaml', 'yml', 'toml', 'env',
  'md', 'mdx', 'txt', 'rst',
  'sql', 'prisma', 'graphql', 'gql',
  'sh', 'bash', 'zsh', 'fish',
  'html', 'css', 'scss', 'sass',
  'dockerfile', 'makefile',
]);

export interface GitHubFile {
  path: string;
  url: string;
  size: number;
  sha: string;
}

class GitHubService {
  private getHeaders(token?: string) {
    return {
      Accept: 'application/vnd.github.v3+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  async fetchFileTree(owner: string, repo: string, branch: string, token?: string): Promise<GitHubFile[]> {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`;
    const { data } = await axios.get(url, { headers: this.getHeaders(token) });

    const maxSizeKb = parseInt(process.env.MAX_FILE_SIZE_KB || '200') * 1024;
    const maxFiles = parseInt(process.env.MAX_REPO_FILES || '500');

    return (data.tree as any[])
      .filter((item: any) => {
        if (item.type !== 'blob') return false;
        if (item.size > maxSizeKb) return false;
        const ext = item.path.split('.').pop()?.toLowerCase() || '';
        const filename = item.path.split('/').pop()?.toLowerCase() || '';
        return INDEXABLE_EXTENSIONS.has(ext) || INDEXABLE_EXTENSIONS.has(filename);
      })
      .slice(0, maxFiles)
      .map((item: any) => ({
        path: item.path,
        url: item.url,
        size: item.size,
        sha: item.sha,
      }));
  }

  async fetchFileContent(blobUrl: string, token?: string): Promise<string> {
    const { data } = await axios.get(blobUrl, { headers: this.getHeaders(token) });
    if (data.encoding === 'base64') {
      return Buffer.from(data.content, 'base64').toString('utf-8');
    }
    return data.content || '';
  }

  async fetchCommits(owner: string, repo: string, limit = 10, token?: string) {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/commits?per_page=${limit}`;
    const { data } = await axios.get(url, { headers: this.getHeaders(token) });
    return data.map((c: any) => ({
      sha: c.sha.slice(0, 7),
      message: c.commit.message.split('\n')[0],
      author: c.commit.author.name,
      date: c.commit.author.date,
    }));
  }

  async fetchRepoMeta(owner: string, repo: string, token?: string) {
    const url = `${GITHUB_API}/repos/${owner}/${repo}`;
    const { data } = await axios.get(url, { headers: this.getHeaders(token) });
    return { description: data.description, stars: data.stargazers_count, language: data.language };
  }
}

export const githubService = new GitHubService();
