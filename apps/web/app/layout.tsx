import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from 'react-hot-toast';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'GitHub Knowledge Assistant — Talk to Any Repo',
  description: 'Voice-powered GitHub repo explorer. Paste a GitHub URL, ask questions in plain English or Hinglish, and get instant code walkthroughs with line-level citations.',
  keywords: ['github', 'voice', 'code exploration', 'RAG', 'AI', 'Indian developers'],
  authors: [{ name: 'Blue-Spade', url: 'https://github.com/Blue-Spade' }],
  openGraph: {
    title: 'GitHub Knowledge Assistant',
    description: 'Talk to any GitHub repo. Voice-powered code exploration for Indian devs.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} min-h-screen bg-background text-foreground antialiased`}>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: { background: '#1a1a2e', color: '#e2e8f0', border: '1px solid #334155' },
          }}
        />
      </body>
    </html>
  );
}
