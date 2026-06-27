import { NextRequest, NextResponse } from 'next/server';
import { extractAudio, getAudioDuration, splitAudioIntoChunks } from '@/lib/ffmpeg';
import { transcribeAudio } from '@/lib/local-transcribe';
import {
  CHUNK_DURATION_SECONDS,
  INCLUDE_PART_MARKERS,
  transcribeChunksInOrder,
  joinChunkTranscriptions,
} from '@/lib/chunked-transcribe';
import { organizeTranscription } from '@/lib/local-llm';
import { saveUploadedFile, cleanupFiles } from '@/lib/temp-files';

export const runtime = 'nodejs';
export const maxDuration = 300;

const ALLOWED_EXTENSIONS = new Set(['mp4', 'mov', 'mkv', 'avi', 'webm', 'mpeg', '3gp']);
const ALLOWED_MIME_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/x-matroska',
  'video/x-msvideo',
  'video/webm',
  'video/mpeg',
  'video/3gpp',
]);
const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024;

function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || '';
}

export async function POST(request: NextRequest) {
  let videoPath: string | null = null;
  let audioPath: string | null = null;
  let chunkPaths: string[] = [];

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Nenhum arquivo foi enviado.' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          error: `Arquivo muito grande. Máximo: 500MB. Seu arquivo: ${(
            file.size /
            1024 /
            1024
          ).toFixed(1)}MB`,
        },
        { status: 400 }
      );
    }

    const ext = getFileExtension(file.name);
    if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Formato não suportado. Use: MP4, MOV, MKV, AVI, WebM' },
        { status: 400 }
      );
    }

    console.log(`[upload] Arquivo recebido: ${file.name} (${(file.size / 1024 / 1024).toFixed(1)}MB)`);

    const buffer = Buffer.from(await file.arrayBuffer());
    videoPath = await saveUploadedFile(buffer, ext || 'mp4');

    console.log('[upload] Extraindo áudio...');
    audioPath = await extractAudio(videoPath);
    console.log(`[upload] Áudio extraído: ${audioPath}`);

    let measuredDuration: number | null = null;
    try {
      measuredDuration = await getAudioDuration(audioPath);
      console.log(`[upload] Duração do áudio (ffprobe): ${measuredDuration.toFixed(2)}s`);
    } catch (probeError) {
      console.error('[upload] Falha ao medir duração com ffprobe:', probeError);
    }

    let rawTranscription: string;

    if (measuredDuration !== null && measuredDuration > CHUNK_DURATION_SECONDS) {
      console.log(
        `[upload] Áudio completo: ${measuredDuration.toFixed(0)}s, limite por parte: ${CHUNK_DURATION_SECONDS}s`
      );
      console.log('[upload] Dividindo áudio em partes...');
      chunkPaths = await splitAudioIntoChunks(audioPath, CHUNK_DURATION_SECONDS);
      console.log(`[upload] Áudio dividido em ${chunkPaths.length} partes`);

      const texts = await transcribeChunksInOrder(chunkPaths, '[upload]');

      console.log('[upload] Todas as partes transcritas. Unindo texto final...');
      rawTranscription = joinChunkTranscriptions(texts, INCLUDE_PART_MARKERS);
    } else {
      console.log('[upload] Iniciando transcrição...');
      rawTranscription = await transcribeAudio(audioPath);
      console.log(`[upload] Transcrição concluída (${rawTranscription?.length ?? 0} caracteres)`);
    }

    if (!rawTranscription?.trim()) {
      return NextResponse.json(
        { error: 'Nenhum áudio detectado no vídeo. Verifique se o arquivo contém fala.' },
        { status: 422 }
      );
    }

    console.log('[upload] Organizando transcrição final com Ollama...');
    const organizedText = await organizeTranscription(rawTranscription);
    console.log('[upload] Concluído.');

    const baseName =
      file.name
        .replace(/\.[^/.]+$/, '')
        .replace(/[^a-zA-Z0-9À-ÿ\s]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .substring(0, 60)
        .toLowerCase() || 'video';

    const date = new Date().toISOString().split('T')[0];
    const filename = `transcricao_${baseName}_${date}.txt`;

    return NextResponse.json({ transcription: organizedText, filename });
  } catch (error) {
    console.error('[upload] Error:', error);
    const message =
      error instanceof Error ? error.message : 'Erro interno. Tente novamente.';
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    await cleanupFiles(videoPath, audioPath, ...chunkPaths);
  }
}
