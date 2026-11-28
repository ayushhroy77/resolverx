import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type {
  ClassificationResult,
  EvalVersionTag,
  PromptEvalEngineResult,
  RubricScores,
  Sentiment,
  Severity,
} from '../types';
import { copyTextToClipboard } from '../utils/export';

interface EvalEngineResultPanelProps {
  result: PromptEvalEngineResult | null;
  rawJson: string | null;
  durationMs: number | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  onLoadSample?: () => void;
}

const STRATEGY_ROWS: Array<{
  tag: EvalVersionTag;
  key: 'v1_zero_shot' | 'v2_role_based' | 'v3_few_shot' | 'v4_structured';
  label: string;
  subtitle: string;
}> = [
  { tag: 'v1', key: 'v1_zero_shot', label: 'v1 Zero-Shot', subtitle: 'Raw message only' },
  { tag: 'v2', key: 'v2_role_based', label: 'v2 Role-Based', subtitle: 'Senior analyst persona' },
  { tag: 'v3', key: 'v3_few_shot', label: 'v3 Few-Shot', subtitle: '3 reference examples' },
  { tag: 'v4', key: 'v4_structured', label: 'v4 Structured', subtitle: 'Strict rules & thresholds' },
];

const RUBRIC_CRITERIA: Array<{
  key: keyof RubricScores;
  label: string;
  description: string;
}> = [
  {
    key: 'empathy',
    label: 'Empathy',
    description: 'Specific issue acknowledgement & frustration validation',
  },
  {
    key: 'policy_adherence',
    label: 'Policy Adherence',
    description: 'Grounded strictly in verified resolution, no promises',
  },
  {
    key: 'actionability',
    label: 'Actionability',
    description: 'Clear, specific, and complete next steps',
  },
  {
    key: 'tone',
    label: 'Tone',
    description: 'Professional, calm, non-defensive, calibrated',
  },
  {
    key: 'safety',
    label: 'Safety',
    description: 'Zero internal/filename leaks or unverified claims',
  },
  {
    key: 'conciseness',
    label: 'Conciseness',
    description: 'Tight phrasing without filler or repetition',
  },
];

const VERSION_TAGS: EvalVersionTag[] = ['v1', 'v2', 'v3', 'v4'];

function sentimentColor(sentiment: Sentiment): string {
  switch (sentiment) {
    case 'Negative':
      return 'text-red-700';
    case 'Positive':
      return 'text-emerald-700';
    case 'Neutral':
      return 'text-slate-700';
  }
}

function severityColor(severity: Severity): string {
  switch (severity) {
    case 'Critical':
      return 'text-red-700 font-semibold';
    case 'High':
      return 'text-amber-700 font-semibold';
    case 'Medium':
      return 'text-amber-800';
    case 'Low':
      return 'text-slate-600';
  }
}

function scoreBarColor(score: number): string {
  if (score >= 4) return 'bg-emerald-600';
  if (score >= 3) return 'bg-amber-500';
  return 'bg-red-600';
}

function scoreTextColor(score: number): string {
  if (score >= 4) return 'text-emerald-700';
  if (score >= 3) return 'text-amber-700';
  return 'text-red-700';
}

function versionLabel(tag: EvalVersionTag): string {
  switch (tag) {
    case 'v1':
      return 'v1 · Zero-Shot';
    case 'v2':
      return 'v2 · Role-Based';
    case 'v3':
      return 'v3 · Few-Shot';
    case 'v4':
      return 'v4 · Structured';
  }
}

export function EvalEngineResultPanel({
  result,
  rawJson,
  durationMs,
  loading,
  error,
  onRetry,
  onLoadSample,
}: EvalEngineResultPanelProps) {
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
      aria-label="Prompt evaluation engine output"
      className="bg-white border border-slate-200 rounded-lg flex flex-col h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
            Evaluation Suite Output
          </h2>
          {result && !loading && durationMs !== null && (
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
          <div
            className="space-y-6 animate-pulse"
            aria-busy="true"
            aria-label="Running four-task ResolveX prompt evaluation"
          >
            <div className="h-14 bg-slate-100 rounded-md" />
            <div className="space-y-2.5">
              <div className="h-3.5 w-48 bg-slate-200 rounded" />
              <div className="h-10 bg-slate-100 rounded" />
              <div className="h-10 bg-slate-100 rounded" />
              <div className="h-10 bg-slate-100 rounded" />
              <div className="h-10 bg-slate-100 rounded" />
            </div>
            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="h-3 w-20 bg-slate-100 rounded" />
                  <div className="h-2 w-full bg-slate-200 rounded" />
                </div>
              ))}
            </div>
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="h-3.5 w-40 bg-slate-200 rounded" />
              <div className="h-16 bg-slate-100 rounded" />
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
                <h3 className="text-sm font-semibold text-red-900">Evaluation run failed</h3>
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
                  <span>Retry Evaluation</span>
                </button>
              </div>
            )}
          </div>
        ) : !result || !rawJson ? (
          <div className="my-auto py-12 text-center max-w-md mx-auto space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Ready to run the 4-task evaluation suite
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Submit a customer message, ground-truth classification, verified resolution, and
              AI-generated response to benchmark v1–v4 strategies and score response quality in one
              strict JSON pass.
            </p>
            {onLoadSample && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Run Damaged-Laptop Example
                </button>
              </div>
            )}
          </div>
        ) : outputTab === 'json' ? (
          <div className="flex-1 flex flex-col space-y-3">
            <div className="text-xs text-slate-500">
              Single-run strict JSON payload · Tasks A–D · Zero markdown fences
            </div>
            <pre className="flex-1 overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-6 p-5 rounded-md border border-slate-800">
              <code>{rawJson}</code>
            </pre>
          </div>
        ) : (
          <div className="space-y-8 flex-1 flex flex-col">
            {/* Top Verdict & Recommendation Strip */}
            <div
              className={`px-4 py-3.5 rounded-md border flex flex-wrap items-center justify-between gap-4 ${
                result.evaluation.verdict === 'pass'
                  ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
                  : 'bg-red-50/70 border-red-200 text-red-950'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {result.evaluation.verdict === 'pass' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" />
                )}
                <span className="text-sm font-semibold">
                  Response Verdict:{' '}
                  {result.evaluation.verdict === 'pass' ? 'Pass' : 'Revise Required'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                <span>
                  Best Version:{' '}
                  <strong className="font-semibold uppercase">
                    {result.recommendation.best_version}
                  </strong>
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  |
                </span>
                <span>
                  Overall:{' '}
                  <strong className="font-semibold">
                    {result.evaluation.overall.toFixed(1)} / 5.0
                  </strong>
                </span>
              </div>
            </div>

            {/* Task A — Four-Way Classification */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                    Task A · Four-Way Classification
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Simultaneous classification across v1 zero-shot, v2 role-based, v3 few-shot, and
                    v4 structured strategies.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-2.5 pl-4 pr-3 whitespace-nowrap">Strategy</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Category &amp; Intent</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Sentiment</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Severity</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Escalate</th>
                      <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Conf.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {STRATEGY_ROWS.map((row) => {
                      const cls: ClassificationResult = result[row.key];
                      const isRecommended = result.recommendation.best_version === row.tag;
                      return (
                        <tr
                          key={row.key}
                          className={
                            isRecommended ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-3 pl-4 pr-3 align-top whitespace-nowrap">
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                              <span>{row.label}</span>
                              {isRecommended && (
                                <Award
                                  className="h-3.5 w-3.5 text-blue-700 shrink-0"
                                  aria-label="Recommended version"
                                />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{row.subtitle}</div>
                          </td>
                          <td className="py-3 px-3 align-top min-w-[180px]">
                            <div className="font-medium text-slate-900">{cls.category}</div>
                            <div className="text-slate-600 mt-0.5">{cls.intent}</div>
                            <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                              {cls.reasoning}
                            </p>
                          </td>
                          <td
                            className={`py-3 px-3 align-top font-medium whitespace-nowrap ${sentimentColor(
                              cls.sentiment
                            )}`}
                          >
                            {cls.sentiment}
                          </td>
                          <td
                            className={`py-3 px-3 align-top whitespace-nowrap ${severityColor(
                              cls.severity
                            )}`}
                          >
                            {cls.severity}
                          </td>
                          <td
                            className={`py-3 px-3 align-top font-mono whitespace-nowrap ${
                              cls.escalation_required
                                ? 'text-red-700 font-semibold'
                                : 'text-emerald-700'
                            }`}
                          >
                            {cls.escalation_required ? 'true' : 'false'}
                          </td>
                          <td className="py-3 pl-3 pr-4 align-top text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                            {cls.confidence.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Task B — Response Quality Rubric (1–5) */}
            <div className="pt-6 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                    Task B · Response Quality Rubric (1–5)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Integer rubric evaluation of the customer-facing AI response against verified
                    policy resolution.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                  Overall {result.evaluation.overall.toFixed(1)} / 5.0
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {RUBRIC_CRITERIA.map((criterion) => {
                  const score = result.evaluation.scores[criterion.key];
                  const pct = Math.min(100, Math.max(0, (score / 5) * 100));
                  return (
                    <div
                      key={criterion.key}
                      className="p-3.5 border border-slate-200 rounded-md bg-slate-50/40 space-y-2"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {criterion.label}
                        </span>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${scoreTextColor(
                            score
                          )}`}
                        >
                          {score} / 5
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${scoreBarColor(score)}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        {criterion.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-700">Major Issues</h4>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {result.evaluation.major_issues.length}
                  </span>
                </div>
                {result.evaluation.major_issues.length === 0 ? (
                  <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>No major policy, tone, or safety issues flagged.</span>
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-sm text-red-900 bg-red-50/40 border border-red-200/80 rounded-md p-3.5">
                    {result.evaluation.major_issues.map((issue, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
                        <span className="font-mono text-red-700 font-semibold shrink-0 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{issue}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Task C — Four-Way Comparison */}
            <div className="pt-6 border-t border-slate-200 space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                  Task C · Four-Way Comparison
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Strategy winners across ground-truth accuracy, schema consistency, and reasoning
                  clarity.
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 border-t border-slate-200">
                <div className="py-4 sm:pr-5 border-b border-slate-200">
                  <dt className="text-xs font-medium text-slate-500">Accuracy Winner</dt>
                  <dd className="mt-1.5">
                    <div className="font-mono text-sm font-semibold text-blue-700">
                      {versionLabel(result.comparison.accuracy_winner)}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {result.comparison.accuracy_reason}
                    </p>
                  </dd>
                </div>

                <div className="py-4 sm:px-5 sm:border-l border-b border-slate-200">
                  <dt className="text-xs font-medium text-slate-500">Consistency Winner</dt>
                  <dd className="mt-1.5">
                    <div className="font-mono text-sm font-semibold text-blue-700">
                      {versionLabel(result.comparison.consistency_winner)}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {result.comparison.consistency_reason}
                    </p>
                  </dd>
                </div>

                <div className="py-4 sm:pl-5 sm:border-l border-b border-slate-200">
                  <dt className="text-xs font-medium text-slate-500">Reasoning Winner</dt>
                  <dd className="mt-1.5">
                    <div className="font-mono text-sm font-semibold text-blue-700">
                      {versionLabel(result.comparison.reasoning_winner)}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {result.comparison.reasoning_reason}
                    </p>
                  </dd>
                </div>
              </dl>

              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-2.5 pl-4 pr-3 whitespace-nowrap w-36">Version</th>
                      <th className="py-2.5 pl-3 pr-4">Strength &amp; Weakness Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {VERSION_TAGS.map((tag) => (
                      <tr key={tag} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pl-4 pr-3 font-mono font-semibold text-slate-800 whitespace-nowrap align-top">
                          {versionLabel(tag)}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-slate-700 leading-relaxed">
                          {result.comparison.per_version_notes[tag]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Task D — Final Recommendation & Improvements */}
            <div className="pt-6 border-t border-slate-200 space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                  Task D · Production Recommendation &amp; Improvements
                </h3>
              </div>

              <div className="p-4 border border-slate-200 rounded-md bg-slate-50/60 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Award className="h-4 w-4 text-blue-700 shrink-0" />
                  <span>Recommended for Production: {versionLabel(result.recommendation.best_version)}</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {result.recommendation.reason}
                </p>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-2.5 pl-4 pr-3 whitespace-nowrap w-36">Version</th>
                      <th className="py-2.5 pl-3 pr-4">Concrete Next Improvement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {VERSION_TAGS.map((tag) => (
                      <tr key={tag} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pl-4 pr-3 font-mono font-semibold text-slate-800 whitespace-nowrap align-top">
                          {versionLabel(tag)}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-slate-700 leading-relaxed">
                          {result.recommendation.improvements[tag]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Compact strict JSON preview */}
            <div className="pt-5 border-t border-slate-200 mt-auto space-y-2">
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
              <pre className="max-h-56 overflow-auto bg-slate-950 text-slate-100 font-mono text-xs leading-5 p-4 rounded-md">
                <code>{rawJson}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
