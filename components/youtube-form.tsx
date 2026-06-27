'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { StatusSteps } from './status-steps';
import { TranscriptionResult } from './transcription-result';
import { ProcessingStep, TranscriptionResult as TResult } from '@/types';
import { Link2 } from 'lucide-react';

export function YoutubeForm() {
  const [url, setUrl] = useState('');
  const [step, setStep] = useState<ProcessingStep>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setError(null);
    setResult(null);
    setStep('uploading');

    try {
      const response = await fetch('/api/transcribe/youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Erro ao processar o link.');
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

  const isProcessing = step === 'uploading';

  const reset = () => {
    setStep('idle');
    setResult(null);
    setError(null);
    setUrl('');
  };

  return (
    <div className="space-y-6">
      {(step === 'idle' || step === 'error') && (
        <>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="yt-url"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Link do YouTube
              </label>
              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-red-500" />
                  <input
                    id="yt-url"
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  />
                </div>
                <Button type="submit" disabled={!url.trim()}>
                  Transcrever
                </Button>
              </div>
            </div>
          </form>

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
              Processando... Isso pode levar alguns minutos dependendo da duração do vídeo.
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
