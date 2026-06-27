# Transcritor Pro

Transcreva vídeos (upload ou link do YouTube) em texto organizado e exportável em `.txt`. 100% local e gratuito — sem login, sem pagamento, sem APIs pagas.

## Stack

- **Next.js** (App Router, TypeScript) — frontend + API routes
- **yt-dlp** — download de áudio do YouTube
- **ffmpeg / ffprobe** — extração, conversão e divisão de áudio
- **faster-whisper** (Python, local) — transcrição de áudio para texto
- **Ollama** (local) — limpeza e organização do texto transcrito

## Pré-requisitos

Instale os binários do sistema (Windows, via [winget](https://learn.microsoft.com/windows/package-manager/winget/)):

```powershell
winget install --id=Gyan.FFmpeg -e
winget install --id=yt-dlp.yt-dlp -e
```

Instale o [Python 3.9+](https://www.python.org/) e o `faster-whisper`:

```powershell
pip install faster-whisper
```

Instale o [Ollama](https://ollama.com/download) e baixe um modelo:

```powershell
ollama pull llama3.2
```

## Configuração

Copie `.env.example` para `.env.local` e ajuste se necessário (os valores padrão já funcionam sem nenhuma chave de API):

```powershell
cp .env.example .env.local
```

## Rodando o projeto

```powershell
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Funcionalidades

- Upload de vídeo (`.mp4`, `.mov`, `.mkv`, `.avi`, `.webm`, `.mpeg`, `.3gp`) até 500MB
- Transcrição via link do YouTube
- Vídeos longos são divididos automaticamente em partes (`CHUNK_DURATION_SECONDS`, padrão 15 min) e transcritos em ordem, sem limite de duração
- Limpeza automática de filler words e organização em parágrafos via Ollama
- Botões de copiar e baixar `.txt`
- Arquivos temporários são sempre apagados após o processamento (sucesso ou erro)

## Estrutura

```
app/api/transcribe/upload/route.ts    — endpoint de upload de arquivo
app/api/transcribe/youtube/route.ts   — endpoint de link do YouTube
lib/ytdlp.ts                          — download de áudio do YouTube
lib/ffmpeg.ts                         — extração, duração e divisão em partes
lib/chunked-transcribe.ts             — orquestração de transcrição em partes
lib/local-transcribe.ts               — spawn do script Python (faster-whisper)
lib/local-llm.ts                      — integração com Ollama
scripts/transcribe.py                 — script de transcrição local
```
