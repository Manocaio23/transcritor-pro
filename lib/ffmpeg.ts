import { spawn } from 'child_process';
import { getTempFilePath } from './temp-files';

export async function getAudioDuration(filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';

    const ffprobe = spawn('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);

    ffprobe.stdout.on('data', (data: Buffer) => {
      stdout += data.toString();
    });

    ffprobe.stderr.on('data', (data: Buffer) => {
      stderr += data.toString();
    });

    ffprobe.on('close', (code) => {
      const duration = parseFloat(stdout.trim());
      if (code === 0 && !Number.isNaN(duration)) {
        resolve(duration);
      } else {
        reject(
          new Error(`ffprobe falhou ao ler a duração de ${filePath}. Detalhes: ${stderr}`)
        );
      }
    });

    ffprobe.on('error', (err) => {
      reject(
        new Error(
          `Não foi possível iniciar o ffprobe: ${err.message}. ` +
            'Instale o ffmpeg (inclui ffprobe) e certifique-se de que está no PATH do sistema.'
        )
      );
    });
  });
}

export async function extractAudio(inputVideoPath: string): Promise<string> {
  const outputAudioPath = getTempFilePath('mp3');

  return new Promise((resolve, reject) => {
    const ffmpeg = spawn('ffmpeg', [
      '-i', inputVideoPath,
      '-vn',
      '-acodec', 'libmp3lame',
      '-ar', '16000',
      '-ac', '1',
      '-q:a', '4',
      '-y',
      outputAudioPath,
    ]);

    ffmpeg.stderr.on('data', (data: Buffer) => {
      console.log(`[ffmpeg] ${data.toString()}`);
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve(outputAudioPath);
      } else {
        reject(
          new Error(
            `ffmpeg falhou com código ${code}. Verifique se o ffmpeg está instalado e no PATH.`
          )
        );
      }
    });

    ffmpeg.on('error', (err) => {
      reject(
        new Error(
          `Não foi possível iniciar o ffmpeg: ${err.message}. ` +
            'Instale o ffmpeg e certifique-se de que está no PATH do sistema.'
        )
      );
    });
  });
}

async function extractChunk(
  inputAudioPath: string,
  startSeconds: number,
  durationSeconds: number,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn('ffmpeg', [
      '-i', inputAudioPath,
      '-ss', String(startSeconds),
      '-t', String(durationSeconds),
      '-acodec', 'libmp3lame',
      '-ar', '16000',
      '-ac', '1',
      '-q:a', '4',
      '-y',
      outputPath,
    ]);

    ffmpeg.stderr.on('data', (data: Buffer) => {
      console.log(`[ffmpeg] ${data.toString()}`);
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `ffmpeg falhou ao gerar o trecho a partir de ${startSeconds}s (código ${code}).`
          )
        );
      }
    });

    ffmpeg.on('error', (err) => {
      reject(
        new Error(
          `Não foi possível iniciar o ffmpeg: ${err.message}. ` +
            'Instale o ffmpeg e certifique-se de que está no PATH do sistema.'
        )
      );
    });
  });
}

/**
 * Splits an audio file into sequential chunks of at most `chunkDurationSeconds`.
 * Chunks are generated and awaited one at a time, so the returned array order
 * matches the actual chronological order of the audio — never inferred from
 * filenames.
 */
export async function splitAudioIntoChunks(
  inputAudioPath: string,
  chunkDurationSeconds: number
): Promise<string[]> {
  const totalDuration = await getAudioDuration(inputAudioPath);
  const chunkCount = Math.ceil(totalDuration / chunkDurationSeconds);
  const chunkPaths: string[] = [];

  for (let i = 0; i < chunkCount; i++) {
    const startSeconds = i * chunkDurationSeconds;
    const outputPath = getTempFilePath('mp3');
    await extractChunk(inputAudioPath, startSeconds, chunkDurationSeconds, outputPath);
    chunkPaths.push(outputPath);
  }

  return chunkPaths;
}
