import { spawn } from 'child_process';
import path from 'path';

const MODEL_SIZE = process.env.WHISPER_MODEL ?? 'base';

// On Windows, the Python launcher 'py' is the standard executable.
// Fall back to 'python3' then 'python' for cross-platform compatibility.
function getPythonExecutable(): string {
  if (process.platform === 'win32') return 'py';
  return 'python3';
}

export async function transcribeAudio(audioPath: string): Promise<string> {
  const scriptPath = path.join(process.cwd(), 'scripts', 'transcribe.py');
  const pythonExe = getPythonExecutable();

  console.log(`[local-transcribe] iniciando transcrição: ${audioPath}`);
  console.log(`[local-transcribe] modelo: ${MODEL_SIZE}`);

  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';

    // PYTHONIOENCODING forces UTF-8 on stdout/stderr even when Python has no
    // TTY attached (the case when spawned by Node). Without this, Windows
    // falls back to the system code page (cp1252), and print() crashes with
    // UnicodeEncodeError on any character outside it — silently dropping
    // the entire transcription instead of just truncating it.
    const proc = spawn(pythonExe, [scriptPath, audioPath, MODEL_SIZE], {
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });

    proc.stdout.on('data', (data: Buffer) => {
      stdout += data.toString('utf-8');
    });

    proc.stderr.on('data', (data: Buffer) => {
      const chunk = data.toString('utf-8');
      stderr += chunk;
      console.log(`[transcribe.py] ${chunk.trim()}`);
    });

    proc.on('close', (code) => {
      console.log(`[local-transcribe] processo finalizado com código ${code}`);
      console.log(`[local-transcribe] transcrição concluída (${stdout.trim().length} caracteres)`);

      if (code === 0 && stdout.trim()) {
        resolve(stdout.trim());
      } else {
        const hint = stderr.includes('faster-whisper not installed')
          ? 'Instale o faster-whisper: pip install faster-whisper'
          : 'Verifique se o Python e o faster-whisper estão instalados.';
        reject(new Error(`Transcrição falhou. ${hint}\nDetalhes: ${stderr}`));
      }
    });

    proc.on('error', (err) => {
      reject(
        new Error(
          `Python não encontrado (${pythonExe}): ${err.message}. ` +
            'Instale o Python 3.9+ em python.org e o faster-whisper (pip install faster-whisper).'
        )
      );
    });
  });
}
