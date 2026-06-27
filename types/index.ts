export type ProcessingStep =
  | 'idle'
  | 'uploading'
  | 'extracting'
  | 'transcribing'
  | 'organizing'
  | 'done'
  | 'error';

export interface TranscriptionResult {
  transcription: string;
  filename: string;
}

export interface ApiError {
  error: string;
}
