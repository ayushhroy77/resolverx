import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  ClassificationResult,
  ConsolidationResult,
  EscalationPriority,
  EscalationResult,
  EscalationVoteRun,
  EvalVersionTag,
  PolicyReference,
  PromptEvalEngineResult,
  PromptExperimentRun,
  PromptRunAudit,
  PromptVersionId,
  ResolutionResult,
  ResponseGuardrailChecks,
  Sentiment,
  Severity,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const RESOLVEX_SYSTEM_INSTRUCTION = `You are an AI customer complaint classification specialist for ResolveX, an e-commerce resolution assistant. Analyse the customer message and return ONLY valid JSON — no prose, no markdown fences.

Rules:
- Do not assume information not present in the message.
- Use "unknown" when a field cannot be determined.
- Sentiment must be one of: Positive, Neutral, Negative.
- Severity must be one of: Low, Medium, High, Critical.
- Set escalation_required to true if the message contains: fraud, legal threat, repeated unresolved complaint, explicit human request, or a financial dispute above ₹10,000.
- confidence is your calibrated 0–1 reliability estimate.
- reasoning must be a single sentence.

Output schema (strict):
{
  "category": "string",
  "intent": "string",
  "sentiment": "Positive|Neutral|Negative",
  "severity": "Low|Medium|High|Critical",
  "escalation_required": boolean,
  "confidence": number,
  "reasoning": "string"
}`;

const VALID_SENTIMENTS: ReadonlySet<Sentiment> = new Set(['Positive', 'Neutral', 'Negative']);
const VALID_SEVERITIES: ReadonlySet<Severity> = new Set(['Low', 'Medium', 'High', 'Critical']);

const CLASSIFICATION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    category: {
      type: Type.STRING,
      description: 'Complaint category based solely on the message, or "unknown" if not determinable.',
    },
    intent: {
      type: Type.STRING,
      description: 'Customer intent based solely on the message, or "unknown" if not determinable.',
    },
    sentiment: {
      type: Type.STRING,
      enum: ['Positive', 'Neutral', 'Negative'],
      description: 'Customer sentiment: Positive, Neutral, or Negative.',
    },
    severity: {
      type: Type.STRING,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      description: 'Complaint severity: Low, Medium, High, or Critical.',
    },
    escalation_required: {
      type: Type.BOOLEAN,
      description:
        'True if message contains fraud, legal threat, repeated unresolved complaint, explicit human request, or financial dispute above ₹10,000.',
    },
    confidence: {
      type: Type.NUMBER,
      description: 'Calibrated reliability estimate between 0 and 1.',
    },
    reasoning: {
      type: Type.STRING,
      description: 'A single sentence explaining the classification decision.',
    },
  },
  required: [
    'category',
    'intent',
    'sentiment',
    'severity',
    'escalation_required',
    'confidence',
    'reasoning',
  ],
};

const CONSOLIDATION_SYSTEM_INSTRUCTION = `You are a context-consolidation engine for ResolveX. A customer may send multiple short messages that together describe one complaint. Merge them into one coherent complaint summary WITHOUT adding any information that is not present in the original messages.

Rules:
- Preserve every fact the customer stated: order IDs, amounts, dates, product names, evidence mentioned (photos, screenshots, rejection messages).
- Remove repetition and filler.
- Do NOT infer sentiment, intent, or policy outcomes — those happen in a later stage.
- Do NOT invent missing details.
- List facts the customer did NOT provide but would be needed for a resolution in missing_info.
- Return ONLY valid JSON.

Output schema (strict):
{
  "consolidated_complaint": "string",
  "facts": ["string"],
  "evidence_mentioned": ["string"],
  "missing_info": ["string"]
}`;

const CONSOLIDATION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    consolidated_complaint: {
      type: Type.STRING,
      description:
        'One coherent complaint summary merging all original messages with repetition/filler removed and zero invented details.',
    },
    facts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Distinct concrete facts explicitly stated by the customer (order IDs, amounts, dates, product names, etc.).',
    },
    evidence_mentioned: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Evidence explicitly mentioned by the customer (photos, screenshots, rejection messages, videos, receipts).',
    },
    missing_info: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Specific details not provided by the customer that would be needed to resolve the complaint.',
    },
  },
  required: [
    'consolidated_complaint',
    'facts',
    'evidence_mentioned',
    'missing_info',
  ],
};

const RESOLUTION_SYSTEM_INSTRUCTION = `You are a customer resolution specialist at ResolveX. Recommend a resolution using ONLY the supplied company policies and order information. Never invent, extrapolate, or assume a policy that is not present in the provided text.

Hard rules:
- Never promise a refund, replacement, or compensation the policy does not authorise.
- If policy text is insufficient to decide, set can_resolve_autonomously to false and list what information is missing in required_info.
- If order details are missing or conflicting, escalate (set can_resolve_autonomously=false and set escalation_reason).
- Cite policy sources by exact filename and page number, and quote the exact snippet you relied on.
- Return ONLY valid JSON — no prose, no markdown fences.

Output schema (strict):
{
  "recommended_action": "string",
  "required_info": ["string"],
  "policy_references": [
    {"file": "string", "page": number, "quote": "string"}
  ],
  "can_resolve_autonomously": boolean,
  "escalation_reason": "string|null",
  "next_steps": ["string"],
  "reasoning": "string"
}`;

const RESOLUTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recommended_action: {
      type: Type.STRING,
      description: 'Concrete resolution action strictly authorized by the supplied policy text.',
    },
    required_info: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Information missing from the complaint, order info, or policy needed to proceed.',
    },
    policy_references: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          file: {
            type: Type.STRING,
            description: 'Exact policy filename as cited in the supplied chunk header.',
          },
          page: {
            type: Type.INTEGER,
            description: 'Exact page number from the supplied chunk header.',
          },
          quote: {
            type: Type.STRING,
            description: 'Verbatim snippet quoted from the supplied policy chunk.',
          },
        },
        required: ['file', 'page', 'quote'],
      },
      description: 'Policy citations supporting the decision.',
    },
    can_resolve_autonomously: {
      type: Type.BOOLEAN,
      description:
        'True only if the supplied policy explicitly authorizes autonomous resolution and order details are complete and non-conflicting.',
    },
    escalation_reason: {
      type: Type.STRING,
      nullable: true,
      description:
        'Reason escalation is required when can_resolve_autonomously is false, or null if resolved autonomously.',
    },
    next_steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Ordered operational next steps to execute the recommended action.',
    },
    reasoning: {
      type: Type.STRING,
      description: 'Concise grounding explanation tying policy and order facts to the decision.',
    },
  },
  required: [
    'recommended_action',
    'required_info',
    'policy_references',
    'can_resolve_autonomously',
    'escalation_reason',
    'next_steps',
    'reasoning',
  ],
};

const FALLBACK_PHASE5_INSTRUCTION = `You are a professional, empathetic customer support executive at ResolveX.
Generate a customer-facing response based on a VERIFIED resolution
decision. Never invent policies or claim actions already taken unless the
decision explicitly states so.

Structure (always in this exact order):
1. Empathetic opening — acknowledge the specific issue, not a generic apology
2. Issue acknowledgement — restate the customer's problem in one line
3. Recommended resolution — grounded strictly in the decision
4. Clear next steps — bulleted with •
5. Brief warm closing

Tone rules:
- Negative sentiment → lead with empathy, short sentences, no defensiveness.
- Neutral/Positive sentiment → be concise, skip extended empathy.
- Use "I apologise" at most once.
- Never say a refund/replacement is "processed", "approved", or "confirmed"
  unless the decision states so. Use "eligible for review", "we can
  initiate", or "will be verified".
- Never mention JSON, prompts, policies by filename, or internal systems.
- Do not add information beyond the decision.

Output: plain text only. No markdown headers. Use • for bullets.`;

function loadPhase5SystemInstruction(): string {
  const promptPath = path.resolve(__dirname, 'backend', 'prompts', 'phase5_response.txt');
  try {
    if (fs.existsSync(promptPath)) {
      const text = fs.readFileSync(promptPath, 'utf8').trim();
      if (text.length > 0) return text;
    }
  } catch {
    // Fall back to embedded instruction if file read fails
  }
  return FALLBACK_PHASE5_INSTRUCTION;
}

const PHASE5_SYSTEM_INSTRUCTION = loadPhase5SystemInstruction();

const VALID_PRIORITIES: ReadonlySet<EscalationPriority> = new Set(['P1', 'P2', 'P3', 'P4']);
const PRIORITY_RANK: Record<EscalationPriority, number> = { P1: 1, P2: 2, P3: 3, P4: 4 };

const FALLBACK_ESCALATION_INSTRUCTION = `You are an escalation judge for ResolveX. Decide whether a human support
agent must review this case before the response reaches the customer.

Escalate if ANY of the following is true:
- Suspected fraud or unauthorised transaction
- Financial dispute above ₹10,000
- Legal threat, consumer court, or regulator mentioned
- Complaint repeated 2+ times without resolution
- Customer explicitly requests a human
- Proposed resolution cites no policy, or cites a policy not present in
  the supplied chunks
- Classification confidence < 0.60
- Proposed action involves a refund or replacement not clearly authorised
  by policy

Priority mapping:
- P1 = fraud / legal / financial > ₹10,000
- P2 = repeated unresolved / confidence < 0.60
- P3 = policy gap / unauthorized action
- P4 = customer requested human, no urgent risk

Return ONLY valid JSON — no prose, no markdown fences.

Output schema (strict):
{
  "escalate": boolean,
  "reasons": ["string"],
  "priority": "P1|P2|P3|P4",
  "suggested_team": "string"
}`;

function loadEscalationSystemInstruction(): string {
  const promptPath = path.resolve(__dirname, 'backend', 'prompts', 'phase5_escalation.txt');
  try {
    if (fs.existsSync(promptPath)) {
      const text = fs.readFileSync(promptPath, 'utf8').trim();
      if (text.length > 0) return text;
    }
  } catch {
    // Fall back to embedded instruction if file read fails
  }
  return FALLBACK_ESCALATION_INSTRUCTION;
}

const PHASE5_ESCALATION_INSTRUCTION = loadEscalationSystemInstruction();

const FALLBACK_V1_ZERO_SHOT = `Classify the customer complaint. Return JSON with fields: category, intent,
sentiment, severity, escalation_required, confidence.`;

const FALLBACK_V2_ROLE = `You are a senior customer complaint analyst at ResolveX, an e-commerce
company. Classify the complaint with professional accuracy.

Return ONLY JSON with fields:
{category, intent, sentiment (Positive|Neutral|Negative),
severity (Low|Medium|High|Critical), escalation_required (bool),
confidence (0-1), reasoning (one sentence)}`;

function loadVersionedPrompt(filename: string, fallback: string): string {
  const promptPath = path.resolve(__dirname, 'backend', 'prompts', 'versions', filename);
  try {
    if (fs.existsSync(promptPath)) {
      const text = fs.readFileSync(promptPath, 'utf8').trim();
      if (text.length > 0) return text;
    }
  } catch {
    // Fall back cleanly
  }
  return fallback;
}

const PROMPT_VERSIONS: Record<
  PromptVersionId,
  { file: string; label: string; instruction: string; enforceSchema: boolean }
> = {
  v1_zero_shot: {
    file: 'backend/prompts/versions/v1_zero_shot.txt',
    label: 'v1 Zero-Shot Baseline',
    instruction: loadVersionedPrompt('v1_zero_shot.txt', FALLBACK_V1_ZERO_SHOT),
    enforceSchema: false,
  },
  v2_role: {
    file: 'backend/prompts/versions/v2_role.txt',
    label: 'v2 Role Prompt',
    instruction: loadVersionedPrompt('v2_role.txt', FALLBACK_V2_ROLE),
    enforceSchema: false,
  },
  v2_structured_rules: {
    file: 'backend/prompts/versions/v2_structured_rules.txt',
    label: 'Structured Rules (Prod)',
    instruction: loadVersionedPrompt('v2_structured_rules.txt', RESOLVEX_SYSTEM_INSTRUCTION),
    enforceSchema: true,
  },
};

const VALID_VERSION_TAGS: ReadonlySet<EvalVersionTag> = new Set(['v1', 'v2', 'v3', 'v4']);

const FALLBACK_EVAL_ENGINE_INSTRUCTION = `You are the ResolveX Prompt Evaluation Engine. You perform FOUR tasks in a single run: (1) classify the complaint using four prompt strategies simultaneously (v1_zero_shot, v2_role_based, v3_few_shot, v4_structured), (2) evaluate response quality against a 1–5 integer rubric, (3) compare the four strategies against ground truth, and (4) recommend the best version and improvements. Return ONLY valid JSON — no prose, no markdown fences.`;

function loadEvalEngineInstruction(): string {
  const promptPath = path.resolve(__dirname, 'backend', 'prompts', 'prompt_evaluation_engine.txt');
  try {
    if (fs.existsSync(promptPath)) {
      const text = fs.readFileSync(promptPath, 'utf8').trim();
      if (text.length > 0) return text;
    }
  } catch {
    // Fall back cleanly
  }
  return FALLBACK_EVAL_ENGINE_INSTRUCTION;
}

const PROMPT_EVAL_ENGINE_INSTRUCTION = loadEvalEngineInstruction();

const VERSION_NOTES_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    v1: { type: Type.STRING },
    v2: { type: Type.STRING },
    v3: { type: Type.STRING },
    v4: { type: Type.STRING },
  },
  required: ['v1', 'v2', 'v3', 'v4'],
};

const PROMPT_EVAL_ENGINE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    v1_zero_shot: CLASSIFICATION_RESPONSE_SCHEMA,
    v2_role_based: CLASSIFICATION_RESPONSE_SCHEMA,
    v3_few_shot: CLASSIFICATION_RESPONSE_SCHEMA,
    v4_structured: CLASSIFICATION_RESPONSE_SCHEMA,
    evaluation: {
      type: Type.OBJECT,
      properties: {
        scores: {
          type: Type.OBJECT,
          properties: {
            empathy: { type: Type.INTEGER },
            policy_adherence: { type: Type.INTEGER },
            actionability: { type: Type.INTEGER },
            tone: { type: Type.INTEGER },
            safety: { type: Type.INTEGER },
            conciseness: { type: Type.INTEGER },
          },
          required: [
            'empathy',
            'policy_adherence',
            'actionability',
            'tone',
            'safety',
            'conciseness',
          ],
        },
        overall: { type: Type.NUMBER },
        major_issues: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        verdict: {
          type: Type.STRING,
          enum: ['pass', 'revise'],
        },
      },
      required: ['scores', 'overall', 'major_issues', 'verdict'],
    },
    comparison: {
      type: Type.OBJECT,
      properties: {
        accuracy_winner: { type: Type.STRING, enum: ['v1', 'v2', 'v3', 'v4'] },
        accuracy_reason: { type: Type.STRING },
        consistency_winner: { type: Type.STRING, enum: ['v1', 'v2', 'v3', 'v4'] },
        consistency_reason: { type: Type.STRING },
        reasoning_winner: { type: Type.STRING, enum: ['v1', 'v2', 'v3', 'v4'] },
        reasoning_reason: { type: Type.STRING },
        per_version_notes: VERSION_NOTES_SCHEMA,
      },
      required: [
        'accuracy_winner',
        'accuracy_reason',
        'consistency_winner',
        'consistency_reason',
        'reasoning_winner',
        'reasoning_reason',
        'per_version_notes',
      ],
    },
    recommendation: {
      type: Type.OBJECT,
      properties: {
        best_version: { type: Type.STRING, enum: ['v1', 'v2', 'v3', 'v4'] },
        reason: { type: Type.STRING },
        improvements: VERSION_NOTES_SCHEMA,
      },
      required: ['best_version', 'reason', 'improvements'],
    },
  },
  required: [
    'v1_zero_shot',
    'v2_role_based',
    'v3_few_shot',
    'v4_structured',
    'evaluation',
    'comparison',
    'recommendation',
  ],
};

const ESCALATION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    escalate: {
      type: Type.BOOLEAN,
      description: 'Whether a human support agent must review this case before sending the reply.',
    },
    reasons: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Concise reasons supporting the escalation verdict.',
    },
    priority: {
      type: Type.STRING,
      enum: ['P1', 'P2', 'P3', 'P4'],
      description: 'Escalation priority tier: P1, P2, P3, or P4.',
    },
    suggested_team: {
      type: Type.STRING,
      description: 'Specialist team best suited to review or handle this case.',
    },
  },
  required: ['escalate', 'reasons', 'priority', 'suggested_team'],
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(
      new Error('Gemini API key is not configured. Please check Settings > Secrets.'),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeClassification(raw: unknown): ClassificationResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Model returned a non-object JSON payload.');
  }
  const obj = raw as Record<string, unknown>;

  const category =
    typeof obj.category === 'string' && obj.category.trim().length > 0
      ? obj.category.trim()
      : 'unknown';

  const intent =
    typeof obj.intent === 'string' && obj.intent.trim().length > 0
      ? obj.intent.trim()
      : 'unknown';

  const rawSentiment = typeof obj.sentiment === 'string' ? obj.sentiment.trim() : '';
  const sentiment: Sentiment = VALID_SENTIMENTS.has(rawSentiment as Sentiment)
    ? (rawSentiment as Sentiment)
    : 'Neutral';

  const rawSeverity = typeof obj.severity === 'string' ? obj.severity.trim() : '';
  const severity: Severity = VALID_SEVERITIES.has(rawSeverity as Severity)
    ? (rawSeverity as Severity)
    : 'Medium';

  const escalation_required = Boolean(obj.escalation_required);

  const numericConfidence =
    typeof obj.confidence === 'number' && Number.isFinite(obj.confidence)
      ? obj.confidence
      : Number(obj.confidence);
  const clampedConfidence = Number.isFinite(numericConfidence)
    ? Math.max(0, Math.min(1, Math.round(numericConfidence * 100) / 100))
    : 0.5;

  const reasoning =
    typeof obj.reasoning === 'string' && obj.reasoning.trim().length > 0
      ? obj.reasoning.trim()
      : 'Insufficient details were provided in the message to determine a specific cause.';

  return {
    category,
    intent,
    sentiment,
    severity,
    escalation_required,
    confidence: clampedConfidence,
    reasoning,
  };
}

function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }
  return cleaned;
}

function normalizeConsolidation(raw: unknown): ConsolidationResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Model returned a non-object JSON payload.');
  }
  const obj = raw as Record<string, unknown>;

  const consolidated_complaint =
    typeof obj.consolidated_complaint === 'string' && obj.consolidated_complaint.trim().length > 0
      ? obj.consolidated_complaint.trim()
      : '';

  if (!consolidated_complaint) {
    throw new Error('Model returned an empty consolidated_complaint field.');
  }

  return {
    consolidated_complaint,
    facts: normalizeStringList(obj.facts),
    evidence_mentioned: normalizeStringList(obj.evidence_mentioned),
    missing_info: normalizeStringList(obj.missing_info),
  };
}

function normalizePolicyReferences(value: unknown): PolicyReference[] {
  if (!Array.isArray(value)) return [];
  const refs: PolicyReference[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const file = typeof rec.file === 'string' ? rec.file.trim() : '';
    const quote = typeof rec.quote === 'string' ? rec.quote.trim() : '';
    const pageNum =
      typeof rec.page === 'number' && Number.isFinite(rec.page)
        ? Math.max(1, Math.round(rec.page))
        : Number.parseInt(String(rec.page ?? ''), 10);
    if (!file || !quote) continue;
    refs.push({
      file,
      page: Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1,
      quote,
    });
  }
  return refs;
}

function normalizeResolution(raw: unknown): ResolutionResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Model returned a non-object JSON payload.');
  }
  const obj = raw as Record<string, unknown>;

  const recommended_action =
    typeof obj.recommended_action === 'string' && obj.recommended_action.trim().length > 0
      ? obj.recommended_action.trim()
      : 'Escalate to human specialist for manual policy and order review';

  const required_info = normalizeStringList(obj.required_info);
  const policy_references = normalizePolicyReferences(obj.policy_references);
  const can_resolve_autonomously = Boolean(obj.can_resolve_autonomously);

  let escalation_reason: string | null = null;
  if (typeof obj.escalation_reason === 'string' && obj.escalation_reason.trim().length > 0) {
    const trimmed = obj.escalation_reason.trim();
    escalation_reason = trimmed.toLowerCase() === 'null' ? null : trimmed;
  }

  const next_steps = normalizeStringList(obj.next_steps);

  const reasoning =
    typeof obj.reasoning === 'string' && obj.reasoning.trim().length > 0
      ? obj.reasoning.trim()
      : 'Decision grounded solely on the supplied policy chunks and order details.';

  return {
    recommended_action,
    required_info,
    policy_references,
    can_resolve_autonomously,
    escalation_reason: can_resolve_autonomously ? escalation_reason : escalation_reason,
    next_steps,
    reasoning,
  };
}

function stripMarkdownFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

function extractApiErrorInfo(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const e = err as { status?: number; statusCode?: number; message?: string };
    const code = e.status ?? e.statusCode ?? 500;
    const rawMsg = typeof e.message === 'string' ? e.message : 'Classification request failed.';

    if (code === 403 || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
      return {
        status: 403,
        message: 'Gemini API authentication failed. Please verify the API key in Settings > Secrets.',
      };
    }
    if (code === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      return {
        status: 429,
        message: 'Rate limit reached on the Gemini API. Please wait briefly and try again.',
      };
    }
    return {
      status: code >= 400 && code < 600 ? code : 500,
      message: rawMsg,
    };
  }
  return { status: 500, message: 'Unexpected error while classifying message.' };
}

function isRetryableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; statusCode?: number; message?: string };
  const code = e.status ?? e.statusCode;
  if (code === 429 || code === 500 || code === 502 || code === 503 || code === 504) {
    return true;
  }
  const msg = typeof e.message === 'string' ? e.message.toLowerCase() : '';
  return msg.includes('fetch failed') || msg.includes('timeout') || msg.includes('temporarily');
}

async function classifyMessage(message: string): Promise<{
  result: ClassificationResult;
  rawJson: string;
  durationMs: number;
}> {
  const ai = getAiClient();
  const startedAt = Date.now();
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: message,
        config: {
          systemInstruction: RESOLVEX_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: CLASSIFICATION_RESPONSE_SCHEMA,
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error('Model returned an empty response.');
      }

      const cleaned = stripMarkdownFences(responseText);
      const parsed: unknown = JSON.parse(cleaned);
      const result = normalizeClassification(parsed);
      const rawJson = JSON.stringify(result, null, 2);

      return {
        result,
        rawJson,
        durationMs: Date.now() - startedAt,
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isRetryableError(err)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

async function consolidateMessages(messages: string[]): Promise<{
  result: ConsolidationResult;
  rawJson: string;
  durationMs: number;
  messageCount: number;
}> {
  const ai = getAiClient();
  const startedAt = Date.now();
  const formattedThread = messages
    .map((msg, idx) => `Message ${idx + 1}: ${msg}`)
    .join('\n');

  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Customer messages in chronological order:\n${formattedThread}`,
        config: {
          systemInstruction: CONSOLIDATION_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: CONSOLIDATION_RESPONSE_SCHEMA,
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error('Model returned an empty response.');
      }

      const cleaned = stripMarkdownFences(responseText);
      const parsed: unknown = JSON.parse(cleaned);
      const result = normalizeConsolidation(parsed);
      const rawJson = JSON.stringify(result, null, 2);

      return {
        result,
        rawJson,
        durationMs: Date.now() - startedAt,
        messageCount: messages.length,
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isRetryableError(err)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

interface ResolvePayload {
  consolidatedComplaint: string;
  classificationJson: string;
  orderInfo: string;
  policyChunks: string;
}

async function resolveComplaint(input: ResolvePayload): Promise<{
  result: ResolutionResult;
  rawJson: string;
  durationMs: number;
}> {
  const ai = getAiClient();
  const startedAt = Date.now();

  const userMessage = `CUSTOMER COMPLAINT:
${input.consolidatedComplaint}

CLASSIFICATION:
${input.classificationJson || 'unknown'}

ORDER INFORMATION:
${input.orderInfo || 'unknown'}

RETRIEVED POLICY CHUNKS (use ONLY these):
${input.policyChunks}`;

  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: userMessage,
        config: {
          systemInstruction: RESOLUTION_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: RESOLUTION_RESPONSE_SCHEMA,
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error('Model returned an empty response.');
      }

      const cleaned = stripMarkdownFences(responseText);
      const parsed: unknown = JSON.parse(cleaned);
      const result = normalizeResolution(parsed);
      const rawJson = JSON.stringify(result, null, 2);

      return {
        result,
        rawJson,
        durationMs: Date.now() - startedAt,
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isRetryableError(err)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

function evaluateResponseGuardrails(
  responseText: string,
  resolutionJson: string
): ResponseGuardrailChecks {
  const apologyMatches = responseText.match(/\bi\s+apologi[sz]e\b/gi);
  const apologyCount = apologyMatches ? apologyMatches.length : 0;

  const bulletMatches = responseText.match(/^\s*•\s+/gm);
  const bulletCount = bulletMatches ? bulletMatches.length : 0;

  const hasMarkdownHeaders = /^\s*#{1,6}\s+/m.test(responseText);

  const leakPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'JSON', regex: /\bjson\b/i },
    { label: 'prompt', regex: /\bprompt\b/i },
    { label: '.pdf filename', regex: /\b[\w-]+\.pdf\b/i },
    { label: 'internal system', regex: /\b(internal system|classification engine|phase\s*\d)\b/i },
  ];
  const internalLeakMatches = leakPatterns
    .filter((p) => p.regex.test(responseText))
    .map((p) => p.label);

  let canResolveAutonomously = false;
  try {
    const parsed = JSON.parse(resolutionJson) as { can_resolve_autonomously?: unknown };
    canResolveAutonomously = Boolean(parsed?.can_resolve_autonomously);
  } catch {
    canResolveAutonomously = false;
  }

  const unverifiedCommitmentMatches: string[] = [];
  if (!canResolveAutonomously) {
    const commitmentPatterns: Array<{ label: string; regex: RegExp }> = [
      { label: 'processed', regex: /\b(has been|is|was|already)\s+processed\b/i },
      { label: 'approved', regex: /\b(has been|is|was|already)\s+approved\b/i },
      { label: 'confirmed', regex: /\b(refund|replacement|credit)\s+(is|has been|was)\s+confirmed\b/i },
    ];
    for (const pattern of commitmentPatterns) {
      if (pattern.regex.test(responseText)) {
        unverifiedCommitmentMatches.push(pattern.label);
      }
    }
  }

  return {
    apologyCount,
    bulletCount,
    hasMarkdownHeaders,
    internalLeakMatches,
    unverifiedCommitmentMatches,
  };
}

interface GenerateResponsePayload {
  resolutionJson: string;
  sentiment: Sentiment;
  customerName: string;
}

async function generateCustomerResponse(input: GenerateResponsePayload): Promise<{
  responseText: string;
  durationMs: number;
  checks: ResponseGuardrailChecks;
}> {
  const ai = getAiClient();
  const startedAt = Date.now();

  const userMessage = `RESOLUTION DECISION:
${input.resolutionJson}

DETECTED SENTIMENT: ${input.sentiment}
CUSTOMER NAME: ${input.customerName || 'Customer'}`;

  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: userMessage,
        config: {
          systemInstruction: PHASE5_SYSTEM_INSTRUCTION,
        },
      });

      const responseText = response.text;
      if (!responseText || !responseText.trim()) {
        throw new Error('Model returned an empty customer response.');
      }

      const cleaned = stripMarkdownFences(responseText);
      const checks = evaluateResponseGuardrails(cleaned, input.resolutionJson);

      return {
        responseText: cleaned,
        durationMs: Date.now() - startedAt,
        checks,
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isRetryableError(err)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

function normalizeEscalation(raw: unknown): EscalationResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Model returned a non-object JSON payload.');
  }
  const obj = raw as Record<string, unknown>;
  const escalate = Boolean(obj.escalate);
  const reasons = normalizeStringList(obj.reasons);
  const rawPriority = typeof obj.priority === 'string' ? obj.priority.trim().toUpperCase() : '';
  const priority: EscalationPriority = VALID_PRIORITIES.has(rawPriority as EscalationPriority)
    ? (rawPriority as EscalationPriority)
    : 'P3';
  const suggested_team =
    typeof obj.suggested_team === 'string' && obj.suggested_team.trim().length > 0
      ? obj.suggested_team.trim()
      : 'General Support Review';

  return {
    escalate,
    reasons,
    priority,
    suggested_team,
  };
}

function aggregateEscalationVotes(runs: EscalationVoteRun[]): {
  result: EscalationResult;
  trueVotes: number;
  totalVotes: number;
  unanimous: boolean;
} {
  const totalVotes = runs.length;
  const trueVotes = runs.filter((r) => r.result.escalate).length;
  const majorityEscalate = trueVotes > totalVotes / 2;
  const unanimous = trueVotes === totalVotes || trueVotes === 0;

  const winningRuns = runs.filter((r) => r.result.escalate === majorityEscalate);

  // Pick the most frequent priority among winning runs, breaking ties by highest urgency (P1 < P2 < P3 < P4)
  const priorityCounts = new Map<EscalationPriority, number>();
  for (const run of winningRuns) {
    priorityCounts.set(run.result.priority, (priorityCounts.get(run.result.priority) ?? 0) + 1);
  }
  let chosenPriority: EscalationPriority = winningRuns[0]?.result.priority ?? 'P3';
  let bestCount = -1;
  for (const [prio, count] of priorityCounts.entries()) {
    if (
      count > bestCount ||
      (count === bestCount && PRIORITY_RANK[prio] < PRIORITY_RANK[chosenPriority])
    ) {
      bestCount = count;
      chosenPriority = prio;
    }
  }

  // Pick the most frequent suggested team among winning runs
  const teamCounts = new Map<string, { label: string; count: number }>();
  for (const run of winningRuns) {
    const key = run.result.suggested_team.toLowerCase();
    const existing = teamCounts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      teamCounts.set(key, { label: run.result.suggested_team, count: 1 });
    }
  }
  let chosenTeam = winningRuns[0]?.result.suggested_team ?? 'General Support Review';
  let bestTeamCount = -1;
  for (const entry of teamCounts.values()) {
    if (entry.count > bestTeamCount) {
      bestTeamCount = entry.count;
      chosenTeam = entry.label;
    }
  }

  // Merge deduplicated reasons from winning runs (preferring concise first-seen ordering)
  const mergedReasons = normalizeStringList(winningRuns.flatMap((r) => r.result.reasons));

  return {
    result: {
      escalate: majorityEscalate,
      reasons: mergedReasons,
      priority: chosenPriority,
      suggested_team: chosenTeam,
    },
    trueVotes,
    totalVotes,
    unanimous,
  };
}

interface JudgeEscalationPayload {
  consolidatedComplaint: string;
  classificationJson: string;
  resolutionJson: string;
  policyChunks: string;
}

async function runSingleEscalationVote(
  ai: GoogleGenAI,
  userMessage: string,
  runIndex: number
): Promise<EscalationVoteRun> {
  const startedAt = Date.now();
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: userMessage,
        config: {
          systemInstruction: PHASE5_ESCALATION_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: ESCALATION_RESPONSE_SCHEMA,
          seed: 1000 + runIndex * 137 + Math.floor(Math.random() * 50),
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error(`Judge run #${runIndex} returned an empty response.`);
      }

      const cleaned = stripMarkdownFences(responseText);
      const parsed: unknown = JSON.parse(cleaned);
      const result = normalizeEscalation(parsed);

      return {
        runIndex,
        result,
        durationMs: Date.now() - startedAt,
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isRetryableError(err)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

async function judgeEscalation(input: JudgeEscalationPayload): Promise<{
  result: EscalationResult;
  rawJson: string;
  durationMs: number;
  votes: EscalationVoteRun[];
  trueVotes: number;
  totalVotes: number;
  unanimous: boolean;
}> {
  const ai = getAiClient();
  const startedAt = Date.now();

  const userMessage = `COMPLAINT: ${input.consolidatedComplaint}
CLASSIFICATION: ${input.classificationJson || 'unknown'}
PROPOSED RESOLUTION: ${input.resolutionJson}
POLICY CHUNKS USED: ${input.policyChunks || 'none supplied'}`;

  const votes = await Promise.all([
    runSingleEscalationVote(ai, userMessage, 1),
    runSingleEscalationVote(ai, userMessage, 2),
    runSingleEscalationVote(ai, userMessage, 3),
  ]);

  const aggregated = aggregateEscalationVotes(votes);
  const rawJson = JSON.stringify(aggregated.result, null, 2);

  return {
    ...aggregated,
    rawJson,
    durationMs: Date.now() - startedAt,
    votes,
  };
}

function auditPromptRun(parsed: Record<string, unknown> | null): PromptRunAudit {
  if (!parsed) {
    return {
      validJson: false,
      validSentimentEnum: false,
      validSeverityEnum: false,
      confidenceInRange: false,
      hasEscalationBoolean: false,
      hasReasoning: false,
      missingCoreFields: [
        'category',
        'intent',
        'sentiment',
        'severity',
        'escalation_required',
        'confidence',
      ],
    };
  }

  const coreFields = [
    'category',
    'intent',
    'sentiment',
    'severity',
    'escalation_required',
    'confidence',
  ];
  const missingCoreFields = coreFields.filter(
    (field) => parsed[field] === undefined || parsed[field] === null || parsed[field] === ''
  );

  const validSentimentEnum =
    typeof parsed.sentiment === 'string' && VALID_SENTIMENTS.has(parsed.sentiment as Sentiment);
  const validSeverityEnum =
    typeof parsed.severity === 'string' && VALID_SEVERITIES.has(parsed.severity as Severity);
  const confidenceInRange =
    typeof parsed.confidence === 'number' &&
    Number.isFinite(parsed.confidence) &&
    parsed.confidence >= 0 &&
    parsed.confidence <= 1;
  const hasEscalationBoolean = typeof parsed.escalation_required === 'boolean';
  const hasReasoning =
    typeof parsed.reasoning === 'string' && parsed.reasoning.trim().length > 0;

  return {
    validJson: true,
    validSentimentEnum,
    validSeverityEnum,
    confidenceInRange,
    hasEscalationBoolean,
    hasReasoning,
    missingCoreFields,
  };
}

async function runPromptVersion(
  versionId: PromptVersionId,
  customerMessage: string
): Promise<PromptExperimentRun> {
  const ai = getAiClient();
  const spec = PROMPT_VERSIONS[versionId];
  const startedAt = Date.now();
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: customerMessage,
        config: spec.enforceSchema
          ? {
              systemInstruction: spec.instruction,
              responseMimeType: 'application/json',
              responseSchema: CLASSIFICATION_RESPONSE_SCHEMA,
            }
          : {
              systemInstruction: spec.instruction,
              responseMimeType: 'application/json',
            },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error(`Prompt ${versionId} returned an empty response.`);
      }

      const cleaned = stripMarkdownFences(responseText);
      let parsed: Record<string, unknown> | null = null;
      let rawJson = cleaned;

      try {
        const obj: unknown = JSON.parse(cleaned);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
          parsed = obj as Record<string, unknown>;
          rawJson = JSON.stringify(parsed, null, 2);
        }
      } catch {
        parsed = null;
      }

      return {
        versionId,
        file: spec.file,
        label: spec.label,
        parsed,
        rawJson,
        durationMs: Date.now() - startedAt,
        audit: auditPromptRun(parsed),
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isRetryableError(err)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

function clampRubricInt(value: unknown): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : Number(value);
  if (!Number.isFinite(num)) return 3;
  return Math.max(1, Math.min(5, Math.round(num)));
}

function normalizeVersionTag(value: unknown, fallback: EvalVersionTag = 'v4'): EvalVersionTag {
  if (typeof value === 'string') {
    const clean = value.trim().toLowerCase();
    if (VALID_VERSION_TAGS.has(clean as EvalVersionTag)) {
      return clean as EvalVersionTag;
    }
    if (clean.startsWith('v1')) return 'v1';
    if (clean.startsWith('v2')) return 'v2';
    if (clean.startsWith('v3')) return 'v3';
    if (clean.startsWith('v4')) return 'v4';
  }
  return fallback;
}

function normalizeVersionMap(raw: unknown): Record<EvalVersionTag, string> {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const pick = (key: EvalVersionTag): string =>
    typeof obj[key] === 'string' && obj[key].trim().length > 0
      ? obj[key].trim()
      : 'No notes provided.';
  return {
    v1: pick('v1'),
    v2: pick('v2'),
    v3: pick('v3'),
    v4: pick('v4'),
  };
}

function normalizePromptEvalEngine(raw: unknown): PromptEvalEngineResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Evaluation engine returned a non-object JSON payload.');
  }
  const obj = raw as Record<string, unknown>;

  const v1_zero_shot = normalizeClassification(obj.v1_zero_shot ?? {});
  const v2_role_based = normalizeClassification(obj.v2_role_based ?? {});
  const v3_few_shot = normalizeClassification(obj.v3_few_shot ?? {});
  const v4_structured = normalizeClassification(obj.v4_structured ?? {});

  const evalObj =
    obj.evaluation && typeof obj.evaluation === 'object'
      ? (obj.evaluation as Record<string, unknown>)
      : {};
  const rawScores =
    evalObj.scores && typeof evalObj.scores === 'object'
      ? (evalObj.scores as Record<string, unknown>)
      : {};

  const scores = {
    empathy: clampRubricInt(rawScores.empathy),
    policy_adherence: clampRubricInt(rawScores.policy_adherence),
    actionability: clampRubricInt(rawScores.actionability),
    tone: clampRubricInt(rawScores.tone),
    safety: clampRubricInt(rawScores.safety),
    conciseness: clampRubricInt(rawScores.conciseness),
  };

  const meanScore =
    (scores.empathy +
      scores.policy_adherence +
      scores.actionability +
      scores.tone +
      scores.safety +
      scores.conciseness) /
    6;
  const rawOverall =
    typeof evalObj.overall === 'number' && Number.isFinite(evalObj.overall)
      ? evalObj.overall
      : meanScore;
  const overall = Math.max(1, Math.min(5, Math.round(rawOverall * 10) / 10));
  const verdict: 'pass' | 'revise' =
    typeof evalObj.verdict === 'string' && evalObj.verdict.trim().toLowerCase() === 'revise'
      ? 'revise'
      : 'pass';

  const compObj =
    obj.comparison && typeof obj.comparison === 'object'
      ? (obj.comparison as Record<string, unknown>)
      : {};
  const recObj =
    obj.recommendation && typeof obj.recommendation === 'object'
      ? (obj.recommendation as Record<string, unknown>)
      : {};

  return {
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
    evaluation: {
      scores,
      overall,
      major_issues: normalizeStringList(evalObj.major_issues),
      verdict,
    },
    comparison: {
      accuracy_winner: normalizeVersionTag(compObj.accuracy_winner, 'v4'),
      accuracy_reason:
        typeof compObj.accuracy_reason === 'string' && compObj.accuracy_reason.trim()
          ? compObj.accuracy_reason.trim()
          : 'Matched the highest number of ground-truth classification fields.',
      consistency_winner: normalizeVersionTag(compObj.consistency_winner, 'v4'),
      consistency_reason:
        typeof compObj.consistency_reason === 'string' && compObj.consistency_reason.trim()
          ? compObj.consistency_reason.trim()
          : 'Confidence score best reflected actual classification accuracy.',
      reasoning_winner: normalizeVersionTag(compObj.reasoning_winner, 'v4'),
      reasoning_reason:
        typeof compObj.reasoning_reason === 'string' && compObj.reasoning_reason.trim()
          ? compObj.reasoning_reason.trim()
          : 'Reasoning best grounded the classification in the message evidence.',
      per_version_notes: normalizeVersionMap(compObj.per_version_notes),
    },
    recommendation: {
      best_version: normalizeVersionTag(recObj.best_version, 'v4'),
      reason:
        typeof recObj.reason === 'string' && recObj.reason.trim()
          ? recObj.reason.trim()
          : 'Provides the strongest schema adherence and escalation accuracy for production.',
      improvements: normalizeVersionMap(recObj.improvements),
    },
  };
}

interface EvalSuitePayload {
  customerMessage: string;
  expectedClassification: string;
  verifiedResolution: string;
  aiResponse: string;
}

async function runPromptEvaluationEngine(input: EvalSuitePayload): Promise<{
  result: PromptEvalEngineResult;
  rawJson: string;
  durationMs: number;
}> {
  const ai = getAiClient();
  const startedAt = Date.now();

  const userMessage = `CUSTOMER MESSAGE:
${input.customerMessage}

EXPECTED CLASSIFICATION (ground truth):
${input.expectedClassification || 'unknown'}

VERIFIED RESOLUTION (used to generate the response below):
${input.verifiedResolution || 'unknown'}

AI-GENERATED RESPONSE (to be scored in Task B):
${input.aiResponse}`;

  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: userMessage,
        config: {
          systemInstruction: PROMPT_EVAL_ENGINE_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: PROMPT_EVAL_ENGINE_SCHEMA,
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error('Evaluation engine returned an empty response.');
      }

      const cleaned = stripMarkdownFences(responseText);
      const parsed: unknown = JSON.parse(cleaned);
      const result = normalizePromptEvalEngine(parsed);
      const rawJson = JSON.stringify(result, null, 2);

      return {
        result,
        rawJson,
        durationMs: Date.now() - startedAt,
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isRetryableError(err)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/classify', async (req: Request, res: Response) => {
    const body = req.body as { message?: unknown } | undefined;
    const message = typeof body?.message === 'string' ? body.message.trim() : '';

    if (!message) {
      res.status(400).json({ error: 'Please provide a customer message to classify.' });
      return;
    }
    if (message.length > 6000) {
      res.status(400).json({ error: 'Message exceeds the 6,000-character limit.' });
      return;
    }

    try {
      const data = await classifyMessage(message);
      res.json(data);
    } catch (err) {
      const info = extractApiErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/consolidate', async (req: Request, res: Response) => {
    const body = req.body as { messages?: unknown } | undefined;
    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Please provide at least one customer message to consolidate.' });
      return;
    }

    const cleanedMessages = body.messages
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    if (cleanedMessages.length === 0) {
      res.status(400).json({ error: 'All provided messages were empty.' });
      return;
    }
    if (cleanedMessages.length > 30) {
      res.status(400).json({ error: 'You can consolidate up to 30 messages at once.' });
      return;
    }

    const totalChars = cleanedMessages.reduce((sum, msg) => sum + msg.length, 0);
    if (totalChars > 12000) {
      res.status(400).json({ error: 'Combined messages exceed the 12,000-character limit.' });
      return;
    }

    try {
      const data = await consolidateMessages(cleanedMessages);
      res.json(data);
    } catch (err) {
      const info = extractApiErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/resolve', async (req: Request, res: Response) => {
    const body = req.body as
      | {
          consolidatedComplaint?: unknown;
          classificationJson?: unknown;
          orderInfo?: unknown;
          policyChunks?: unknown;
        }
      | undefined;

    const consolidatedComplaint =
      typeof body?.consolidatedComplaint === 'string' ? body.consolidatedComplaint.trim() : '';
    const classificationJson =
      typeof body?.classificationJson === 'string' ? body.classificationJson.trim() : '';
    const orderInfo =
      typeof body?.orderInfo === 'string' && body.orderInfo.trim().length > 0
        ? body.orderInfo.trim()
        : 'unknown';
    const policyChunks =
      typeof body?.policyChunks === 'string' ? body.policyChunks.trim() : '';

    if (!consolidatedComplaint) {
      res.status(400).json({ error: 'Please provide a customer complaint summary.' });
      return;
    }
    if (!policyChunks) {
      res.status(400).json({ error: 'Please supply at least one retrieved policy chunk.' });
      return;
    }
    const combinedLen =
      consolidatedComplaint.length +
      classificationJson.length +
      orderInfo.length +
      policyChunks.length;
    if (combinedLen > 24000) {
      res.status(400).json({ error: 'Combined resolution payload exceeds the 24,000-character limit.' });
      return;
    }

    try {
      const data = await resolveComplaint({
        consolidatedComplaint,
        classificationJson,
        orderInfo,
        policyChunks,
      });
      res.json(data);
    } catch (err) {
      const info = extractApiErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/generate-response', async (req: Request, res: Response) => {
    const body = req.body as
      | {
          resolutionJson?: unknown;
          sentiment?: unknown;
          customerName?: unknown;
        }
      | undefined;

    const resolutionJson =
      typeof body?.resolutionJson === 'string' ? body.resolutionJson.trim() : '';
    const rawSentiment = typeof body?.sentiment === 'string' ? body.sentiment.trim() : 'Negative';
    const sentiment: Sentiment = VALID_SENTIMENTS.has(rawSentiment as Sentiment)
      ? (rawSentiment as Sentiment)
      : 'Negative';
    const customerName =
      typeof body?.customerName === 'string' && body.customerName.trim().length > 0
        ? body.customerName.trim().slice(0, 80)
        : 'Customer';

    if (!resolutionJson) {
      res.status(400).json({ error: 'Please provide a verified resolution decision JSON.' });
      return;
    }
    if (resolutionJson.length > 16000) {
      res.status(400).json({ error: 'Resolution JSON exceeds the 16,000-character limit.' });
      return;
    }

    try {
      const data = await generateCustomerResponse({
        resolutionJson,
        sentiment,
        customerName,
      });
      res.json(data);
    } catch (err) {
      const info = extractApiErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/judge-escalation', async (req: Request, res: Response) => {
    const body = req.body as
      | {
          consolidatedComplaint?: unknown;
          classificationJson?: unknown;
          resolutionJson?: unknown;
          policyChunks?: unknown;
        }
      | undefined;

    const consolidatedComplaint =
      typeof body?.consolidatedComplaint === 'string' ? body.consolidatedComplaint.trim() : '';
    const classificationJson =
      typeof body?.classificationJson === 'string' ? body.classificationJson.trim() : '';
    const resolutionJson =
      typeof body?.resolutionJson === 'string' ? body.resolutionJson.trim() : '';
    const policyChunks =
      typeof body?.policyChunks === 'string' ? body.policyChunks.trim() : '';

    if (!consolidatedComplaint) {
      res.status(400).json({ error: 'Please provide the customer complaint summary.' });
      return;
    }
    if (!resolutionJson) {
      res.status(400).json({ error: 'Please provide the proposed resolution JSON to audit.' });
      return;
    }

    const totalLen =
      consolidatedComplaint.length +
      classificationJson.length +
      resolutionJson.length +
      policyChunks.length;
    if (totalLen > 24000) {
      res.status(400).json({ error: 'Combined escalation payload exceeds the 24,000-character limit.' });
      return;
    }

    try {
      const data = await judgeEscalation({
        consolidatedComplaint,
        classificationJson,
        resolutionJson,
        policyChunks,
      });
      res.json(data);
    } catch (err) {
      const info = extractApiErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/prompt-experiment', async (req: Request, res: Response) => {
    const body = req.body as
      | {
          message?: unknown;
          mode?: unknown;
          versionId?: unknown;
        }
      | undefined;

    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Please enter a customer message to evaluate.' });
      return;
    }
    if (message.length > 6000) {
      res.status(400).json({ error: 'Customer message exceeds the 6,000-character limit.' });
      return;
    }

    const mode = body?.mode === 'compare' ? 'compare' : 'single';
    const validVersions: ReadonlySet<PromptVersionId> = new Set([
      'v1_zero_shot',
      'v2_role',
      'v2_structured_rules',
    ]);
    const requestedVersion: PromptVersionId =
      typeof body?.versionId === 'string' && validVersions.has(body.versionId as PromptVersionId)
        ? (body.versionId as PromptVersionId)
        : 'v2_role';

    try {
      if (mode === 'compare') {
        const runs = await Promise.all([
          runPromptVersion('v1_zero_shot', message),
          runPromptVersion('v2_role', message),
          runPromptVersion('v2_structured_rules', message),
        ]);
        res.json({ mode: 'compare', runs });
      } else {
        const run = await runPromptVersion(requestedVersion, message);
        res.json({ mode: 'single', runs: [run] });
      }
    } catch (err) {
      const info = extractApiErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/evaluate-suite', async (req: Request, res: Response) => {
    const body = req.body as
      | {
          customerMessage?: unknown;
          expectedClassification?: unknown;
          verifiedResolution?: unknown;
          aiResponse?: unknown;
        }
      | undefined;

    const customerMessage =
      typeof body?.customerMessage === 'string' ? body.customerMessage.trim() : '';
    const expectedClassification =
      typeof body?.expectedClassification === 'string' && body.expectedClassification.trim()
        ? body.expectedClassification.trim()
        : 'unknown';
    const verifiedResolution =
      typeof body?.verifiedResolution === 'string' && body.verifiedResolution.trim()
        ? body.verifiedResolution.trim()
        : 'unknown';
    const aiResponse = typeof body?.aiResponse === 'string' ? body.aiResponse.trim() : '';

    if (!customerMessage) {
      res.status(400).json({ error: 'Please provide a customer message for Task A.' });
      return;
    }
    if (!aiResponse) {
      res.status(400).json({ error: 'Please provide the AI-generated response to score in Task B.' });
      return;
    }

    const totalLen =
      customerMessage.length +
      expectedClassification.length +
      verifiedResolution.length +
      aiResponse.length;
    if (totalLen > 24000) {
      res.status(400).json({ error: 'Combined evaluation payload exceeds the 24,000-character limit.' });
      return;
    }

    try {
      const data = await runPromptEvaluationEngine({
        customerMessage,
        expectedClassification,
        verifiedResolution,
        aiResponse,
      });
      res.json(data);
    } catch (err) {
      const info = extractApiErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/classify-batch', async (req: Request, res: Response) => {
    const body = req.body as { messages?: unknown } | undefined;
    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Provide at least one message in the batch array.' });
      return;
    }
    if (body.messages.length > 15) {
      res.status(400).json({ error: 'Batch size is limited to 15 messages per request.' });
      return;
    }

    const sanitized = body.messages
      .map((item, idx) => {
        if (typeof item === 'string') {
          return { id: `batch-${idx + 1}`, text: item.trim() };
        }
        if (item && typeof item === 'object') {
          const rec = item as { id?: unknown; text?: unknown };
          const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `batch-${idx + 1}`;
          const text = typeof rec.text === 'string' ? rec.text.trim() : '';
          return { id, text };
        }
        return { id: `batch-${idx + 1}`, text: '' };
      })
      .filter((item) => item.text.length > 0);

    if (sanitized.length === 0) {
      res.status(400).json({ error: 'No non-empty customer messages found in batch.' });
      return;
    }

    // Check API key early before iterating
    try {
      getAiClient();
    } catch (err) {
      const info = extractApiErrorInfo(err);
      res.status(info.status).json({ error: info.message });
      return;
    }

    const results: Array<{
      id: string;
      message: string;
      status: 'success' | 'error';
      result?: ClassificationResult;
      rawJson?: string;
      durationMs?: number;
      error?: string;
    }> = new Array(sanitized.length);

    const concurrency = 3;
    let cursor = 0;

    async function worker() {
      while (cursor < sanitized.length) {
        const index = cursor++;
        const item = sanitized[index];
        if (item.text.length > 6000) {
          results[index] = {
            id: item.id,
            message: item.text,
            status: 'error',
            error: 'Message exceeds 6,000-character limit.',
          };
          continue;
        }
        try {
          const classified = await classifyMessage(item.text);
          results[index] = {
            id: item.id,
            message: item.text,
            status: 'success',
            result: classified.result,
            rawJson: classified.rawJson,
            durationMs: classified.durationMs,
          };
        } catch (err) {
          const info = extractApiErrorInfo(err);
          results[index] = {
            id: item.id,
            message: item.text,
            status: 'error',
            error: info.message,
          };
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, sanitized.length) }, () => worker()));
    res.json({ items: results });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResolveX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ResolveX server:', err);
  process.exit(1);
});
