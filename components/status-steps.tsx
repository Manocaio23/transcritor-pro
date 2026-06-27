'use client';

import { CheckCircle, Circle, Loader2, XCircle } from 'lucide-react';
import { ProcessingStep } from '@/types';

const STEPS: { key: ProcessingStep; label: string }[] = [
  { key: 'uploading', label: 'Enviando arquivo' },
  { key: 'extracting', label: 'Extraindo áudio' },
  { key: 'transcribing', label: 'Transcrevendo' },
  { key: 'organizing', label: 'Organizando texto' },
  { key: 'done', label: 'Concluído' },
];

const STEP_ORDER: ProcessingStep[] = [
  'uploading',
  'extracting',
  'transcribing',
  'organizing',
  'done',
];

interface StatusStepsProps {
  currentStep: ProcessingStep;
}

export function StatusSteps({ currentStep }: StatusStepsProps) {
  if (currentStep === 'idle') return null;

  const currentIndex = STEP_ORDER.indexOf(currentStep);
  const isError = currentStep === 'error';

  return (
    <div className="space-y-3 py-2">
      {STEPS.map((step, index) => {
        const stepIndex = STEP_ORDER.indexOf(step.key);
        const isCompleted = !isError && currentIndex > stepIndex;
        const isCurrent = !isError && currentIndex === stepIndex;

        return (
          <div key={step.key} className="flex items-center gap-3">
            {isCompleted ? (
              <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
            ) : isCurrent ? (
              <Loader2 className="h-5 w-5 text-blue-500 animate-spin flex-shrink-0" />
            ) : isError && index === currentIndex ? (
              <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
            ) : (
              <Circle className="h-5 w-5 text-gray-300 flex-shrink-0" />
            )}
            <span
              className={
                isCompleted
                  ? 'text-green-700 font-medium text-sm'
                  : isCurrent
                  ? 'text-blue-700 font-medium text-sm'
                  : 'text-gray-400 text-sm'
              }
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
