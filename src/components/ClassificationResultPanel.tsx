import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { ClassificationResult, Sentiment, Severity } from '../types';
import { copyTextToClipboard } from '../utils/export';

interface ClassificationResultPanelProps {
  result: ClassificationResult | null;
  rawJson: string | null;
  durationMs: number | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  onLoadSample?: () => void;
  onSendToResolver?: () => void;
}

function getSentimentTextStyle(sentiment: Sentiment): string {
  switch (sentiment) {
    case 'Positive':
      return 'text-emerald-700';
    case 'Negative':
      return 'text-red-700';
    default:
      return 'text-slate-700';
  }
}

function getSeverityTextStyle(severity: Severity): string {
  switch (severity) {
    case 'Critical':
      return 'text-red-700 font-semibold';
    case 'High':
      return 'text-red-600 font-semibold';
    case 'Medium':
      return 'text-amber-700 font-medium';
    case 'Low':
      return 'text-emerald-700 font-medium';
  }
}

function getSeverityLevel(severity: Severity): number {
  switch (severity) {
    case 'Low':
      return 1;
    case 'Medium':
      return 2;
    case 'High':
      return 3;
    case 'Critical':
      return 4;
  }
}

export function ClassificationResultPanel({
  result,
  rawJson,
  durationMs,
  loading,
  error,
  onRetry,
  onLoadSample,
  onSendToResolver,
}: ClassificationResultPanelProps) {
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
      aria-label="Classification output"
      className="bg-white border border-slate-200 rounded-lg flex flex-col h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
            Classification Output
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
          <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Classifying message">
            <div className="h-14 bg-slate-100 rounded-md" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2">
                <div className="h-3 w-20 bg-slate-100 rounded" />
                <div className="h-5 w-44 bg-slate-200 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-16 bg-slate-100 rounded" />
                <div className="h-5 w-40 bg-slate-200 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-24 bg-slate-100 rounded" />
                <div className="h-5 w-28 bg-slate-200 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-20 bg-slate-100 rounded" />
                <div className="h-5 w-24 bg-slate-200 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-28 bg-slate-100 rounded" />
                <div className="h-5 w-20 bg-slate-200 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-24 bg-slate-100 rounded" />
                <div className="h-5 w-32 bg-slate-200 rounded" />
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="h-3 w-24 bg-slate-100 rounded" />
              <div className="h-4 w-full bg-slate-200 rounded" />
              <div className="h-4 w-3/4 bg-slate-100 rounded" />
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
                <h3 className="text-sm font-semibold text-red-900">Classification failed</h3>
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
                  <span>Retry Classification</span>
                </button>
              </div>
            )}
          </div>
        ) : !result || !rawJson ? (
          <div className="my-auto py-10 text-center max-w-md mx-auto space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Ready to classify a customer message
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Submit any e-commerce complaint on the left to extract category, intent, sentiment,
              severity, escalation routing, calibrated confidence, and single-sentence reasoning as
              strict JSON.
            </p>
            {onLoadSample && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Run Sample Complaint
                </button>
              </div>
            )}
          </div>
        ) : outputTab === 'json' ? (
          <div className="flex-1 flex flex-col space-y-3">
            <div className="text-xs text-slate-500">
              Strict JSON payload · 7 schema fields · No prose or markdown fences
            </div>
            <pre className="flex-1 overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-6 p-5 rounded-md border border-slate-800">
              <code>{rawJson}</code>
            </pre>
          </div>
        ) : (
          <div className="space-y-6 flex-1 flex flex-col">
            {/* Routing decision strip - flat surface with 1px hairline border, explicit icon + text */}
            <div
              className={`flex items-center justify-between gap-4 px-4 py-3.5 rounded-md border ${
                result.escalation_required
                  ? 'bg-red-50/70 border-red-200 text-red-900'
                  : 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {result.escalation_required ? (
                  <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold">
                    {result.escalation_required
                      ? 'Escalation Required — Route to Specialist Desk'
                      : 'Standard Resolution — Eligible for Automated Handling'}
                  </div>
                </div>
              </div>
              <span className="font-mono text-xs font-medium shrink-0">
                escalation_required: {String(result.escalation_required)}
              </span>
            </div>

            {/* Structured 6-field specification grid using hairline dividers, no nested cards */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-slate-200">
              <div className="py-4 sm:pr-6 border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Category</dt>
                <dd
                  className={`mt-1.5 text-sm font-semibold ${
                    result.category.toLowerCase() === 'unknown'
                      ? 'font-mono text-slate-500'
                      : 'text-slate-900'
                  }`}
                >
                  {result.category}
                </dd>
              </div>

              <div className="py-4 sm:pl-6 sm:border-l border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Intent</dt>
                <dd
                  className={`mt-1.5 text-sm font-semibold ${
                    result.intent.toLowerCase() === 'unknown'
                      ? 'font-mono text-slate-500'
                      : 'text-slate-900'
                  }`}
                >
                  {result.intent}
                </dd>
              </div>

              <div className="py-4 sm:pr-6 border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Sentiment</dt>
                <dd className={`mt-1.5 text-sm font-semibold ${getSentimentTextStyle(result.sentiment)}`}>
                  {result.sentiment}
                </dd>
              </div>

              <div className="py-4 sm:pl-6 sm:border-l border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Severity</dt>
                <dd className="mt-1.5 flex items-center justify-between gap-3">
                  <span className={`text-sm ${getSeverityTextStyle(result.severity)}`}>
                    {result.severity}
                  </span>
                  <span className="flex items-center gap-1" aria-hidden="true">
                    {[1, 2, 3, 4].map((step) => {
                      const active = step <= getSeverityLevel(result.severity);
                      const barColor =
                        result.severity === 'Critical' || result.severity === 'High'
                          ? 'bg-red-600'
                          : result.severity === 'Medium'
                            ? 'bg-amber-600'
                            : 'bg-emerald-600';
                      return (
                        <span
                          key={step}
                          className={`h-1.5 w-4 rounded-xs ${active ? barColor : 'bg-slate-200'}`}
                        />
                      );
                    })}
                  </span>
                </dd>
              </div>

              <div className="py-4 sm:pr-6 border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Escalation Flag</dt>
                <dd
                  className={`mt-1.5 font-mono text-sm font-medium ${
                    result.escalation_required ? 'text-red-700' : 'text-slate-700'
                  }`}
                >
                  {result.escalation_required ? 'true' : 'false'}
                </dd>
              </div>

              <div className="py-4 sm:pl-6 sm:border-l border-b border-slate-200">
                <dt className="text-xs font-medium text-slate-500">Calibrated Confidence</dt>
                <dd className="mt-1.5 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {result.confidence.toFixed(2)}
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {Math.round(result.confidence * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-blue-700"
                      style={{ width: `${Math.round(result.confidence * 100)}%` }}
                    />
                  </div>
                </dd>
              </div>
            </dl>

            {/* Single-sentence reasoning + Stage 3 handoff */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-medium text-slate-500">
                  Reasoning (Single Sentence)
                </div>
                {onSendToResolver && (
                  <button
                    type="button"
                    onClick={onSendToResolver}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    <span>Send to Resolver</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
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
