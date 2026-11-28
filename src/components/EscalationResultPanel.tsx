import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type {
  EscalationPriority,
  EscalationResult,
  EscalationVoteRun,
} from '../types';
import { copyTextToClipboard } from '../utils/export';

interface EscalationResultPanelProps {
  result: EscalationResult | null;
  rawJson: string | null;
  durationMs: number | null;
  votes: EscalationVoteRun[] | null;
  trueVotes: number | null;
  totalVotes: number | null;
  unanimous: boolean | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  onLoadSample?: () => void;
}

const PRIORITY_DESCRIPTIONS: Record<EscalationPriority, string> = {
  P1: 'Fraud / Legal / Financial > ₹10,000',
  P2: 'Repeated unresolved / Confidence < 0.60',
  P3: 'Policy gap / Unauthorized action',
  P4: 'Customer requested human, no urgent risk',
};

function priorityTextColor(priority: EscalationPriority): string {
  switch (priority) {
    case 'P1':
      return 'text-red-700 font-semibold';
    case 'P2':
      return 'text-amber-700 font-semibold';
    case 'P3':
      return 'text-amber-800 font-semibold';
    case 'P4':
      return 'text-slate-700 font-semibold';
  }
}

export function EscalationResultPanel({
  result,
  rawJson,
  durationMs,
  votes,
  trueVotes,
  totalVotes,
  unanimous,
  loading,
  error,
  onRetry,
  onLoadSample,
}: EscalationResultPanelProps) {
  const [outputTab, setOutputTab] = useState<'structured' | 'json'>('structured');
  const [copied, setCopied] = useState(false);

  const handleCopyJson = async () => {
    if (!rawJson) return;
    const ok = await copyTextToClipboard(rawJson);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section
      aria-label="Escalation judge verdict"
      className="bg-white border border-slate-200 rounded-lg flex flex-col h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
            Escalation Verdict
          </h2>
          {result && !loading && durationMs !== null && (
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              · 3× majority vote · {durationMs} ms
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Output format"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
          >
            <button
              type="button"
              role="tab"
              aria-selected={outputTab === 'structured'}
              onClick={() => setOutputTab('structured')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 ${
                outputTab === 'structured'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Structured
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={outputTab === 'json'}
              onClick={() => setOutputTab('json')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 ${
                outputTab === 'json'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Strict JSON
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyJson}
            disabled={!rawJson || loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            {copied ? (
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
        </div>
      </div>

      <div className="p-6 flex-1 flex flex-col">
        {loading ? (
          <div
            className="space-y-6 animate-pulse"
            aria-busy="true"
            aria-label="Running 3x majority vote escalation judge"
          >
            <div className="h-14 bg-slate-100 rounded-md" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="space-y-2">
                <div className="h-3 w-16 bg-slate-100 rounded" />
                <div className="h-5 w-24 bg-slate-200 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-24 bg-slate-100 rounded" />
                <div className="h-5 w-40 bg-slate-200 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-20 bg-slate-100 rounded" />
                <div className="h-5 w-28 bg-slate-200 rounded" />
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="h-3 w-36 bg-slate-100 rounded" />
              <div className="h-4 w-3/4 bg-slate-200 rounded" />
              <div className="h-4 w-2/3 bg-slate-100 rounded" />
            </div>
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="h-3 w-40 bg-slate-100 rounded" />
              <div className="h-9 bg-slate-100 rounded" />
              <div className="h-9 bg-slate-100 rounded" />
              <div className="h-9 bg-slate-100 rounded" />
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
                <h3 className="text-sm font-semibold text-red-900">Escalation audit failed</h3>
                <p className="text-sm text-red-800 leading-relaxed">{error}</p>
              </div>
            </div>
            {onRetry && (
              <div>
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry 3× Judge</span>
                </button>
              </div>
            )}
          </div>
        ) : !result || !rawJson ? (
          <div className="my-auto py-10 text-center max-w-md mx-auto space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Ready to run 3× majority-vote escalation check
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Submit a complaint, classification, proposed resolution, and policy chunks on the left
              to run three independent judge passes and aggregate the strict majority verdict.
            </p>
            {onLoadSample && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Run Damaged-Laptop Audit
                </button>
              </div>
            )}
          </div>
        ) : outputTab === 'json' ? (
          <div className="flex-1 flex flex-col space-y-3">
            <div className="text-xs text-slate-500">
              Strict JSON payload · Aggregated from 3 independent judge passes · Majority vote on
              escalate
            </div>
            <pre className="flex-1 overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-6 p-5 rounded-md border border-slate-800">
              <code>{rawJson}</code>
            </pre>
          </div>
        ) : (
          <div className="space-y-6 flex-1 flex flex-col">
            {/* Majority verdict strip */}
            <div
              className={`px-4 py-3.5 rounded-md border flex flex-wrap items-center justify-between gap-3 ${
                result.escalate
                  ? 'bg-red-50/70 border-red-200 text-red-950'
                  : 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {result.escalate ? (
                  <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                )}
                <span className="text-sm font-semibold">
                  {result.escalate
                    ? 'Hold Response — Human Support Review Required'
                    : 'Cleared — Safe to Send Customer Response'}
                </span>
              </div>
              {trueVotes !== null && totalVotes !== null && (
                <span className="font-mono text-xs font-medium tabular-nums shrink-0">
                  {trueVotes}/{totalVotes} escalate · {unanimous ? 'Unanimous' : 'Majority'}
                </span>
              )}
            </div>

            {/* Priority / Suggested Team / Verdict spec strip */}
            <dl className="grid grid-cols-1 sm:grid-cols-3 border-t border-slate-200">
              <div className="py-4 sm:pr-5 border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Priority</dt>
                <dd className="mt-1.5">
                  <div className={`font-mono text-base ${priorityTextColor(result.priority)}`}>
                    {result.priority}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                    {PRIORITY_DESCRIPTIONS[result.priority]}
                  </div>
                </dd>
              </div>

              <div className="py-4 sm:px-5 sm:border-l border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Suggested Team</dt>
                <dd className="mt-1.5 text-sm font-semibold text-slate-900">
                  {result.suggested_team}
                </dd>
              </div>

              <div className="py-4 sm:pl-5 sm:border-l border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Majority Verdict</dt>
                <dd
                  className={`mt-1.5 font-mono text-sm font-semibold ${
                    result.escalate ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  escalate: {String(result.escalate)}
                </dd>
              </div>
            </dl>

            {/* Escalation reasons */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-700">Escalation Reasons</h3>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {result.reasons.length}
                </span>
              </div>
              {result.reasons.length === 0 ? (
                <p className="text-xs text-slate-500">No escalation triggers flagged.</p>
              ) : (
                <ul className="space-y-1.5 text-sm text-slate-800">
                  {result.reasons.map((reason, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 leading-snug">
                      <span className="font-mono text-xs text-slate-400 pt-0.5 shrink-0 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 3x Vote Transparency Table */}
            {votes && votes.length > 0 && (
              <div className="pt-5 border-t border-slate-200 space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  3× Independent Judge Passes
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                        <th className="py-2.5 pl-4 pr-3 whitespace-nowrap">Pass</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Vote</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Priority</th>
                        <th className="py-2.5 px-3">Suggested Team</th>
                        <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Latency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {votes.map((vote) => (
                        <tr key={vote.runIndex} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pl-4 pr-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            Run #{vote.runIndex}
                          </td>
                          <td
                            className={`py-2.5 px-3 font-mono font-medium whitespace-nowrap ${
                              vote.result.escalate ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            {vote.result.escalate ? 'escalate' : 'clear'}
                          </td>
                          <td
                            className={`py-2.5 px-3 font-mono whitespace-nowrap ${priorityTextColor(
                              vote.result.priority
                            )}`}
                          >
                            {vote.result.priority}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800">
                            {vote.result.suggested_team}
                          </td>
                          <td className="py-2.5 pl-3 pr-4 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            {vote.durationMs} ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Compact strict JSON preview */}
            <div className="pt-4 border-t border-slate-200 mt-auto space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Valid JSON Output</span>
                <button
                  type="button"
                  onClick={() => setOutputTab('json')}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Expand full view
                </button>
              </div>
              <pre className="overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-5 p-4 rounded-md">
                <code>{rawJson}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
