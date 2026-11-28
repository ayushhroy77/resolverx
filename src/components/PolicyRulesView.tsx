import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  CONSOLIDATION_PROMPT_REFERENCE,
  CONSOLIDATION_RULES,
  CONSOLIDATION_SCHEMA_JSON,
  ESCALATION_JUDGE_PROMPT_REFERENCE,
  ESCALATION_JUDGE_SCHEMA_JSON,
  ESCALATION_PRIORITY_MAP,
  ESCALATION_TRIGGERS,
  EVAL_ENGINE_PROMPT_REFERENCE,
  EVAL_ENGINE_SCHEMA_JSON,
  RESOLUTION_PROMPT_REFERENCE,
  RESOLUTION_RULES,
  RESOLUTION_SCHEMA_JSON,
  RESPONSE_PROMPT_REFERENCE,
  RESPONSE_TONE_RULES,
  STRICT_SCHEMA_JSON,
  SYSTEM_PROMPT_REFERENCE,
} from '../data/samples';
import { copyTextToClipboard } from '../utils/export';

type PolicyStage =
  | 'consolidation'
  | 'classification'
  | 'resolution'
  | 'response'
  | 'escalation'
  | 'eval-engine';

const EVAL_ENGINE_TASKS = [
  {
    index: 'A',
    title: 'Four-Way Classification',
    description:
      'Classify the same customer complaint simultaneously under v1_zero_shot, v2_role_based, v3_few_shot (3 reference examples), and v4_structured (strict ResolveX rules and ₹10,000 escalation triggers).',
  },
  {
    index: 'B',
    title: 'Response Quality Rubric (1–5)',
    description:
      'Score the customer-facing AI response on Empathy, Policy Adherence, Actionability, Tone, Safety, and Conciseness (integers 1–5), compute overall average, list major_issues, and assign verdict ("pass" or "revise").',
  },
  {
    index: 'C',
    title: 'Four-Way Strategy Comparison',
    description:
      'Compare v1–v4 against EXPECTED CLASSIFICATION ground truth (when supplied) to name winners for accuracy, consistency, and reasoning with one-sentence justifications plus per_version_notes.',
  },
  {
    index: 'D',
    title: 'Production Recommendation & Improvements',
    description:
      'Recommend best_version (v1–v4) for production with a concrete rationale and actionable next-step improvement for each prompt version.',
  },
];

const RESPONSE_OUTPUT_SPEC = `Format: Plain text only (JSON mode: OFF)
Prompt file: backend/prompts/phase5_response.txt
Bullets: • (U+2022)
Markdown headers: Prohibited

Required 5-part order:
1. Empathetic opening (specific to the issue)
2. Issue acknowledgement (one line)
3. Recommended resolution (verified decision only)
4. Clear next steps (bulleted with •)
5. Brief warm closing`;

export function PolicyRulesView() {
  const [stage, setStage] = useState<PolicyStage>('eval-engine');
  const [copiedTarget, setCopiedTarget] = useState<'prompt' | 'schema' | null>(null);

  const handleCopy = async (target: 'prompt' | 'schema', text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 1800);
    }
  };

  const activeSchema =
    stage === 'consolidation'
      ? CONSOLIDATION_SCHEMA_JSON
      : stage === 'classification'
        ? STRICT_SCHEMA_JSON
        : stage === 'resolution'
          ? RESOLUTION_SCHEMA_JSON
          : stage === 'response'
            ? RESPONSE_OUTPUT_SPEC
            : stage === 'escalation'
              ? ESCALATION_JUDGE_SCHEMA_JSON
              : EVAL_ENGINE_SCHEMA_JSON;

  const activePrompt =
    stage === 'consolidation'
      ? CONSOLIDATION_PROMPT_REFERENCE
      : stage === 'classification'
        ? SYSTEM_PROMPT_REFERENCE
        : stage === 'resolution'
          ? RESOLUTION_PROMPT_REFERENCE
          : stage === 'response'
            ? RESPONSE_PROMPT_REFERENCE
            : stage === 'escalation'
              ? ESCALATION_JUDGE_PROMPT_REFERENCE
              : EVAL_ENGINE_PROMPT_REFERENCE;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            ResolveX Pipeline Policy
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Active decision constraints, lossless consolidation rules, escalation triggers, and
            evaluation contracts enforced across all ResolveX stages.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Policy stage"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-md shrink-0"
        >
          {(
            [
              ['consolidation', '01. Consolidation'],
              ['classification', '02. Classification'],
              ['resolution', '03. Resolution'],
              ['response', '04. Response'],
              ['escalation', '05. Escalation'],
              ['eval-engine', '06. Eval Engine'],
            ] as Array<[PolicyStage, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={stage === id}
              onClick={() => setStage(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                stage === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Stage rules & constraints */}
        <div className="lg:col-span-7 space-y-6">
          {stage === 'consolidation' && (
            <>
              <section className="bg-white border border-slate-200 rounded-lg">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Context Consolidation Rules
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enforced before Stage 2 classification so fragmented customer chats become one
                    lossless record.
                  </p>
                </div>
                <ol className="divide-y divide-slate-200">
                  {CONSOLIDATION_RULES.map((rule) => (
                    <li key={rule.index} className="px-6 py-4 flex items-start gap-4">
                      <span className="font-mono text-xs font-semibold text-slate-400 pt-0.5 shrink-0 tabular-nums">
                        {rule.index}.
                      </span>
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-slate-900">{rule.title}</div>
                        <p className="text-sm text-slate-600 leading-relaxed">{rule.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="bg-white border border-slate-200 rounded-lg">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">Output Field Contract</h2>
                </div>
                <dl className="divide-y divide-slate-200 text-sm">
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-mono text-xs font-medium text-slate-600 pt-0.5">
                      consolidated_complaint
                    </dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Coherent narrative merging all messages without repetition, filler, or
                      invented details.
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-mono text-xs font-medium text-slate-600 pt-0.5">facts</dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Deduplicated array of every concrete fact stated (order IDs, amounts, dates,
                      product names).
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-mono text-xs font-medium text-slate-600 pt-0.5">
                      evidence_mentioned
                    </dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Photos, screenshots, videos, receipts, or rejection messages referenced by the
                      customer.
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-mono text-xs font-medium text-slate-600 pt-0.5">
                      missing_info
                    </dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Details not stated by the customer that are required to process a resolution.
                    </dd>
                  </div>
                </dl>
              </section>
            </>
          )}

          {stage === 'classification' && (
            <>
              <section className="bg-white border border-slate-200 rounded-lg">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Mandatory Escalation Triggers
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    <span className="font-mono text-slate-700">escalation_required</span> must
                    evaluate to <span className="font-mono text-red-700">true</span> when any of
                    the following conditions appear in the customer message.
                  </p>
                </div>
                <ol className="divide-y divide-slate-200">
                  {ESCALATION_TRIGGERS.map((rule) => (
                    <li key={rule.index} className="px-6 py-4 flex items-start gap-4">
                      <span className="font-mono text-xs font-semibold text-slate-400 pt-0.5 shrink-0 tabular-nums">
                        {rule.index}.
                      </span>
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-slate-900">{rule.title}</div>
                        <p className="text-sm text-slate-600 leading-relaxed">{rule.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="bg-white border border-slate-200 rounded-lg">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Field & Epistemic Constraints
                  </h2>
                </div>
                <dl className="divide-y divide-slate-200 text-sm">
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-medium text-slate-500">Zero Assumptions</dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Do not infer order details, amounts, or causes absent from the message. Use{' '}
                      <span className="font-mono text-slate-900">&quot;unknown&quot;</span> whenever
                      a field cannot be determined.
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-medium text-slate-500">Allowed Sentiment</dt>
                    <dd className="sm:col-span-2 font-mono text-xs text-slate-800 pt-0.5">
                      Positive · Neutral · Negative
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-medium text-slate-500">Allowed Severity</dt>
                    <dd className="sm:col-span-2 font-mono text-xs text-slate-800 pt-0.5">
                      Low · Medium · High · Critical
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-medium text-slate-500">Confidence</dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Calibrated numeric reliability estimate bounded to{' '}
                      <span className="font-mono text-slate-900">0.00 – 1.00</span>.
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-medium text-slate-500">Reasoning</dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Must be strictly a single concise sentence grounded in the input text.
                    </dd>
                  </div>
                </dl>
              </section>
            </>
          )}

          {stage === 'resolution' && (
            <>
              <section className="bg-white border border-slate-200 rounded-lg">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Policy-Grounded Resolution Hard Rules
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Recommendations must rely exclusively on supplied policy chunks and verified
                    order data.
                  </p>
                </div>
                <ol className="divide-y divide-slate-200">
                  {RESOLUTION_RULES.map((rule) => (
                    <li key={rule.index} className="px-6 py-4 flex items-start gap-4">
                      <span className="font-mono text-xs font-semibold text-slate-400 pt-0.5 shrink-0 tabular-nums">
                        {rule.index}.
                      </span>
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-slate-900">{rule.title}</div>
                        <p className="text-sm text-slate-600 leading-relaxed">{rule.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="bg-white border border-slate-200 rounded-lg">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">Output Field Contract</h2>
                </div>
                <dl className="divide-y divide-slate-200 text-sm">
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-mono text-xs font-medium text-slate-600 pt-0.5">
                      recommended_action
                    </dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Primary resolution guidance strictly permitted by the retrieved policy text.
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-mono text-xs font-medium text-slate-600 pt-0.5">
                      policy_references
                    </dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Exact <span className="font-mono text-xs">file</span>, numeric{' '}
                      <span className="font-mono text-xs">page</span>, and verbatim{' '}
                      <span className="font-mono text-xs">quote</span> supporting the decision.
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-mono text-xs font-medium text-slate-600 pt-0.5">
                      can_resolve_autonomously
                    </dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Boolean flag; forced to <span className="font-mono text-xs">false</span>{' '}
                      whenever policy text is insufficient or order details are missing/conflicting.
                    </dd>
                  </div>
                  <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="font-mono text-xs font-medium text-slate-600 pt-0.5">
                      escalation_reason
                    </dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      Explicit rationale string when escalated, or{' '}
                      <span className="font-mono text-xs">null</span> when autonomously resolvable.
                    </dd>
                  </div>
                </dl>
              </section>
            </>
          )}

          {stage === 'response' && (
            <section className="bg-white border border-slate-200 rounded-lg">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Customer-Facing Response Rules
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Loaded from{' '}
                  <span className="font-mono text-slate-700">
                    backend/prompts/phase5_response.txt
                  </span>{' '}
                  with plain-text output (JSON mode OFF).
                </p>
              </div>
              <ol className="divide-y divide-slate-200">
                {RESPONSE_TONE_RULES.map((rule) => (
                  <li key={rule.index} className="px-6 py-4 flex items-start gap-4">
                    <span className="font-mono text-xs font-semibold text-slate-400 pt-0.5 shrink-0 tabular-nums">
                      {rule.index}.
                    </span>
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-slate-900">{rule.title}</div>
                      <p className="text-sm text-slate-600 leading-relaxed">{rule.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {stage === 'escalation' && (
            <section className="bg-white border border-slate-200 rounded-lg">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Priority Mapping &amp; 3× Majority Vote
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Loaded from{' '}
                  <span className="font-mono text-slate-700">
                    backend/prompts/phase5_escalation.txt
                  </span>{' '}
                  · Runs 3 independent judge passes and majority-votes on{' '}
                  <span className="font-mono text-slate-700">escalate</span>.
                </p>
              </div>
              <ol className="divide-y divide-slate-200">
                {ESCALATION_PRIORITY_MAP.map((tier) => (
                  <li key={tier.code} className="px-6 py-4 flex items-start gap-4">
                    <span className="font-mono text-xs font-semibold text-red-700 pt-0.5 w-8 shrink-0">
                      {tier.code}
                    </span>
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-slate-900">{tier.scope}</div>
                      <p className="text-sm text-slate-600 leading-relaxed">{tier.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {stage === 'eval-engine' && (
            <section className="bg-white border border-slate-200 rounded-lg">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Prompt Evaluation Engine — 4-Task Single Run
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Loaded from{' '}
                  <span className="font-mono text-slate-700">
                    backend/prompts/prompt_evaluation_engine.txt
                  </span>{' '}
                  · Strict single-JSON output with zero markdown fences.
                </p>
              </div>
              <ol className="divide-y divide-slate-200">
                {EVAL_ENGINE_TASKS.map((task) => (
                  <li key={task.index} className="px-6 py-4 flex items-start gap-4">
                    <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 w-6 shrink-0">
                      {task.index}.
                    </span>
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-slate-900">{task.title}</div>
                      <p className="text-sm text-slate-600 leading-relaxed">{task.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        {/* Right column: Output contract + system instruction */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                {stage === 'response' ? 'Output Format Contract' : 'Strict Output Schema'}
              </h2>
              <button
                type="button"
                onClick={() => void handleCopy('schema', activeSchema)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedTarget === 'schema' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    <span>Copy Spec</span>
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-6 p-5 whitespace-pre-wrap">
              <code>{activeSchema}</code>
            </pre>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Active System Prompt</h2>
              <button
                type="button"
                onClick={() => void handleCopy('prompt', activePrompt)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedTarget === 'prompt' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    <span>Copy Prompt</span>
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto bg-slate-50 text-slate-800 font-mono text-xs leading-5 p-5 whitespace-pre-wrap">
              <code>{activePrompt}</code>
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
