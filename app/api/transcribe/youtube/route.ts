import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { downloadYouTubeAudio, validateYouTubeUrl } from '@/lib/ytdlp';
import { extractAudio, getAudioDuration, splitAudioIntoChunks } from '@/lib/ffmpeg';
import { transcribeAudio } from '@/lib/local-transcribe';
import {
  CHUNK_DURATION_SECONDS,
  INCLUDE_PART_MARKERS,
  transcribeChunksInOrder,
  joinChunkTranscriptions,
} from '@/lib/chunked-transcribe';
import { organizeTranscription } from '@/lib/local-llm';
import { cleanupFiles } from '@/lib/temp-files';

export const runtime = 'nodejs';
export const maxDuration = 300;

// Maximum tolerated gap between the duration yt-dlp reported for the video
// and the duration ffprobe measures on the extracted audio. A large gap
// means the audio is truncated (partial download/conversion) — we'd rather
// fail loudly than silently transcribe a fragment.
const DURATION_MISMATCH_TOLERANCE_SECONDS = 15;

export async function POST(request: NextRequest) {
  let downloadedPath: string | null = null;
  let convertedPath: string | null = null;
  let chunkPaths: string[] = [];

  try {
    const body = await request.json().catch(() => null);

    if (!body || typeof body.url !== 'string') {
      return NextResponse.json({ error: 'URL é obrigatória.' }, { status: 400 });
    }

    const { url } = body;
    console.log(`[youtube] URL recebida: ${url}`);

    if (!validateYouTubeUrl(url)) {
      return NextResponse.json(
        {
          error:
            'URL do YouTube inválida. Exemplo: https://www.youtube.com/watch?v=XXXXXXXXXXX',
        },
        { status: 400 }
      );
    }

    console.log('[youtube] Baixando áudio completo...');
    const { audioPath: dlPath, title, reportedDuration } = await downloadYouTubeAudio(url);
    downloadedPath = dlPath;
    console.log(`[youtube] Título: ${title}`);
    console.log(`[youtube] Duração informada pelo yt-dlp: ${reportedDuration ?? 'desconhecida'}s`);
    console.log(`[youtube] Arquivo baixado: ${downloadedPath}`);

    const downloadedExists = fs.existsSync(downloadedPath);
    console.log(`[youtube] Arquivo baixado existe? ${downloadedExists}`);

    if (!downloadedExists) {
      return NextResponse.json(
        {
          error:
            'Não foi possível localizar o áudio baixado. Tente novamente ou use outro vídeo.',
        },
        { status: 500 }
      );
    }

    let audioPath = downloadedPath;
    const ext = path.extname(downloadedPath).toLowerCase();

    if (ext !== '.mp3') {
      console.log(`[youtube] Formato baixado é "${ext}", convertendo para MP3...`);
      try {
        convertedPath = await extractAudio(downloadedPath);
      } catch (conversionError) {
        console.error('[youtube] Falha na conversão FFmpeg:', conversionError);
        return NextResponse.json(
          {
            error:
              'Falha ao converter o áudio para MP3. Verifique se o FFmpeg está instalado corretamente.',
          },
          { status: 500 }
        );
      }
      console.log(`[youtube] Caminho do MP3 convertido: ${convertedPath}`);

      const convertedExists = fs.existsSync(convertedPath);
      console.log(`[youtube] Arquivo convertido existe? ${convertedExists}`);

      if (!convertedExists) {
        return NextResponse.json(
          {
            error:
              'Falha ao converter o áudio para MP3. Verifique se o FFmpeg está instalado corretamente.',
          },
          { status: 500 }
        );
      }

      audioPath = convertedPath;
    }

    let measuredDuration: number | null = null;
    try {
      measuredDuration = await getAudioDuration(audioPath);
      console.log(`[youtube] Duração do MP3 final (ffprobe): ${measuredDuration.toFixed(2)}s`);
    } catch (probeError) {
      console.error('[youtube] Falha ao medir duração com ffprobe:', probeError);
    }

    if (reportedDuration !== null && measuredDuration !== null) {
      const diff = Math.abs(reportedDuration - measuredDuration);
      console.log(
        `[youtube] Diferença entre duração esperada (${reportedDuration}s) e real (${measuredDuration.toFixed(2)}s): ${diff.toFixed(2)}s`
      );

      if (diff > DURATION_MISMATCH_TOLERANCE_SECONDS) {
        return NextResponse.json(
          {
            error:
              'O áudio baixado parece estar incompleto (duração não corresponde ao vídeo original). ' +
              'Tente novamente ou use outro vídeo.',
          },
          { status: 500 }
        );
      }
    }

    let rawTranscription: string;

    if (measuredDuration !== null && measuredDuration > CHUNK_DURATION_SECONDS) {
      console.log(
        `[youtube] Áudio completo: ${measuredDuration.toFixed(0)}s, limite por parte: ${CHUNK_DURATION_SECONDS}s`
      );
      console.log('[youtube] Dividindo áudio em partes...');
      chunkPaths = await splitAudioIntoChunks(audioPath, CHUNK_DURATION_SECONDS);
      console.log(`[youtube] Áudio dividido em ${chunkPaths.length} partes`);

      const texts = await transcribeChunksInOrder(chunkPaths, '[youtube]');

      console.log('[youtube] Todas as partes transcritas. Unindo texto final...');
      rawTranscription = joinChunkTranscriptions(texts, INCLUDE_PART_MARKERS);
    } else {
      console.log('[youtube] Iniciando transcrição...');
      rawTranscription = await transcribeAudio(audioPath);
      console.log(`[youtube] Transcrição concluída (${rawTranscription?.length ?? 0} caracteres)`);
    }

    console.log(`[youtube] Texto final: ${rawTranscription?.slice(0, 200)}...`);

    if (!rawTranscription?.trim()) {
      return NextResponse.json(
        {
          error:
            'Nenhum áudio detectado. O vídeo pode não conter fala ou estar em formato incompatível.',
        },
        { status: 422 }
      );
    }

    console.log('[youtube] Organizando transcrição final com Ollama...');
    const organizedText = await organizeTranscription(rawTranscription);
    console.log('[youtube] Concluído.');

    const safeName =
      title
        .replace(/[^a-zA-Z0-9À-ÿ\s]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .substring(0, 60)
        .toLowerCase() || 'youtube-video';

    const date = new Date().toISOString().split('T')[0];
    const filename = `transcricao_${safeName}_${date}.txt`;

    return NextResponse.json({ transcription: organizedText, filename });
  } catch (error) {
    console.error('[youtube] Error:', error);
    const message =
      error instanceof Error ? error.message : 'Erro interno. Tente novamente.';
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    await cleanupFiles(downloadedPath, convertedPath, ...chunkPaths);
  }
}
