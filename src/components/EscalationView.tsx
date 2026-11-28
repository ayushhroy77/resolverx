import { useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { SAMPLE_ESCALATION_CASES } from '../data/samples';
import type { EscalateApiResponse, SampleEscalationCase } from '../types';
import { EscalationResultPanel } from './EscalationResultPanel';

export interface EscalationDraft {
  consolidatedComplaint: string;
  classificationJson: string;
  resolutionJson: string;
  policyChunks: string;
}

interface EscalationViewProps {
  draft: EscalationDraft;
  onDraftChange: (next: EscalationDraft) => void;
  activeResult: EscalateApiResponse | null;
  onResultChange: (res: EscalateApiResponse | null) => void;
}

export function EscalationView({
  draft,
  onDraftChange,
  activeResult,
  onResultChange,
}: EscalationViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    !loading &&
    draft.consolidatedComplaint.trim().length > 0 &&
    draft.resolutionJson.trim().length > 0;

  const runEscalationJudge = async (payloadDraft: EscalationDraft) => {
    const complaint = payloadDraft.consolidatedComplaint.trim();
    const resJson = payloadDraft.resolutionJson.trim();
    if (!complaint || !resJson || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/judge-escalation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consolidatedComplaint: complaint,
          classificationJson: payloadDraft.classificationJson.trim(),
          resolutionJson: resJson,
          policyChunks: payloadDraft.policyChunks.trim(),
        }),
      });

      const payload = (await response.json()) as EscalateApiResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || `Request failed with status ${response.status}.`);
      }

      onResultChange(payload);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to evaluate escalation status right now.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runEscalationJudge(draft);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault();
      void runEscalationJudge(draft);
    }
  };

  const handleLoadSample = (sample: SampleEscalationCase, autoRun = false) => {
    const nextDraft: EscalationDraft = {
      consolidatedComplaint: sample.consolidatedComplaint,
      classificationJson: sample.classificationJson,
      resolutionJson: sample.resolutionJson,
      policyChunks: sample.policyChunks,
    };
    onDraftChange(nextDraft);
    setError(null);
    if (autoRun) {
      void runEscalationJudge(nextDraft);
    }
  };

  const handleClear = () => {
    onDraftChange({
      consolidatedComplaint: '',
      classificationJson: '',
      resolutionJson: '',
      policyChunks: '',
    });
    onResultChange(null);
    setError(null);
  };

  const updateField = <K extends keyof EscalationDraft>(key: K, value: EscalationDraft[K]) => {
    onDraftChange({ ...draft, [key]: value });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Escalation Judge (3× Majority Vote)
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Audit a case before the response reaches the customer by running three independent judge
          passes in parallel and aggregating the majority verdict with priority tiering (P1–P4).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: 4-slot escalation judge input + samples */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
          >
            {/* Slot 1: Complaint */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="judge-complaint"
                  className="text-xs font-semibold text-slate-900"
                >
                  Complaint
                </label>
                <span className="font-mono text-[11px] text-slate-400">
                  consolidated_complaint
                </span>
              </div>
              <textarea
                id="judge-complaint"
                value={draft.consolidatedComplaint}
                onChange={(e) => updateField('consolidatedComplaint', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={3}
                placeholder="Paste the consolidated customer complaint..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 2: Classification JSON */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="judge-classification"
                  className="text-xs font-semibold text-slate-900"
                >
                  Classification JSON
                </label>
                <span className="font-mono text-[11px] text-slate-400">classification_json</span>
              </div>
              <textarea
                id="judge-classification"
                value={draft.classificationJson}
                onChange={(e) => updateField('classificationJson', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={4}
                placeholder='{"category": "...", "confidence": 0.91, "escalation_required": false}'
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 3: Proposed Resolution JSON */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="judge-resolution"
                  className="text-xs font-semibold text-slate-900"
                >
                  Proposed Resolution JSON
                </label>
                <span className="font-mono text-[11px] text-slate-400">resolution_json</span>
              </div>
              <textarea
                id="judge-resolution"
                value={draft.resolutionJson}
                onChange={(e) => updateField('resolutionJson', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={5}
                placeholder='{"recommended_action": "...", "policy_references": [...]}'
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 4: Policy Chunks Used */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="judge-policy" className="text-xs font-semibold text-slate-900">
                  Policy Chunks Used
                </label>
                <span className="font-mono text-[11px] text-slate-400">
                  retrieved_policy_chunks
                </span>
              </div>
              <textarea
                id="judge-policy"
                value={draft.policyChunks}
                onChange={(e) => updateField('policyChunks', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={4}
                placeholder="[replacement_policy.pdf, page 2]&#10;Paste policy chunks referenced by the proposed resolution..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">Press Ctrl + Enter to run 3× audit</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={
                    loading ||
                    (!draft.consolidatedComplaint &&
                      !draft.resolutionJson &&
                      !activeResult &&
                      !error)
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
                  <span>{loading ? 'Running 3× Vote…' : 'Run 3× Escalation Judge'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>

          {/* Sample escalation cases */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Sample Audit Cases</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Test P1, P2, P3, and autonomous pass scenarios across three independent judge runs.
              </p>
            </div>
            <ul className="divide-y divide-slate-200">
              {SAMPLE_ESCALATION_CASES.map((sample) => (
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

        {/* Right column: Escalation verdict + 3x vote panel */}
        <div className="lg:col-span-7 flex flex-col">
          <EscalationResultPanel
            result={activeResult?.result ?? null}
            rawJson={activeResult?.rawJson ?? null}
            durationMs={activeResult?.durationMs ?? null}
            votes={activeResult?.votes ?? null}
            trueVotes={activeResult?.trueVotes ?? null}
            totalVotes={activeResult?.totalVotes ?? null}
            unanimous={activeResult?.unanimous ?? null}
            loading={loading}
            error={error}
            onRetry={() => void runEscalationJudge(draft)}
            onLoadSample={() => handleLoadSample(SAMPLE_ESCALATION_CASES[0], true)}
          />
        </div>
      </div>
    </div>
  );
}
