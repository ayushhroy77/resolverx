import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { ConsolidationResult } from '../types';
import { copyTextToClipboard } from '../utils/export';

interface ConsolidationResultPanelProps {
  result: ConsolidationResult | null;
  rawJson: string | null;
  durationMs: number | null;
  messageCount: number | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  onLoadSample?: () => void;
  onSendToClassifier?: (consolidatedComplaint: string) => void;
}

export function ConsolidationResultPanel({
  result,
  rawJson,
  durationMs,
  messageCount,
  loading,
  error,
  onRetry,
  onLoadSample,
  onSendToClassifier,
}: ConsolidationResultPanelProps) {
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
      aria-label="Consolidated output"
      className="bg-white border border-slate-200 rounded-lg flex flex-col h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
            Consolidated Output
          </h2>
          {result && !loading && (
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              {messageCount !== null ? `· ${messageCount} msgs` : ''}
              {durationMs !== null ? ` · ${durationMs} ms` : ''}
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
          <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Consolidating messages">
            <div className="space-y-2.5">
              <div className="h-3 w-36 bg-slate-100 rounded" />
              <div className="h-4 w-full bg-slate-200 rounded" />
              <div className="h-4 w-11/12 bg-slate-200 rounded" />
              <div className="h-4 w-3/4 bg-slate-100 rounded" />
            </div>
            <div className="pt-5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <div className="h-3 w-24 bg-slate-100 rounded" />
                <div className="h-4 w-48 bg-slate-200 rounded" />
                <div className="h-4 w-40 bg-slate-100 rounded" />
                <div className="h-4 w-44 bg-slate-100 rounded" />
              </div>
              <div className="space-y-2.5">
                <div className="h-3 w-28 bg-slate-100 rounded" />
                <div className="h-4 w-44 bg-slate-200 rounded" />
                <div className="h-4 w-36 bg-slate-100 rounded" />
              </div>
            </div>
            <div className="pt-5 border-t border-slate-100 space-y-2.5">
              <div className="h-3 w-32 bg-slate-100 rounded" />
              <div className="h-4 w-64 bg-slate-200 rounded" />
              <div className="h-4 w-56 bg-slate-100 rounded" />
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
                <h3 className="text-sm font-semibold text-red-900">Consolidation failed</h3>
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
                  <span>Retry Consolidation</span>
                </button>
              </div>
            )}
          </div>
        ) : !result || !rawJson ? (
          <div className="my-auto py-10 text-center max-w-md mx-auto space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Ready to consolidate a message thread
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Add short customer messages on the left to merge them into one lossless complaint
              summary with preserved facts, mentioned evidence, and missing resolution details.
            </p>
            {onLoadSample && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Run Sample Thread
                </button>
              </div>
            )}
          </div>
        ) : outputTab === 'json' ? (
          <div className="flex-1 flex flex-col space-y-3">
            <div className="text-xs text-slate-500">
              Strict JSON payload · 4 schema fields · No inferred sentiment, intent, or policy outcome
            </div>
            <pre className="flex-1 overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-6 p-5 rounded-md border border-slate-800">
              <code>{rawJson}</code>
            </pre>
          </div>
        ) : (
          <div className="space-y-6 flex-1 flex flex-col">
            {/* Consolidated summary + handoff CTA to Stage 2 */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-medium text-slate-500">
                  Consolidated Complaint Summary
                </div>
                {onSendToClassifier && (
                  <button
                    type="button"
                    onClick={() => onSendToClassifier(result.consolidated_complaint)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    <span>Send to Classifier</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-900 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-4">
                {result.consolidated_complaint}
              </p>
            </div>

            {/* Structured fact & evidence split with clean hairline dividers */}
            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-slate-200">
              <div className="py-5 md:pr-6 border-b border-slate-200">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <h3 className="text-xs font-semibold text-slate-700">Preserved Facts</h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {result.facts.length}
                  </span>
                </div>
                {result.facts.length === 0 ? (
                  <p className="text-xs text-slate-500">No explicit facts stated.</p>
                ) : (
                  <ul className="space-y-2 text-sm text-slate-800">
                    {result.facts.map((fact, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-snug">
                        <span className="font-mono text-xs text-slate-400 pt-0.5 shrink-0 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="py-5 md:pl-6 md:border-l border-b border-slate-200">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <h3 className="text-xs font-semibold text-slate-700">Evidence Mentioned</h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {result.evidence_mentioned.length}
                  </span>
                </div>
                {result.evidence_mentioned.length === 0 ? (
                  <p className="text-xs text-slate-500">No evidence referenced in messages.</p>
                ) : (
                  <ul className="space-y-2 text-sm text-slate-800">
                    {result.evidence_mentioned.map((evidence, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-snug">
                        <span className="font-mono text-xs text-slate-400 pt-0.5 shrink-0 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{evidence}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Missing information audit */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-700 shrink-0" />
                  <h3 className="text-xs font-semibold text-amber-800">
                    Missing Information Needed for Resolution
                  </h3>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {result.missing_info.length}
                </span>
              </div>
              {result.missing_info.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No critical missing details flagged for resolution.
                </p>
              ) : (
                <ul className="space-y-1.5 text-sm text-slate-800">
                  {result.missing_info.map((missing, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 leading-snug">
                      <span className="font-mono text-xs text-amber-700 pt-0.5 shrink-0 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{missing}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Compact Strict JSON preview */}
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
