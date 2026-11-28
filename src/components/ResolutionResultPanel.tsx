import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { ResolutionResult } from '../types';
import { copyTextToClipboard } from '../utils/export';

interface ResolutionResultPanelProps {
  result: ResolutionResult | null;
  rawJson: string | null;
  durationMs: number | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  onLoadSample?: () => void;
  onSendToResponder?: () => void;
  onSendToEscalation?: () => void;
}

export function ResolutionResultPanel({
  result,
  rawJson,
  durationMs,
  loading,
  error,
  onRetry,
  onLoadSample,
  onSendToResponder,
  onSendToEscalation,
}: ResolutionResultPanelProps) {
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
      aria-label="Resolution recommendation output"
      className="bg-white border border-slate-200 rounded-lg flex flex-col h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
            Resolution Recommendation
          </h2>
          {durationMs !== null && result && !loading && (
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              · {durationMs} ms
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
          <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Generating resolution">
            <div className="h-14 bg-slate-100 rounded-md" />
            <div className="space-y-2.5">
              <div className="h-3 w-36 bg-slate-100 rounded" />
              <div className="h-5 w-4/5 bg-slate-200 rounded" />
            </div>
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="h-3 w-32 bg-slate-100 rounded" />
              <div className="h-16 bg-slate-100 rounded-md" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
              <div className="space-y-2">
                <div className="h-3 w-24 bg-slate-100 rounded" />
                <div className="h-4 w-44 bg-slate-200 rounded" />
                <div className="h-4 w-36 bg-slate-100 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-24 bg-slate-100 rounded" />
                <div className="h-4 w-48 bg-slate-200 rounded" />
                <div className="h-4 w-40 bg-slate-100 rounded" />
              </div>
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
                <h3 className="text-sm font-semibold text-red-900">Resolution failed</h3>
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
                  <span>Retry Resolution</span>
                </button>
              </div>
            )}
          </div>
        ) : !result || !rawJson ? (
          <div className="my-auto py-10 text-center max-w-md mx-auto space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Ready to recommend a policy-grounded resolution
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Provide the customer complaint, classification JSON, order details (or{' '}
              <span className="font-mono text-slate-800">unknown</span>), and retrieved policy
              chunks on the left to produce a strictly cited JSON resolution.
            </p>
            {onLoadSample && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Run replacement_policy.pdf Test
                </button>
              </div>
            )}
          </div>
        ) : outputTab === 'json' ? (
          <div className="flex-1 flex flex-col space-y-3">
            <div className="text-xs text-slate-500">
              Strict JSON payload · 7 schema fields · Grounded exclusively in supplied policy chunks
            </div>
            <pre className="flex-1 overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-6 p-5 rounded-md border border-slate-800">
              <code>{rawJson}</code>
            </pre>
          </div>
        ) : (
          <div className="space-y-6 flex-1 flex flex-col">
            {/* Autonomous vs Escalation guardrail strip */}
            <div
              className={`px-4 py-3.5 rounded-md border space-y-1.5 ${
                result.can_resolve_autonomously
                  ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
                  : 'bg-red-50/70 border-red-200 text-red-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {result.can_resolve_autonomously ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" />
                  )}
                  <span className="text-sm font-semibold">
                    {result.can_resolve_autonomously
                      ? 'Autonomous Resolution Authorized'
                      : 'Escalation / Human Verification Required'}
                  </span>
                </div>
                <span className="font-mono text-xs font-medium shrink-0">
                  can_resolve_autonomously: {String(result.can_resolve_autonomously)}
                </span>
              </div>
              {result.escalation_reason && (
                <p className="text-xs text-red-900 pl-6.5 leading-relaxed">
                  Escalation reason: {result.escalation_reason}
                </p>
              )}
              {!result.escalation_reason && (
                <p className="text-xs font-mono text-slate-600 pl-6.5">
                  escalation_reason: null
                </p>
              )}
            </div>

            {/* Recommended action + Stage 4 handoff */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-medium text-slate-500">Recommended Action</div>
                {(onSendToResponder || onSendToEscalation) && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onSendToEscalation && (
                      <button
                        type="button"
                        onClick={onSendToEscalation}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                      >
                        <span>Check Escalation (3×)</span>
                      </button>
                    )}
                    {onSendToResponder && (
                      <button
                        type="button"
                        onClick={onSendToResponder}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                      >
                        <span>Draft Customer Reply</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
              <p className="text-base font-semibold text-slate-900 leading-snug">
                {result.recommended_action}
              </p>
            </div>

            {/* Grounded policy citations */}
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-slate-500 shrink-0" />
                  <h3 className="text-xs font-semibold text-slate-700">
                    Cited Policy References
                  </h3>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {result.policy_references.length}
                </span>
              </div>

              {result.policy_references.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No authoritative policy clause matched in the supplied chunks.
                </p>
              ) : (
                <ul className="space-y-3">
                  {result.policy_references.map((ref, idx) => (
                    <li
                      key={`${ref.file}-${ref.page}-${idx}`}
                      className="rounded-md border border-slate-200 bg-slate-50/70 px-4 py-3 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 font-mono text-xs text-slate-600">
                        <span className="font-semibold text-slate-900">{ref.file}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Page {ref.page}</span>
                      </div>
                      <blockquote className="text-sm text-slate-800 leading-relaxed">
                        &ldquo;{ref.quote}&rdquo;
                      </blockquote>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Required Info & Next Steps two-column hairline grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-slate-200">
              <div className="py-5 md:pr-6 border-b border-slate-200">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <h3 className="text-xs font-semibold text-slate-700">Required Info</h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {result.required_info.length}
                  </span>
                </div>
                {result.required_info.length === 0 ? (
                  <p className="text-xs text-slate-500">No additional information required.</p>
                ) : (
                  <ul className="space-y-2 text-sm text-slate-800">
                    {result.required_info.map((info, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-snug">
                        <span className="font-mono text-xs text-amber-700 pt-0.5 shrink-0 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{info}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="py-5 md:pl-6 md:border-l border-b border-slate-200">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <h3 className="text-xs font-semibold text-slate-700">Next Steps</h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {result.next_steps.length}
                  </span>
                </div>
                {result.next_steps.length === 0 ? (
                  <p className="text-xs text-slate-500">No next steps listed.</p>
                ) : (
                  <ol className="space-y-2 text-sm text-slate-800">
                    {result.next_steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-snug">
                        <span className="font-mono text-xs text-slate-400 pt-0.5 shrink-0 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>

            {/* Reasoning */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Reasoning</div>
              <p className="text-sm text-slate-800 leading-relaxed">{result.reasoning}</p>
            </div>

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
