import { useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { SAMPLE_RESOLUTION_CASES } from '../data/samples';
import type { ResolveApiResponse, SampleResolutionCase } from '../types';
import { ResolutionResultPanel } from './ResolutionResultPanel';

export interface ResolverDraft {
  consolidatedComplaint: string;
  classificationJson: string;
  orderInfo: string;
  policyChunks: string;
}

interface ResolverViewProps {
  draft: ResolverDraft;
  onDraftChange: (next: ResolverDraft) => void;
  activeResult: ResolveApiResponse | null;
  onResultChange: (res: ResolveApiResponse | null) => void;
  onSendToResponder?: (resolutionJson: string, classificationJson: string) => void;
  onSendToEscalation?: (payload: {
    consolidatedComplaint: string;
    classificationJson: string;
    resolutionJson: string;
    policyChunks: string;
  }) => void;
}

export function ResolverView({
  draft,
  onDraftChange,
  activeResult,
  onResultChange,
  onSendToResponder,
  onSendToEscalation,
}: ResolverViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    !loading &&
    draft.consolidatedComplaint.trim().length > 0 &&
    draft.policyChunks.trim().length > 0;

  const runResolution = async (payloadDraft: ResolverDraft) => {
    const complaint = payloadDraft.consolidatedComplaint.trim();
    const chunks = payloadDraft.policyChunks.trim();
    if (!complaint || !chunks || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consolidatedComplaint: complaint,
          classificationJson: payloadDraft.classificationJson.trim(),
          orderInfo: payloadDraft.orderInfo.trim() || 'unknown',
          policyChunks: chunks,
        }),
      });

      const payload = (await response.json()) as ResolveApiResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || `Request failed with status ${response.status}.`);
      }

      onResultChange(payload);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate resolution right now.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runResolution(draft);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault();
      void runResolution(draft);
    }
  };

  const handleLoadSample = (sample: SampleResolutionCase, autoRun = false) => {
    const nextDraft: ResolverDraft = {
      consolidatedComplaint: sample.consolidatedComplaint,
      classificationJson: sample.classificationJson,
      orderInfo: sample.orderInfo,
      policyChunks: sample.policyChunks,
    };
    onDraftChange(nextDraft);
    setError(null);
    if (autoRun) {
      void runResolution(nextDraft);
    }
  };

  const handleClear = () => {
    onDraftChange({
      consolidatedComplaint: '',
      classificationJson: '',
      orderInfo: 'unknown',
      policyChunks: '',
    });
    onResultChange(null);
    setError(null);
  };

  const updateField = <K extends keyof ResolverDraft>(key: K, value: ResolverDraft[K]) => {
    onDraftChange({ ...draft, [key]: value });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Policy-Grounded Resolution Specialist
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Recommend a resolution strictly from supplied policy chunks and order information—never
          promising unauthorized refunds or inventing unstated policy terms.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: 4-slot resolution input form + sample test cases */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
          >
            {/* Slot 1: Customer Complaint */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="resolver-complaint"
                  className="text-xs font-semibold text-slate-900"
                >
                  Customer Complaint
                </label>
                <span className="font-mono text-[11px] text-slate-400">
                  consolidated_complaint
                </span>
              </div>
              <textarea
                id="resolver-complaint"
                value={draft.consolidatedComplaint}
                onChange={(e) => updateField('consolidatedComplaint', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={3}
                placeholder="Paste the consolidated customer complaint summary..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 2: Classification JSON */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="resolver-classification"
                  className="text-xs font-semibold text-slate-900"
                >
                  Classification JSON
                </label>
                <span className="font-mono text-[11px] text-slate-400">classification_json</span>
              </div>
              <textarea
                id="resolver-classification"
                value={draft.classificationJson}
                onChange={(e) => updateField('classificationJson', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={4}
                placeholder='{"category": "...", "severity": "...", "escalation_required": false}'
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 3: Order Information */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="resolver-order" className="text-xs font-semibold text-slate-900">
                  Order Information
                </label>
                <button
                  type="button"
                  onClick={() => updateField('orderInfo', 'unknown')}
                  className="font-mono text-[11px] text-blue-700 hover:text-blue-800 whitespace-nowrap"
                >
                  Set &quot;unknown&quot;
                </button>
              </div>
              <textarea
                id="resolver-order"
                value={draft.orderInfo}
                onChange={(e) => updateField('orderInfo', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={3}
                placeholder='Paste order JSON or leave as "unknown"'
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            {/* Slot 4: Retrieved Policy Chunks */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="resolver-policy" className="text-xs font-semibold text-slate-900">
                  Retrieved Policy Chunks (Use ONLY These)
                </label>
                <span className="font-mono text-[11px] text-slate-400">[file.pdf, page N]</span>
              </div>
              <textarea
                id="resolver-policy"
                value={draft.policyChunks}
                onChange={(e) => updateField('policyChunks', e.target.value)}
                onKeyDown={handleKeyDown}
                rows={5}
                placeholder="[replacement_policy.pdf, page 2]&#10;Paste exact retrieved company policy excerpts..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 leading-5 focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">Press Ctrl + Enter to resolve</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={
                    loading ||
                    (!draft.consolidatedComplaint &&
                      !draft.classificationJson &&
                      !draft.policyChunks &&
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
                  <span>{loading ? 'Resolving…' : 'Recommend Resolution'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>

          {/* Sample test cases */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Sample Policy Cases</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Load grounded test scenarios including the replacement_policy.pdf appeal check.
              </p>
            </div>
            <ul className="divide-y divide-slate-200">
              {SAMPLE_RESOLUTION_CASES.map((sample) => (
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

        {/* Right column: Resolution recommendation output */}
        <div className="lg:col-span-7 flex flex-col">
          <ResolutionResultPanel
            result={activeResult?.result ?? null}
            rawJson={activeResult?.rawJson ?? null}
            durationMs={activeResult?.durationMs ?? null}
            loading={loading}
            error={error}
            onRetry={() => void runResolution(draft)}
            onLoadSample={() => handleLoadSample(SAMPLE_RESOLUTION_CASES[0], true)}
            onSendToResponder={
              onSendToResponder && activeResult
                ? () => onSendToResponder(activeResult.rawJson, draft.classificationJson)
                : undefined
            }
            onSendToEscalation={
              onSendToEscalation && activeResult
                ? () =>
                    onSendToEscalation({
                      consolidatedComplaint: draft.consolidatedComplaint,
                      classificationJson: draft.classificationJson,
                      resolutionJson: activeResult.rawJson,
                      policyChunks: draft.policyChunks,
                    })
                : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}
