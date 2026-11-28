import { useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { SAMPLE_RESPONSE_CASES } from '../data/samples';
import type { GenerateResponseApiResult, SampleResponseCase, Sentiment } from '../types';
import { ResponseResultPanel } from './ResponseResultPanel';

export interface ResponderDraft {
  resolutionJson: string;
  sentiment: Sentiment;
  customerName: string;
}

interface ResponderViewProps {
  draft: ResponderDraft;
  onDraftChange: (next: ResponderDraft) => void;
  activeResult: GenerateResponseApiResult | null;
  onResultChange: (res: GenerateResponseApiResult | null) => void;
}

const SENTIMENT_OPTIONS: Sentiment[] = ['Negative', 'Neutral', 'Positive'];

export function ResponderView({
  draft,
  onDraftChange,
  activeResult,
  onResultChange,
}: ResponderViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = !loading && draft.resolutionJson.trim().length > 0;

  const runGeneration = async (payloadDraft: ResponderDraft) => {
    const resJson = payloadDraft.resolutionJson.trim();
    if (!resJson || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resolutionJson: resJson,
          sentiment: payloadDraft.sentiment,
          customerName: payloadDraft.customerName.trim() || 'Customer',
        }),
      });

      const payload = (await response.json()) as GenerateResponseApiResult & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || `Request failed with status ${response.status}.`);
      }

      onResultChange(payload);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate customer response right now.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runGeneration(draft);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault();
      void runGeneration(draft);
    }
  };

  const handleLoadSample = (sample: SampleResponseCase, autoRun = false) => {
    const nextDraft: ResponderDraft = {
      resolutionJson: sample.resolutionJson,
      sentiment: sample.sentiment,
      customerName: sample.customerName,
    };
    onDraftChange(nextDraft);
    setError(null);
    if (autoRun) {
      void runGeneration(nextDraft);
    }
  };

  const handleClear = () => {
    onDraftChange({
      resolutionJson: '',
      sentiment: 'Negative',
      customerName: 'Customer',
    });
    onResultChange(null);
    setError(null);
  };

  const updateField = <K extends keyof ResponderDraft>(key: K, value: ResponderDraft[K]) => {
    onDraftChange({ ...draft, [key]: value });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Customer Response Generator
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Draft plain-text, sentiment-calibrated customer replies strictly grounded in a verified
          Phase 4 resolution decision—without markdown headers, internal filenames, or unverified
          promises.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: Phase 5 inputs + sample cases */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
          >
            {/* Slot 1: Resolution Decision JSON */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="responder-resolution-json"
                  className="text-xs font-semibold text-slate-900"
                >
                  Verified Resolution Decision JSON
                </label>
                <span className="font-mono text-[11px] text-slate-400">resolution_json</span>
              </div>
              <textarea
                id="responder-resolution-json"
                value={draft.resolutionJson}
                onChange={(e) => updateField('resolutionJson', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={10}
                placeholder="Paste the verified Resolution Decision JSON from Stage 3..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 2: Detected Sentiment */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">Detected Sentiment</span>
                <span className="font-mono text-[11px] text-slate-400">sentiment</span>
              </div>
              <div
                role="radiogroup"
                aria-label="Detected customer sentiment"
                className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md"
              >
                {SENTIMENT_OPTIONS.map((option) => {
                  const active = draft.sentiment === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => updateField('sentiment', option)}
                      className={`py-2 px-3 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500">
                {draft.sentiment === 'Negative'
                  ? 'Negative tone: leads with specific empathy, short sentences, zero defensiveness.'
                  : 'Neutral/Positive tone: stays concise and skips extended empathy.'}
              </p>
            </div>

            {/* Slot 3: Customer Name */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="responder-customer-name"
                  className="text-xs font-semibold text-slate-900"
                >
                  Customer Name
                </label>
                <button
                  type="button"
                  onClick={() => updateField('customerName', 'Customer')}
                  className="font-mono text-[11px] text-blue-700 hover:text-blue-800 whitespace-nowrap"
                >
                  Use &quot;Customer&quot;
                </button>
              </div>
              <input
                id="responder-customer-name"
                type="text"
                maxLength={80}
                value={draft.customerName}
                onChange={(e) => updateField('customerName', e.target.value)}
                placeholder="Customer"
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">Press Ctrl + Enter to generate</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={loading || (!draft.resolutionJson && !activeResult && !error)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <span>{loading ? 'Generating…' : 'Generate Response'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>

          {/* Sample response cases */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Sample Resolution Inputs</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Load verified resolution JSON outputs to test tone rules and compliance guardrails.
              </p>
            </div>
            <ul className="divide-y divide-slate-200">
              {SAMPLE_RESPONSE_CASES.map((sample) => (
                <li key={sample.id}>
                  <button
                    type="button"
                    onClick={() => handleLoadSample(sample, false)}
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

        {/* Right column: Plain-text customer draft + guardrail check */}
        <div className="lg:col-span-7 flex flex-col">
          <ResponseResultPanel
            responseText={activeResult?.responseText ?? null}
            durationMs={activeResult?.durationMs ?? null}
            checks={activeResult?.checks ?? null}
            loading={loading}
            error={error}
            onRetry={() => void runGeneration(draft)}
            onLoadSample={() => handleLoadSample(SAMPLE_RESPONSE_CASES[0], true)}
          />
        </div>
      </div>
    </div>
  );
}
