import { useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { SAMPLE_COMPLAINTS } from '../data/samples';
import type { ClassifyApiResponse, ClassifiedRecord } from '../types';
import { ClassificationResultPanel } from './ClassificationResultPanel';

interface ClassifierViewProps {
  onRecordClassified: (record: ClassifiedRecord) => void;
  draftMessage: string;
  onDraftChange: (value: string) => void;
  activeResult: ClassifyApiResponse | null;
  onResultChange: (res: ClassifyApiResponse | null) => void;
  onSendToResolver?: (complaint: string, classificationJson: string) => void;
}

export function ClassifierView({
  onRecordClassified,
  draftMessage,
  onDraftChange,
  activeResult,
  onResultChange,
  onSendToResolver,
}: ClassifierViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runClassification = async (messageToAnalyze: string) => {
    const trimmed = messageToAnalyze.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      });

      const payload = (await response.json()) as ClassifyApiResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || `Request failed with status ${response.status}.`);
      }

      onResultChange(payload);
      onRecordClassified({
        id: `RX-${Date.now().toString(36).toUpperCase()}`,
        message: trimmed,
        result: payload.result,
        rawJson: payload.rawJson,
        durationMs: payload.durationMs,
        createdAt: new Date().toISOString(),
        source: 'single',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to classify message right now.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runClassification(draftMessage);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void runClassification(draftMessage);
    }
  };

  const handleSelectSample = (sampleMessage: string, autoRun = false) => {
    onDraftChange(sampleMessage);
    setError(null);
    if (autoRun) {
      void runClassification(sampleMessage);
    }
  };

  const handleClear = () => {
    onDraftChange('');
    onResultChange(null);
    setError(null);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Customer Complaint Classifier
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Analyse e-commerce customer messages against ResolveX escalation policy and output strict
          schema-validated JSON without assumptions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: Input composer + quick scenarios */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="customer-message" className="text-sm font-semibold text-slate-900">
                Customer Message
              </label>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {draftMessage.length} / 6,000
              </span>
            </div>

            <textarea
              id="customer-message"
              value={draftMessage}
              onChange={(e) => onDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={6000}
              rows={7}
              placeholder="Paste a customer email, chat transcript, or support ticket (e.g., refund delay, counterfeit claim, order #RX-...)"
              className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">Press Ctrl + Enter to classify</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={loading || (!draftMessage && !activeResult && !error)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
                <button
                  type="submit"
                  disabled={loading || draftMessage.trim().length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <span>{loading ? 'Classifying…' : 'Classify Message'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>

          {/* Sample scenarios list (clean hairline-divided rows, zero pills) */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Test Scenarios</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Load an e-commerce case to verify escalation rules and unknown-field handling.
              </p>
            </div>
            <ul className="divide-y divide-slate-200">
              {SAMPLE_COMPLAINTS.map((sample) => (
                <li key={sample.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectSample(sample.message, false)}
                    className="w-full text-left px-6 py-3.5 hover:bg-slate-50 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium text-slate-900">{sample.title}</span>
                      <span className="text-xs text-blue-700 font-medium whitespace-nowrap shrink-0">
                        Load
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{sample.context}</div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right column: Classification output */}
        <div className="lg:col-span-7 flex flex-col">
          <ClassificationResultPanel
            result={activeResult?.result ?? null}
            rawJson={activeResult?.rawJson ?? null}
            durationMs={activeResult?.durationMs ?? null}
            loading={loading}
            error={error}
            onRetry={() => void runClassification(draftMessage)}
            onLoadSample={() => handleSelectSample(SAMPLE_COMPLAINTS[0].message, true)}
            onSendToResolver={
              onSendToResolver && activeResult
                ? () => onSendToResolver(draftMessage.trim(), activeResult.rawJson)
                : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}
