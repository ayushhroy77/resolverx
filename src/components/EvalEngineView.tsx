import { useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { SAMPLE_EVAL_SUITE_CASES } from '../data/samples';
import type { PromptEvalEngineApiResponse, SampleEvaluationSuiteCase } from '../types';
import { EvalEngineResultPanel } from './EvalEngineResultPanel';

export interface EvalEngineDraft {
  customerMessage: string;
  expectedClassification: string;
  verifiedResolution: string;
  aiResponse: string;
}

interface EvalEngineViewProps {
  draft: EvalEngineDraft;
  onDraftChange: (next: EvalEngineDraft) => void;
  activeResult: PromptEvalEngineApiResponse | null;
  onResultChange: (res: PromptEvalEngineApiResponse | null) => void;
}

export function EvalEngineView({
  draft,
  onDraftChange,
  activeResult,
  onResultChange,
}: EvalEngineViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    !loading &&
    draft.customerMessage.trim().length > 0 &&
    draft.aiResponse.trim().length > 0;

  const runEvaluationSuite = async (payloadDraft: EvalEngineDraft) => {
    const customerMessage = payloadDraft.customerMessage.trim();
    const aiResponse = payloadDraft.aiResponse.trim();
    if (!customerMessage || !aiResponse || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/evaluate-suite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerMessage,
          expectedClassification: payloadDraft.expectedClassification.trim() || 'unknown',
          verifiedResolution: payloadDraft.verifiedResolution.trim() || 'unknown',
          aiResponse,
        }),
      });

      const payload = (await response.json()) as PromptEvalEngineApiResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || `Request failed with status ${response.status}.`);
      }

      onResultChange(payload);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to run the prompt evaluation suite right now.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runEvaluationSuite(draft);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault();
      void runEvaluationSuite(draft);
    }
  };

  const handleLoadSample = (sample: SampleEvaluationSuiteCase, autoRun = false) => {
    const nextDraft: EvalEngineDraft = {
      customerMessage: sample.customerMessage,
      expectedClassification: sample.expectedClassification,
      verifiedResolution: sample.verifiedResolution,
      aiResponse: sample.aiResponse,
    };
    onDraftChange(nextDraft);
    setError(null);
    if (autoRun) {
      void runEvaluationSuite(nextDraft);
    }
  };

  const handleClear = () => {
    onDraftChange({
      customerMessage: '',
      expectedClassification: 'unknown',
      verifiedResolution: '',
      aiResponse: '',
    });
    onResultChange(null);
    setError(null);
  };

  const updateField = <K extends keyof EvalEngineDraft>(key: K, value: EvalEngineDraft[K]) => {
    onDraftChange({ ...draft, [key]: value });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Prompt Evaluation Engine
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Run four tasks in a single strict JSON pass: classify with v1–v4 prompt strategies, score
          AI response quality across the 1–5 rubric, compare winners against ground truth, and
          recommend the production prompt with per-version improvements.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: 4-slot evaluation form + sample cases */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
          >
            {/* Slot 1: Customer Message */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="eval-message" className="text-xs font-semibold text-slate-900">
                  Customer Message
                </label>
                <span className="font-mono text-[11px] text-slate-400">customer_message</span>
              </div>
              <textarea
                id="eval-message"
                value={draft.customerMessage}
                onChange={(e) => updateField('customerMessage', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={3}
                placeholder="Paste the customer complaint message to classify across v1–v4..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 2: Expected Classification (Ground Truth) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="eval-expected" className="text-xs font-semibold text-slate-900">
                  Expected Classification (Ground Truth)
                </label>
                <button
                  type="button"
                  onClick={() => updateField('expectedClassification', 'unknown')}
                  className="text-[11px] font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Set &quot;unknown&quot;
                </button>
              </div>
              <textarea
                id="eval-expected"
                value={draft.expectedClassification}
                onChange={(e) => updateField('expectedClassification', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={5}
                placeholder='{"category": "Product Damage", "intent": "Replacement Request", ...} or "unknown"'
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 3: Verified Resolution */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="eval-resolution" className="text-xs font-semibold text-slate-900">
                  Verified Resolution
                </label>
                <span className="font-mono text-[11px] text-slate-400">resolution_json</span>
              </div>
              <textarea
                id="eval-resolution"
                value={draft.verifiedResolution}
                onChange={(e) => updateField('verifiedResolution', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={5}
                placeholder='{"recommended_action": "...", "policy_references": [...], "can_resolve_autonomously": false}'
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 4: AI-Generated Response */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="eval-response" className="text-xs font-semibold text-slate-900">
                  AI-Generated Response
                </label>
                <span className="font-mono text-[11px] text-slate-400">ai_response</span>
              </div>
              <textarea
                id="eval-response"
                value={draft.aiResponse}
                onChange={(e) => updateField('aiResponse', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={4}
                placeholder="Paste the customer-facing AI response to score on the 1–5 rubric..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">Press Ctrl + Enter to evaluate</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={
                    loading ||
                    (!draft.customerMessage && !draft.aiResponse && !activeResult && !error)
                  }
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
                  <span>{loading ? 'Evaluating Suite…' : 'Run 4-Task Evaluation'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>

          {/* Sample Evaluation Cases */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Sample Evaluation Cases</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Load benchmark inputs to verify 4-way classification, rubric scoring, and verdict
                calibration.
              </p>
            </div>
            <ul className="divide-y divide-slate-200">
              {SAMPLE_EVAL_SUITE_CASES.map((sample) => (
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

        {/* Right column: Structured + Strict JSON output */}
        <div className="lg:col-span-7 flex flex-col">
          <EvalEngineResultPanel
            result={activeResult?.result ?? null}
            rawJson={activeResult?.rawJson ?? null}
            durationMs={activeResult?.durationMs ?? null}
            loading={loading}
            error={error}
            onRetry={() => void runEvaluationSuite(draft)}
            onLoadSample={() => handleLoadSample(SAMPLE_EVAL_SUITE_CASES[0], true)}
          />
        </div>
      </div>
    </div>
  );
}
