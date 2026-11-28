import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { PROMPT_VERSION_CATALOG, SAMPLE_COMPLAINTS } from '../data/samples';
import type {
  PromptExperimentApiResponse,
  PromptExperimentRun,
  PromptVersionId,
} from '../types';
import { copyTextToClipboard } from '../utils/export';

interface PromptLabViewProps {
  message: string;
  onMessageChange: (value: string) => void;
  activeResult: PromptExperimentApiResponse | null;
  onResultChange: (res: PromptExperimentApiResponse | null) => void;
}

type LabSelection = PromptVersionId | 'compare';

const COMPARE_FIELDS = [
  'category',
  'intent',
  'sentiment',
  'severity',
  'escalation_required',
  'confidence',
  'reasoning',
];

function formatValue(val: unknown): string {
  if (val === undefined) return '— (omitted)';
  if (val === null) return 'null';
  if (typeof val === 'boolean') return String(val);
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NaN';
  if (typeof val === 'string') return val;
  return JSON.stringify(val);
}

function countAuditPasses(run: PromptExperimentRun): number {
  const { audit } = run;
  let score = 0;
  if (audit.validJson) score += 1;
  if (audit.validSentimentEnum) score += 1;
  if (audit.validSeverityEnum) score += 1;
  if (audit.hasEscalationBoolean) score += 1;
  if (audit.confidenceInRange) score += 1;
  if (audit.hasReasoning) score += 1;
  return score;
}

export function PromptLabView({
  message,
  onMessageChange,
  activeResult,
  onResultChange,
}: PromptLabViewProps) {
  const [selection, setSelection] = useState<LabSelection>('v2_role');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const previewVersionId: PromptVersionId = selection === 'compare' ? 'v2_role' : selection;
  const activeSpec = PROMPT_VERSION_CATALOG[previewVersionId];

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const runExperiment = async (customerMessage: string, sel: LabSelection) => {
    const trimmed = customerMessage.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/prompt-experiment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          mode: sel === 'compare' ? 'compare' : 'single',
          versionId: sel === 'compare' ? 'v2_role' : sel,
        }),
      });

      const payload = (await response.json()) as PromptExperimentApiResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || `Request failed with status ${response.status}.`);
      }

      onResultChange(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Prompt experiment request failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runExperiment(message, selection);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && message.trim().length > 0 && !loading) {
      e.preventDefault();
      void runExperiment(message, selection);
    }
  };

  const handleSelectSample = (sampleMessage: string, autoRun = false) => {
    onMessageChange(sampleMessage);
    setError(null);
    if (autoRun) {
      void runExperiment(sampleMessage, selection);
    }
  };

  const handleClear = () => {
    onMessageChange('');
    onResultChange(null);
    setError(null);
  };

  const renderComplianceRows = (run: PromptExperimentRun) => {
    const { audit } = run;
    const checks = [
      {
        label: 'Valid JSON object',
        ok: audit.validJson,
        detail: audit.validJson ? 'Pass' : 'Invalid',
      },
      {
        label: 'Strict Sentiment enum',
        ok: audit.validSentimentEnum,
        detail: audit.validSentimentEnum ? String(run.parsed?.sentiment) : formatValue(run.parsed?.sentiment),
      },
      {
        label: 'Strict Severity enum',
        ok: audit.validSeverityEnum,
        detail: audit.validSeverityEnum ? String(run.parsed?.severity) : formatValue(run.parsed?.severity),
      },
      {
        label: 'escalation_required boolean',
        ok: audit.hasEscalationBoolean,
        detail: audit.hasEscalationBoolean
          ? String(run.parsed?.escalation_required)
          : 'Non-boolean',
      },
      {
        label: 'Confidence in 0–1',
        ok: audit.confidenceInRange,
        detail: audit.confidenceInRange
          ? Number(run.parsed?.confidence).toFixed(2)
          : formatValue(run.parsed?.confidence),
      },
      {
        label: 'Single-sentence reasoning',
        ok: audit.hasReasoning,
        detail: audit.hasReasoning ? 'Present' : 'Omitted',
      },
    ];

    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
        {checks.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100"
          >
            <dt className="text-slate-600">{item.label}</dt>
            <dd
              className={`inline-flex items-center gap-1.5 font-mono tabular-nums ${
                item.ok ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {item.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate max-w-[140px]">{item.detail}</span>
            </dd>
          </div>
        ))}
      </dl>
    );
  };

  const singleRun = activeResult?.mode === 'single' ? activeResult.runs[0] ?? null : null;
  const compareRuns = activeResult?.mode === 'compare' ? activeResult.runs : [];

  const submitLabel = loading
    ? selection === 'compare'
      ? 'Running v1, v2 & Prod…'
      : `Running ${activeSpec.shortLabel}…`
    : selection === 'compare'
      ? 'Compare All 3 Versions'
      : `Run ${activeSpec.shortLabel}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Prompt Engineering Lab
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Evaluate versioned classification prompts—from{' '}
            <span className="font-mono text-slate-800">v1_zero_shot.txt</span> to{' '}
            <span className="font-mono text-slate-800">v2_role.txt</span> and production rules—on
            the exact same customer complaint.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Prompt version selection"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-md shrink-0"
        >
          {(
            [
              ['v1_zero_shot', 'v1 Zero-Shot'],
              ['v2_role', 'v2 Role'],
              ['v2_structured_rules', 'Prod Rules'],
              ['compare', 'Compare All (3)'],
            ] as Array<[LabSelection, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selection === id}
              onClick={() => setSelection(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                selection === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: Active prompt file + message composer + benchmark complaints */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
          >
            {/* Active prompt reference */}
            <div className="space-y-2 pb-4 border-b border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-medium text-slate-700 truncate">
                  {selection === 'compare'
                    ? 'backend/prompts/versions/ (3 versions)'
                    : activeSpec.file}
                </span>
                {selection !== 'compare' && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(activeSpec.id, activeSpec.prompt)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                  >
                    {copiedId === activeSpec.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {selection === 'compare' ? (
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5 text-xs text-slate-700">
                  <div className="font-mono">01. v1_zero_shot.txt · Minimal field list</div>
                  <div className="font-mono">02. v2_role.txt · Senior analyst + enums + reasoning</div>
                  <div className="font-mono">03. v2_structured_rules.txt · Strict schema &amp; ₹10k rules</div>
                </div>
              ) : (
                <pre className="bg-slate-50 border border-slate-200 rounded-md p-3 font-mono text-xs text-slate-800 leading-5 whitespace-pre-wrap max-h-48 overflow-y-auto">
                  <code>{activeSpec.prompt}</code>
                </pre>
              )}

              <div className="text-xs text-slate-500">
                {selection === 'compare'
                  ? 'Runs all three versioned prompts in parallel on the same message.'
                  : activeSpec.summary}
              </div>
            </div>

            {/* Customer message input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="lab-message" className="text-xs font-semibold text-slate-900">
                  Customer Message
                </label>
                <span className="font-mono text-[11px] text-slate-400">customer_message</span>
              </div>
              <textarea
                id="lab-message"
                value={message}
                onChange={(e) => onMessageChange(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={6000}
                rows={6}
                placeholder="Paste a customer complaint to benchmark the selected prompt version..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">Press Ctrl + Enter to run</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={loading || (!message && !activeResult && !error)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
                <button
                  type="submit"
                  disabled={loading || message.trim().length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <span>{submitLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>

          {/* Benchmark test complaints */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Benchmark Complaints</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Load complaints to compare zero-shot, role-prompted, and rule-constrained outputs.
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

        {/* Right column: Experiment output */}
        <section
          aria-label="Prompt experiment results"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
                {activeResult?.mode === 'compare'
                  ? '3-Version Comparison (v1 · v2 Role · Prod)'
                  : singleRun
                    ? `Output (${singleRun.label})`
                    : `Output (${activeSpec.title})`}
              </h2>
              {singleRun && !loading && (
                <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                  · {singleRun.durationMs} ms · {countAuditPasses(singleRun)}/6 checks
                </span>
              )}
            </div>

            {singleRun && !loading && (
              <button
                type="button"
                onClick={() => void handleCopy('single-json', singleRun.rawJson)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedId === 'single-json' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="p-6 flex-1 flex flex-col">
            {loading ? (
              <div className="space-y-6 animate-pulse" aria-busy="true">
                <div className="h-36 bg-slate-100 rounded-md" />
                <div className="space-y-2.5">
                  <div className="h-3 w-36 bg-slate-100 rounded" />
                  <div className="h-8 bg-slate-100 rounded" />
                  <div className="h-8 bg-slate-100 rounded" />
                  <div className="h-8 bg-slate-100 rounded" />
                </div>
              </div>
            ) : error ? (
              <div
                role="alert"
                className="my-auto py-8 px-6 border border-red-200 bg-red-50/50 rounded-md space-y-4"
              >
                <div className="flex items-start gap-3">
                  <ShieldAlert className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-red-900">Experiment failed</h3>
                    <p className="text-sm text-red-800 leading-relaxed">{error}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void runExperiment(message, selection)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry Experiment</span>
                </button>
              </div>
            ) : !activeResult ? (
              <div className="my-auto py-10 text-center max-w-md mx-auto space-y-4">
                <h3 className="text-base font-semibold text-slate-900">
                  Ready to evaluate {selection === 'compare' ? 'all 3 prompt versions' : activeSpec.file.split('/').pop()}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Run the selected customer complaint through{' '}
                  <span className="font-mono text-slate-800">v2_role.txt</span>—or switch to{' '}
                  <span className="font-medium text-slate-900">Compare All (3)</span> to inspect
                  schema compliance and field accuracy across every prompt iteration.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleSelectSample(SAMPLE_COMPLAINTS[0].message, true)}
                    className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Run Sample Experiment
                  </button>
                </div>
              </div>
            ) : activeResult.mode === 'compare' && compareRuns.length > 0 ? (
              <div className="space-y-6 flex-1 flex flex-col">
                {/* Summary metrics strip across versions */}
                <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 rounded-md divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                  {compareRuns.map((run) => {
                    const score = countAuditPasses(run);
                    return (
                      <div key={run.versionId} className="p-3.5 space-y-1">
                        <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                          {run.versionId}.txt
                        </div>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span
                            className={`font-mono tabular-nums font-medium ${
                              score === 6 ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {score}/6 checks
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {run.durationMs} ms
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Field-by-field comparison table */}
                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                        <th className="py-2.5 pl-4 pr-3 whitespace-nowrap">Field</th>
                        {compareRuns.map((run) => (
                          <th key={run.versionId} className="py-2.5 px-3 whitespace-nowrap">
                            {PROMPT_VERSION_CATALOG[run.versionId].shortLabel}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {COMPARE_FIELDS.map((field) => {
                        const vals = compareRuns.map((r) => formatValue(r.parsed?.[field]));
                        const normalized = new Set(vals.map((v) => v.toLowerCase()));
                        const differs = normalized.size > 1;
                        return (
                          <tr
                            key={field}
                            className={differs ? 'bg-amber-50/40' : 'bg-white'}
                          >
                            <td className="py-2.5 pl-4 pr-3 font-mono text-slate-600 whitespace-nowrap align-top">
                              {field}
                            </td>
                            {vals.map((val, idx) => (
                              <td
                                key={`${field}-${idx}`}
                                className="py-2.5 px-3 text-slate-800 align-top break-words max-w-[200px]"
                              >
                                {val}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Raw JSON cards per version */}
                <div className="space-y-4 mt-auto">
                  {compareRuns.map((run) => (
                    <div key={run.versionId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-slate-600">{run.file}</span>
                        <button
                          type="button"
                          onClick={() => void handleCopy(run.versionId, run.rawJson)}
                          className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                        >
                          {copiedId === run.versionId ? 'Copied' : 'Copy JSON'}
                        </button>
                      </div>
                      <pre className="overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-5 p-3.5 rounded-md">
                        <code>{run.rawJson}</code>
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            ) : singleRun ? (
              <div className="space-y-6 flex-1 flex flex-col">
                {/* Extracted fields from raw run output */}
                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                        <th className="py-2.5 pl-4 pr-3 whitespace-nowrap">Returned Field</th>
                        <th className="py-2.5 pl-3 pr-4">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {singleRun.parsed ? (
                        Object.entries(singleRun.parsed).map(([key, val]) => (
                          <tr key={key}>
                            <td className="py-2.5 pl-4 pr-3 font-mono text-slate-600 whitespace-nowrap align-top">
                              {key}
                            </td>
                            <td className="py-2.5 pl-3 pr-4 text-slate-900 font-medium break-words">
                              {formatValue(val)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={2} className="py-3 px-4 text-red-700">
                            Output was not a valid JSON object.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Schema & rule compliance check */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-700">
                    ResolveX Contract Audit (vs. Production Spec)
                  </div>
                  {renderComplianceRows(singleRun)}
                </div>

                {/* Raw JSON payload */}
                <div className="pt-4 border-t border-slate-200 mt-auto space-y-2">
                  <div className="text-xs font-medium text-slate-500">
                    Raw JSON from {singleRun.file}
                  </div>
                  <pre className="overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-5 p-4 rounded-md">
                    <code>{singleRun.rawJson}</code>
                  </pre>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
