import sys
import os
import io

# Force UTF-8 on stdout/stderr. On Windows, Python defaults to the system
# code page (cp1252) when stdout is piped (no TTY) — any character outside
# that charset crashes print() with UnicodeEncodeError, losing the entire
# transcription. This was the root cause of "missing" transcriptions.
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")


def log(message: str) -> None:
    print(f"[transcribe.py] {message}", file=sys.stderr, flush=True)


def main():
    if len(sys.argv) < 2:
        print("Usage: python transcribe.py <audio_path> [model_size]", file=sys.stderr)
        sys.exit(1)

    audio_path = sys.argv[1]
    model_size = sys.argv[2] if len(sys.argv) > 2 else "base"

    log(f"audio_path={audio_path}")
    log(f"model_size={model_size}")

    if not os.path.exists(audio_path):
        print(f"Error: audio file not found: {audio_path}", file=sys.stderr)
        sys.exit(1)

    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("faster-whisper not installed. Run: pip install faster-whisper", file=sys.stderr)
        sys.exit(1)

    log("loading model...")
    model = WhisperModel(model_size, device="cpu", compute_type="int8")

    log("starting transcription (full audio, no time limits)...")
    segments, info = model.transcribe(
        audio_path,
        language="pt",
        beam_size=5,
        # vad_filter removes long silences instead of letting the decoder
        # drift/stall on them — without it, long audio can stop early or
        # repeat itself (a known faster-whisper failure mode).
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 500},
        # Without this, decoding errors on one segment can cascade and
        # truncate everything that follows.
        condition_on_previous_text=False,
    )

    log(f"detected language={info.language} duration={info.duration:.2f}s")

    parts = []
    segment_count = 0
    last_end = 0.0
    for segment in segments:
        segment_count += 1
        last_end = segment.end
        text = segment.text.strip()
        if text:
            parts.append(text)
        if segment_count % 20 == 0:
            log(f"...{segment_count} segments processed, reached {last_end:.1f}s")

    log(f"done: {segment_count} segments, last segment ended at {last_end:.2f}s "
        f"(audio duration {info.duration:.2f}s)")

    result = " ".join(parts)
    log(f"final transcription length: {len(result)} chars")
    print(result)


if __name__ == "__main__":
    main()
