import { transcribeAudio } from './local-transcribe';

export const CHUNK_DURATION_SECONDS = process.env.CHUNK_DURATION_SECONDS
  ? parseInt(process.env.CHUNK_DURATION_SECONDS, 10)
  : 900; // 15 minutos

export const INCLUDE_PART_MARKERS = process.env.INCLUDE_PART_MARKERS === 'true';

/**
 * Transcribes each chunk sequentially (not in parallel) so completion order
 * always matches chunk order, and so only one faster-whisper process competes
 * for CPU at a time.
 */
export async function transcribeChunksInOrder(
  chunkPaths: string[],
  logPrefix: string
): Promise<string[]> {
  const texts: string[] = [];

  for (let i = 0; i < chunkPaths.length; i++) {
    const partNumber = i + 1;
    console.log(`${logPrefix} Transcrevendo parte ${partNumber} de ${chunkPaths.length}...`);

    let text: string;
    try {
      text = await transcribeAudio(chunkPaths[i]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Falha ao transcrever a parte ${partNumber} de ${chunkPaths.length}: ${message}`
      );
    }

    console.log(`${logPrefix} Parte ${partNumber} de ${chunkPaths.length} concluída (${text.length} caracteres)`);
    texts.push(text);
  }

  return texts;
}

export function joinChunkTranscriptions(texts: string[], includePartMarkers: boolean): string {
  if (includePartMarkers) {
    return texts.map((text, i) => `[Parte ${i + 1}]\n${text}`).join('\n\n');
  }
  return texts.join(' ');
}
