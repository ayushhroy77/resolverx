import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { ResponseGuardrailChecks } from '../types';
import { copyTextToClipboard } from '../utils/export';

interface ResponseResultPanelProps {
  responseText: string | null;
  durationMs: number | null;
  checks: ResponseGuardrailChecks | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  onLoadSample?: () => void;
}

export function ResponseResultPanel({
  responseText,
  durationMs,
  checks,
  loading,
  error,
  onRetry,
  onLoadSample,
}: ResponseResultPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!responseText) return;
    const ok = await copyTextToClipboard(responseText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const wordCount = responseText
    ? responseText
        .trim()
        .split(/\s+/)
        .filter(Boolean).length
    : 0;

  return (
    <section
      aria-label="Customer-facing response draft"
      className="bg-white border border-slate-200 rounded-lg flex flex-col h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
            Customer-Facing Draft
          </h2>
          {responseText && !loading && (
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              · {wordCount} words{durationMs !== null ? ` · ${durationMs} ms` : ''}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          disabled={!responseText || loading}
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
              <span>Copy Plain Text</span>
            </>
          )}
        </button>
      </div>

      <div className="p-6 flex-1 flex flex-col">
        {loading ? (
          <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Generating reply">
            <div className="h-4 w-28 bg-slate-200 rounded" />
            <div className="space-y-2">
              <div className="h-4 w-full bg-slate-200 rounded" />
              <div className="h-4 w-11/12 bg-slate-100 rounded" />
            </div>
            <div className="space-y-2 pt-2">
              <div className="h-4 w-full bg-slate-200 rounded" />
              <div className="h-4 w-5/6 bg-slate-100 rounded" />
            </div>
            <div className="space-y-2 pt-2">
              <div className="h-3.5 w-3/4 bg-slate-200 rounded" />
              <div className="h-3.5 w-2/3 bg-slate-100 rounded" />
              <div className="h-3.5 w-4/5 bg-slate-100 rounded" />
            </div>
            <div className="space-y-2 pt-4">
              <div className="h-4 w-32 bg-slate-100 rounded" />
              <div className="h-4 w-36 bg-slate-200 rounded" />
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
                <h3 className="text-sm font-semibold text-red-900">Response generation failed</h3>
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
                  <span>Retry Generation</span>
                </button>
              </div>
            )}
          </div>
        ) : !responseText ? (
          <div className="my-auto py-10 text-center max-w-md mx-auto space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Ready to draft a customer-facing response
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Supply a verified Resolution Decision JSON, detected sentiment, and customer name on
              the left to generate a plain-text support reply with{' '}
              <span className="font-mono text-slate-800">•</span> bullets and zero internal leakage.
            </p>
            {onLoadSample && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Run Damaged-Laptop Test
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col space-y-6">
            {/* Plain text preview */}
            <div className="space-y-2 flex-1 flex flex-col">
              <div className="text-xs font-medium text-slate-500">
                Plain Text Output · JSON mode OFF · No markdown headers
              </div>
              <div className="flex-1 rounded-md border border-slate-200 bg-slate-50/60 p-6">
                <pre className="font-sans text-[15px] leading-relaxed text-slate-900 whitespace-pre-wrap break-words max-w-[68ch]">
                  {responseText}
                </pre>
              </div>
            </div>

            {/* Deterministic guardrail audit computed directly on generated text */}
            {checks && (
              <div className="pt-5 border-t border-slate-200 space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  Response Guardrail Check
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100">
                    <dt className="text-slate-600">&ldquo;I apologise&rdquo; limit (&le; 1)</dt>
                    <dd
                      className={`inline-flex items-center gap-1.5 font-mono tabular-nums ${
                        checks.apologyCount <= 1 ? 'text-emerald-700' : 'text-red-700 font-semibold'
                      }`}
                    >
                      {checks.apologyCount <= 1 ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{checks.apologyCount} / 1</span>
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100">
                    <dt className="text-slate-600">Plain text &amp; • bullets</dt>
                    <dd
                      className={`inline-flex items-center gap-1.5 font-mono tabular-nums ${
                        !checks.hasMarkdownHeaders && checks.bulletCount > 0
                          ? 'text-emerald-700'
                          : 'text-amber-700 font-medium'
                      }`}
                    >
                      {!checks.hasMarkdownHeaders && checks.bulletCount > 0 ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {checks.hasMarkdownHeaders
                          ? 'Header found'
                          : `${checks.bulletCount} bullets`}
                      </span>
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100">
                    <dt className="text-slate-600">Internal references</dt>
                    <dd
                      className={`inline-flex items-center gap-1.5 font-mono ${
                        checks.internalLeakMatches.length === 0
                          ? 'text-emerald-700'
                          : 'text-red-700 font-semibold'
                      }`}
                    >
                      {checks.internalLeakMatches.length === 0 ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>None</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>{checks.internalLeakMatches.join(', ')}</span>
                        </>
                      )}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100">
                    <dt className="text-slate-600">Unverified promises</dt>
                    <dd
                      className={`inline-flex items-center gap-1.5 font-mono ${
                        checks.unverifiedCommitmentMatches.length === 0
                          ? 'text-emerald-700'
                          : 'text-red-700 font-semibold'
                      }`}
                    >
                      {checks.unverifiedCommitmentMatches.length === 0 ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>None</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>{checks.unverifiedCommitmentMatches.join(', ')}</span>
                        </>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
