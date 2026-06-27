'use client';

import { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { StatusSteps } from './status-steps';
import { TranscriptionResult } from './transcription-result';
import { ProcessingStep, TranscriptionResult as TResult } from '@/types';
import { FileVideo } from 'lucide-react';

const ACCEPTED_TYPES = '.mp4,.mov,.mkv,.avi,.webm,.mpeg,.3gp';

export function UploadForm() {
  const [step, setStep] = useState<ProcessingStep>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TResult | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    setError(null);
    setResult(null);
    setStep('uploading');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/transcribe/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Erro ao processar o arquivo.');
        setStep('error');
        return;
      }

      setStep('done');
      setResult(data);
    } catch {
      setError('Erro de conexão. Verifique sua internet e tente novamente.');
      setStep('error');
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isProcessing = step === 'uploading';

  const reset = () => {
    setStep('idle');
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      {(step === 'idle' || step === 'error') && (
        <>
          <div
            className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors ${
              dragOver
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-300 hover:border-gray-400 hover:bg-gray-50'
            }`}
            onClick={() => inputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
          >
            <FileVideo className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <p className="text-lg font-medium text-gray-700 mb-1">
              Arraste seu vídeo aqui ou clique para selecionar
            </p>
            <p className="text-sm text-gray-500">MP4, MOV, MKV, AVI, WebM — até 500MB</p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_TYPES}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) processFile(file);
            }}
          />
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}
          {step === 'error' && (
            <Button variant="outline" onClick={reset} className="w-full">
              Tentar novamente
            </Button>
          )}
        </>
      )}

      {isProcessing && (
        <Card>
          <CardContent className="pt-6">
            <StatusSteps currentStep={step} />
            <p className="text-sm text-gray-500 mt-4">
              Processando... Isso pode levar alguns minutos dependendo do tamanho do vídeo.
            </p>
          </CardContent>
        </Card>
      )}

      {step === 'done' && result && (
        <>
          <TranscriptionResult
            transcription={result.transcription}
            filename={result.filename}
          />
          <Button variant="outline" className="w-full" onClick={reset}>
            Transcrever outro vídeo
          </Button>
        </>
      )}
    </div>
  );
}
