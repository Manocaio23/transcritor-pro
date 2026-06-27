import { spawn } from 'child_process';
import path from 'path';
import os from 'os';
import { v4 as uuidv4 } from 'uuid';

export function validateYouTubeUrl(url: string): boolean {
  const ytPattern =
    /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)[\w-]{11}/;
  return ytPattern.test(url.trim());
}

export interface DownloadResult {
  audioPath: string;
  title: string;
  /** Duration in seconds as reported by yt-dlp metadata, or null if unknown. */
  reportedDuration: number | null;
}

export async function downloadYouTubeAudio(url: string): Promise<DownloadResult> {
  // A fresh UUID per call guarantees no overwrite/collision with files from
  // previous or concurrent requests.
  const outputTemplate = path.join(os.tmpdir(), `transcritor-${uuidv4()}.%(ext)s`);
  const args = [
    url.trim(),
    '-x',
    '--audio-format', 'mp3',
    '--audio-quality', '0',
    '--no-playlist',
    '--no-warnings',
    // No -t / --download-sections / ss / to — always the full video.
    '--print', '%(title)s',
    '--print', '%(duration)s',
    '--print', 'after_move:filepath',
    '-o', outputTemplate,
  ];

  console.log(`[yt-dlp] URL: ${url.trim()}`);
  console.log(`[yt-dlp] comando: yt-dlp ${args.join(' ')}`);

  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';

    const ytdlp = spawn('yt-dlp', args);

    ytdlp.stdout.on('data', (data: Buffer) => {
      stdout += data.toString();
    });

    ytdlp.stderr.on('data', (data: Buffer) => {
      stderr += data.toString();
      console.log(`[yt-dlp] stderr: ${data.toString()}`);
    });

    ytdlp.on('close', (code) => {
      console.log(`[yt-dlp] stdout completo:\n${stdout}`);
      console.log(`[yt-dlp] código de saída: ${code}`);

      if (code !== 0) {
        let errorMessage = 'Falha ao baixar o vídeo do YouTube.';
        if (stderr.includes('Video unavailable') || stderr.includes('unavailable')) {
          errorMessage = 'Vídeo indisponível ou privado.';
        } else if (stderr.includes('Sign in')) {
          errorMessage = 'Este vídeo requer login no YouTube.';
        } else if (stderr.includes('is not a valid URL')) {
          errorMessage = 'URL inválida. Verifique o link do YouTube.';
        }
        reject(new Error(errorMessage));
        return;
      }

      const lines = stdout
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      // The last line is always the absolute path (after_move:filepath).
      // The second-to-last is the duration in seconds ('NA' if unknown).
      // Everything before that is the title (rare edge case: title itself
      // contains a newline).
      const audioPath = lines[lines.length - 1];
      const durationRaw = lines[lines.length - 2];
      const title = lines.slice(0, -2).join(' ').trim() || 'youtube-video';

      const reportedDuration =
        durationRaw && !Number.isNaN(parseFloat(durationRaw)) ? parseFloat(durationRaw) : null;

      console.log(`[yt-dlp] título extraído: ${title}`);
      console.log(`[yt-dlp] duração reportada: ${reportedDuration ?? 'desconhecida'}s`);
      console.log(`[yt-dlp] caminho do arquivo: ${audioPath}`);

      if (!audioPath || !path.isAbsolute(audioPath)) {
        reject(
          new Error(
            'Não foi possível determinar o caminho do áudio baixado. Tente novamente.'
          )
        );
        return;
      }

      resolve({ audioPath, title, reportedDuration });
    });

    ytdlp.on('error', (err) => {
      reject(
        new Error(
          `Não foi possível iniciar o yt-dlp: ${err.message}. ` +
            'Instale o yt-dlp e certifique-se de que está no PATH do sistema.'
        )
      );
    });
  });
}
