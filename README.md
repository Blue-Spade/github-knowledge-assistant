# 🎙️ GitHub Knowledge Assistant

> **Talk to any GitHub repo.** Voice-powered code exploration built for Indian college students, junior devs, and hackathon teams.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://typescriptlang.org)
[![Live Site](https://img.shields.io/badge/Live%20Site-GitHub%20Pages-7c3aed)](https://blue-spade.github.io/github-knowledge-assistant/)

### 🔗 Live Links

- 🌐 **Live Website:** https://blue-spade.github.io/github-knowledge-assistant/
- 🎬 **Interactive Demo:** https://blue-spade.github.io/github-knowledge-assistant/demo.html
- 🎯 **Pitch Deck (Slides):** https://blue-spade.github.io/github-knowledge-assistant/pitch-deck.html
- 📄 **Pitch Deck (PDF):** [Download PDF](https://github.com/Blue-Spade/github-knowledge-assistant/raw/main/docs/GitHub-Knowledge-Assistant-Pitch-Deck.pdf)

---

## 🚀 What It Does

Paste a GitHub URL → press **Space** to talk → get instant answers about structure, bugs, and commits — in plain English (or Hinglish/Tanglish).

```
You:  "Yeh auth route kahan hai?"
App:  "Authentication route is in apps/api/src/routes/auth.ts at line 24.
       It uses JWT with a 7-day expiry set in the .env file."
       [→ jumps to that exact line in the code viewer]
```

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🎙️ **Voice Input** | Whisper STT with multilingual support (Hindi, Tamil, Telugu + English) |
| 🔍 **Repo Indexing** | Auto-chunks and embeds entire codebases via GitHub API |
| 🧠 **RAG Answers** | GPT-4o / Claude answers grounded in actual repo files |
| 📍 **Line Citations** | Every answer cites exact file + line numbers |
| 🗣️ **TTS Replies** | Spoken responses under 60 words, never reads raw code aloud |
| 📋 **Commit Summaries** | Last N commits summarized in plain language |
| 📄 **SETUP.md Generator** | Auto-drafts setup guides from your repo |
| 🌐 **Hinglish/Tanglish** | Understands mixed-language tech queries naturally |

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Next.js Frontend                      │
│  RepoLoader → VoiceButton → CodeViewer → TranscriptPanel│
└──────────────────────┬──────────────────────────────────┘
                       │ POST /api/voice/turn
┌──────────────────────▼──────────────────────────────────┐
│                   Express Backend                        │
│   STT (Whisper) → Symbol Match → RAG → TTS (Streaming)  │
└──────┬──────────────────────────────────┬───────────────┘
       │                                  │
┌──────▼──────┐  ┌────────────┐  ┌───────▼──────┐
│  PostgreSQL  │  │   Redis    │  │   Qdrant /   │
│  (Prisma)   │  │  (Cache)   │  │   Pinecone   │
└─────────────┘  └────────────┘  └──────────────┘
                       │
              ┌────────▼────────┐
              │   GitHub API    │
              └─────────────────┘
```

## 🧰 Tech Stack

**Frontend**
- Next.js 15 (App Router)
- Tailwind CSS + shadcn/ui
- Shiki (code highlighting)
- Web Speech API + MediaRecorder

**Backend**
- Node.js + Express + TypeScript
- Prisma ORM + PostgreSQL
- Redis (session + rate limit cache)
- Qdrant (vector store for embeddings)

**AI**
- OpenAI Whisper (multilingual STT)
- GPT-4o / Claude 3.5 (LLM)
- `text-embedding-3-small` (embeddings)
- OpenAI TTS / ElevenLabs (spoken replies)

**Infra**
- Docker Compose (local dev)
- Vercel (frontend)
- Railway / Render (backend)

## ⚡ Quick Start

### Prerequisites
- Node.js 20+
- Docker + Docker Compose
- OpenAI API key
- GitHub Personal Access Token

### 1. Clone & Install

```bash
git clone https://github.com/Blue-Spade/github-knowledge-assistant.git
cd github-knowledge-assistant
npm install
```

### 2. Set Environment Variables

```bash
cp .env.example .env
# Fill in your keys (see .env.example)
```

### 3. Start Infrastructure

```bash
docker-compose up -d   # PostgreSQL + Redis + Qdrant
```

### 4. Run Migrations

```bash
cd apps/api
npx prisma migrate dev
```

### 5. Start Dev Servers

```bash
# Terminal 1 — Backend
cd apps/api && npm run dev

# Terminal 2 — Frontend
cd apps/web && npm run dev
```

Once both local dev servers are running, open `http://localhost:3000` in your browser (note: `localhost:3000` only works locally after starting the servers above — use the [Live Demo](https://blue-spade.github.io/github-knowledge-assistant/demo.html) to preview online).

## 🎮 Usage

1. **Paste a GitHub URL** (public or private with PAT) and click **Index Repo**
2. Wait for "Repo ready — N files loaded" confirmation
3. **Press Space** (or click mic) to ask a question
4. Watch the code viewer jump to the exact answer location

### Example Queries

- *"How is this project set up?"* → folder/flow overview
- *"Check login token expiry—any bug?"* → reads issue, jumps to lines
- *"Last three commits and a quick setup guide?"* → summary + SETUP.md download
- *"Yeh payment service kaise kaam karta hai?"* → Hinglish supported!

## 📡 API Reference

### `POST /api/repos/index`

Fetches, chunks, embeds, and stores repo symbols.

```json
{
  "repoUrl": "https://github.com/owner/repo",
  "githubToken": "optional-pat-for-private-repos"
}
```

**Response:**
```json
{
  "repoId": "uuid",
  "filesIndexed": 42,
  "message": "Repo ready — 42 files loaded. Ask about structure, bugs, or commits."
}
```

### `POST /api/voice/turn`

STT → symbol match + RAG → short spoken reply + UI highlight payload.

```json
{
  "repoId": "uuid",
  "audioBase64": "...",
  "mimeType": "audio/webm"
}
```

**Response (streamed):**
```json
{
  "transcript": "Check login token expiry",
  "spokenReply": "JWT tokens expire in 7 days. Check the EXPIRY constant in auth.service.ts at line 18.",
  "ttsAudioBase64": "...",
  "highlights": [
    { "file": "apps/api/src/services/auth.service.ts", "startLine": 18, "endLine": 22 }
  ],
  "citations": ["apps/api/src/services/auth.service.ts:18"]
}
```

## 🔇 Error Handling

| Scenario | Behavior |
|----------|----------|
| Noisy audio | Noise suppression → push-to-talk prompt |
| Accent/misheard | Match against repo symbols → show file chips |
| Mixed language | Understand Hinglish/Tanglish, reply in English |
| Vague question | Show top matching files, ask clarifying question |
| Large repo (context limit) | Says "I can't verify across the full call chain" |

## 🤝 Contributing

PRs welcome! Please open an issue first for major changes.

## 📄 License

MIT © [Blue-Spade](https://github.com/Blue-Spade)
