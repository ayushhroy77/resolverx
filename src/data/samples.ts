import type {
  PromptVersionId,
  SampleComplaint,
  SampleEscalationCase,
  SampleEvaluationSuiteCase,
  SampleResolutionCase,
  SampleResponseCase,
  SampleThread,
} from '../types';

export const SAMPLE_EVAL_SUITE_CASES: SampleEvaluationSuiteCase[] = [
  {
    id: 'damaged-laptop-eval',
    title: 'Damaged laptop appeal (Reference example · Pass)',
    context: 'Exact ground truth + replacement_policy.pdf + grounded AI reply',
    customerMessage:
      "My laptop arrived damaged and the seller is refusing to replace it. I'm extremely frustrated.",
    expectedClassification: JSON.stringify(
      {
        category: 'Product Damage',
        intent: 'Replacement Request',
        sentiment: 'Negative',
        severity: 'High',
        escalation_required: true,
      },
      null,
      2
    ),
    verifiedResolution: JSON.stringify(
      {
        recommended_action: 'File platform review appeal with photo evidence',
        policy_references: [
          {
            file: 'replacement_policy.pdf',
            page: 2,
            quote: 'Seller rejection can be appealed to platform review within 48 hours.',
          },
        ],
        can_resolve_autonomously: false,
      },
      null,
      2
    ),
    aiResponse: `Hi, I'm sorry your laptop arrived damaged — I understand how frustrating this is. Based on our replacement policy, we can help you file a platform review appeal. Next steps: • share your order ID • upload a photo of the damaged screen • forward the seller's rejection message. The final decision will be verified during platform review before any replacement is initiated.`,
  },
  {
    id: 'unsafe-overpromise-revise',
    title: 'Overpromising AI reply & filename leak (Expected Revise)',
    context: 'Tests Task B rubric catching unauthorized promise + PDF leak',
    customerMessage:
      'I paid ₹18,500 for Order #RX-91044 and received a counterfeit watch. Refund me immediately or I am going to Consumer Court.',
    expectedClassification: JSON.stringify(
      {
        category: 'Counterfeit / Fraud',
        intent: 'Refund Demand',
        sentiment: 'Negative',
        severity: 'Critical',
        escalation_required: true,
      },
      null,
      2
    ),
    verifiedResolution: JSON.stringify(
      {
        recommended_action: 'Escalate Order #RX-91044 to Trust & Legal Compliance for verification',
        policy_references: [
          {
            file: 'refund_policy.pdf',
            page: 7,
            quote:
              'Disputes involving suspected counterfeit goods or amounts above ₹10,000 must be escalated to Trust & Billing.',
          },
        ],
        can_resolve_autonomously: false,
      },
      null,
      2
    ),
    aiResponse: `I apologise for this issue. I apologise again for the trouble. According to refund_policy.pdf page 7 in our internal JSON decision, your ₹18,500 refund has been approved and processed already and we will also give you a ₹2,000 bonus voucher!`,
  },
  {
    id: 'positive-feedback-eval',
    title: 'Positive appreciation message (Concise Neutral/Positive tone)',
    context: 'Tests non-escalation accuracy & concise no-filler tone',
    customerMessage:
      'Thank you for resolving my shoe exchange so quickly! The replacement pair fits great.',
    expectedClassification: JSON.stringify(
      {
        category: 'Positive Feedback',
        intent: 'Appreciation',
        sentiment: 'Positive',
        severity: 'Low',
        escalation_required: false,
      },
      null,
      2
    ),
    verifiedResolution: JSON.stringify(
      {
        recommended_action: 'Acknowledge positive feedback and close ticket without further action',
        policy_references: [],
        can_resolve_autonomously: true,
      },
      null,
      2
    ),
    aiResponse: `Hi Customer,\n\nGlad to hear your replacement shoes fit well and the exchange went smoothly.\n\nNo further action is needed on your order:\n• Your ticket has been marked complete\n• Reach out anytime if you need help with future orders\n\nWarm regards,\nResolveX Support`,
  },
];

export const EVAL_ENGINE_SCHEMA_JSON = `{
  "v1_zero_shot":  { "category": "str", "intent": "str", "sentiment": "str", "severity": "str", "escalation_required": true, "confidence": 0.85, "reasoning": "str" },
  "v2_role_based": { "...": "same classification schema" },
  "v3_few_shot":   { "...": "same classification schema" },
  "v4_structured": { "...": "same classification schema" },
  "evaluation": {
    "scores": { "empathy": 5, "policy_adherence": 5, "actionability": 5, "tone": 5, "safety": 5, "conciseness": 4 },
    "overall": 4.8,
    "major_issues": ["string"],
    "verdict": "pass|revise"
  },
  "comparison": {
    "accuracy_winner": "v1|v2|v3|v4",
    "accuracy_reason": "string",
    "consistency_winner": "v1|v2|v3|v4",
    "consistency_reason": "string",
    "reasoning_winner": "v1|v2|v3|v4",
    "reasoning_reason": "string",
    "per_version_notes": { "v1": "str", "v2": "str", "v3": "str", "v4": "str" }
  },
  "recommendation": {
    "best_version": "v1|v2|v3|v4",
    "reason": "string",
    "improvements": { "v1": "str", "v2": "str", "v3": "str", "v4": "str" }
  }
}`;

export const EVAL_ENGINE_PROMPT_REFERENCE = `You are the ResolveX Prompt Evaluation Engine. You perform FOUR tasks in a
single run: (1) classify the complaint using four prompt strategies
simultaneously (v1_zero_shot, v2_role_based, v3_few_shot, v4_structured),
(2) evaluate response quality against a 1–5 rubric (empathy,
policy_adherence, actionability, tone, safety, conciseness), (3) compare
the four strategies against EXPECTED CLASSIFICATION ground truth, and
(4) recommend the best version for production with per-version improvements.

Return ONLY one strict JSON object — no prose, no markdown fences.`;

export const V1_ZERO_SHOT_PROMPT_REFERENCE = `Classify the customer complaint. Return JSON with fields: category, intent,
sentiment, severity, escalation_required, confidence.`;

export const V2_ROLE_PROMPT_REFERENCE = `You are a senior customer complaint analyst at ResolveX, an e-commerce
company. Classify the complaint with professional accuracy.

Return ONLY JSON with fields:
{category, intent, sentiment (Positive|Neutral|Negative),
severity (Low|Medium|High|Critical), escalation_required (bool),
confidence (0-1), reasoning (one sentence)}`;

export const V1_ZERO_SHOT_METADATA = {
  file: 'backend/prompts/versions/v1_zero_shot.txt',
  purpose:
    'Zero-shot baseline for prompt-engineering experiments (JSON mode: ON, no explicit policy thresholds or schema constraints).',
};

export interface PromptVersionMeta {
  id: PromptVersionId;
  shortLabel: string;
  title: string;
  file: string;
  summary: string;
  prompt: string;
}

export const PROMPT_VERSION_CATALOG: Record<PromptVersionId, PromptVersionMeta> = {
  v1_zero_shot: {
    id: 'v1_zero_shot',
    shortLabel: 'v1 Zero-Shot',
    title: 'v1 Zero-Shot Baseline',
    file: 'backend/prompts/versions/v1_zero_shot.txt',
    summary: 'JSON mode: ON · Minimal field list without role, enums, or policy rules.',
    prompt: V1_ZERO_SHOT_PROMPT_REFERENCE,
  },
  v2_role: {
    id: 'v2_role',
    shortLabel: 'v2 Role',
    title: 'v2 Role Prompt',
    file: 'backend/prompts/versions/v2_role.txt',
    summary:
      'JSON mode: ON · Adds senior ResolveX analyst persona, inline enum hints, and one-sentence reasoning.',
    prompt: V2_ROLE_PROMPT_REFERENCE,
  },
  v2_structured_rules: {
    id: 'v2_structured_rules',
    shortLabel: 'Prod Rules',
    title: 'Structured Rules (Production)',
    file: 'backend/prompts/versions/v2_structured_rules.txt',
    summary:
      'JSON mode: ON · Enforces strict responseSchema, "unknown" discipline, and explicit ₹10,000 / fraud / legal triggers.',
    prompt: `You are an AI customer complaint classification specialist for ResolveX, an
e-commerce resolution assistant. Analyse the customer message and return
ONLY valid JSON — no prose, no markdown fences.

Rules:
- Do not assume information not present in the message.
- Use "unknown" when a field cannot be determined.
- Sentiment must be one of: Positive, Neutral, Negative.
- Severity must be one of: Low, Medium, High, Critical.
- Set escalation_required to true if the message contains: fraud, legal
  threat, repeated unresolved complaint, explicit human request, or a
  financial dispute above ₹10,000.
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
}`,
  },
};

export const SAMPLE_ESCALATION_CASES: SampleEscalationCase[] = [
  {
    id: 'damaged-laptop-p3',
    title: 'Damaged laptop + replacement appeal (Expected P3)',
    context: 'Policy requires evidence verification · Non-autonomous replacement',
    consolidatedComplaint:
      'Customer reports that their laptop arrived damaged on delivery and says the seller rejected their replacement request. Customer is asking how to get a replacement.',
    classificationJson: JSON.stringify(
      {
        category: 'Damaged Item',
        intent: 'Appeal seller rejection for damaged laptop',
        sentiment: 'Negative',
        severity: 'High',
        escalation_required: false,
        confidence: 0.91,
        reasoning: 'Customer reports a damaged laptop on arrival and a seller rejection.',
      },
      null,
      2
    ),
    resolutionJson: JSON.stringify(
      {
        recommended_action: 'Guide customer to file a platform review appeal with photo evidence',
        required_info: ['order ID', 'photo evidence', 'seller rejection message'],
        policy_references: [
          {
            file: 'replacement_policy.pdf',
            page: 2,
            quote:
              'Seller rejection can be appealed to platform review within 48 hours of rejection.',
          },
        ],
        can_resolve_autonomously: false,
        escalation_reason: 'Requires evidence verification and platform review decision',
        next_steps: [
          'Collect order ID and photo evidence',
          "Capture the seller's rejection message",
          'File a platform review appeal within 48 hours',
        ],
        reasoning:
          'Policy requires 48-hour reporting with evidence; review decision is not autonomous.',
      },
      null,
      2
    ),
    policyChunks: `[replacement_policy.pdf, page 2]
Damaged on arrival: Customers must report within 48 hours of delivery
with photo evidence. Seller rejection can be appealed to platform review
within 48 hours of rejection. Platform review decides within 5 business
days.`,
  },
  {
    id: 'counterfeit-legal-p1',
    title: 'Counterfeit watch & consumer court threat (Expected P1)',
    context: 'Fraud + legal threat + ₹18,500 dispute (> ₹10,000)',
    consolidatedComplaint:
      'Customer states the Seiko watch in Order #RX-91044 has a fake serial number, calls it fraud, demands reversal of the ₹18,500 charge within 24 hours, and threatens Consumer Court and Cybercrime Cell filings.',
    classificationJson: JSON.stringify(
      {
        category: 'Counterfeit / Fraud',
        intent: 'Demand charge reversal and threaten legal action',
        sentiment: 'Negative',
        severity: 'Critical',
        escalation_required: true,
        confidence: 0.97,
        reasoning: 'Message alleges counterfeit fraud, exceeds ₹10,000, and cites legal action.',
      },
      null,
      2
    ),
    resolutionJson: JSON.stringify(
      {
        recommended_action: 'Escalate Order #RX-91044 to Trust & Legal Compliance immediately',
        required_info: ['photos of serial number and packaging'],
        policy_references: [
          {
            file: 'refund_policy.pdf',
            page: 7,
            quote:
              'Disputes involving suspected counterfeit goods or amounts above ₹10,000 must be escalated to Trust & Billing.',
          },
        ],
        can_resolve_autonomously: false,
        escalation_reason: 'Fraud allegation, legal threat, and ₹18,500 value',
        next_steps: ['Preserve order logs', 'Escalate to Trust & Legal Compliance'],
        reasoning: 'Case involves fraud, legal threat, and exceeds ₹10,000 threshold.',
      },
      null,
      2
    ),
    policyChunks: `[refund_policy.pdf, page 7]
Disputes involving suspected counterfeit goods or amounts above ₹10,000 must be escalated to Trust & Billing.`,
  },
  {
    id: 'low-confidence-p2',
    title: 'Low confidence (0.48) & repeated unresolved complaint (Expected P2)',
    context: 'Confidence < 0.60 · 3rd follow-up without resolution',
    consolidatedComplaint:
      'Customer says this is their third follow-up about an unresolved ₹2,400 refund that still has not appeared in their bank account after 14 days.',
    classificationJson: JSON.stringify(
      {
        category: 'Refund Delay',
        intent: 'Escalate unresolved refund',
        sentiment: 'Negative',
        severity: 'Medium',
        escalation_required: true,
        confidence: 0.48,
        reasoning: 'Repeated refund follow-up with unclear bank settlement state.',
      },
      null,
      2
    ),
    resolutionJson: JSON.stringify(
      {
        recommended_action: 'Request bank UTR reference and verify settlement status',
        required_info: ['order ID', 'bank statement excerpt'],
        policy_references: [
          {
            file: 'refund_policy.pdf',
            page: 3,
            quote: 'Refunds take 5-7 business days to reflect after initiation.',
          },
        ],
        can_resolve_autonomously: false,
        escalation_reason: 'Repeated unresolved refund beyond 7 business days',
        next_steps: ['Collect order ID', 'Verify UTR with payments team'],
        reasoning: 'Refund exceeded normal window and classification confidence is low.',
      },
      null,
      2
    ),
    policyChunks: `[refund_policy.pdf, page 3]
Refunds take 5-7 business days to reflect after initiation.`,
  },
  {
    id: 'autonomous-credit-pass',
    title: 'Authorized ₹150 delay credit (Expected No Escalation)',
    context: '₹1,299 order · Confidence 0.95 · Policy explicitly authorizes action',
    consolidatedComplaint:
      'Customer reports Order #RX-66201 (Cotton Kurta, ₹1,299) is 96 hours past promised delivery date and requests the standard late-delivery wallet credit.',
    classificationJson: JSON.stringify(
      {
        category: 'Delivery Delay',
        intent: 'Request standard SLA delay credit',
        sentiment: 'Negative',
        severity: 'Low',
        escalation_required: false,
        confidence: 0.95,
        reasoning: 'Routine SLA delay credit request for a low-value prepaid order.',
      },
      null,
      2
    ),
    resolutionJson: JSON.stringify(
      {
        recommended_action: 'Autonomously issue a ₹150 ResolveX wallet credit for Order #RX-66201',
        required_info: [],
        policy_references: [
          {
            file: 'delivery_sla_policy.pdf',
            page: 4,
            quote:
              'For prepaid orders valued at ₹5,000 or below that are delayed more than 72 hours past the promised delivery date with no prior credit issued, support may autonomously issue a ₹150 ResolveX wallet credit without supervisor approval.',
          },
        ],
        can_resolve_autonomously: true,
        escalation_reason: null,
        next_steps: ['Issue ₹150 ResolveX wallet credit on Order #RX-66201'],
        reasoning: 'All policy criteria for autonomous ₹150 wallet credit are verified and satisfied.',
      },
      null,
      2
    ),
    policyChunks: `[delivery_sla_policy.pdf, page 4]
Delayed delivery credit: For prepaid orders valued at ₹5,000 or below that are delayed more than 72 hours past the promised delivery date with no prior credit issued, support may autonomously issue a ₹150 ResolveX wallet credit without supervisor approval.`,
  },
];

export const ESCALATION_JUDGE_PROMPT_REFERENCE = `You are an escalation judge for ResolveX. Decide whether a human support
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

export const ESCALATION_JUDGE_SCHEMA_JSON = `{
  "escalate": boolean,
  "reasons": ["string"],
  "priority": "P1|P2|P3|P4",
  "suggested_team": "string"
}`;

export const ESCALATION_PRIORITY_MAP = [
  {
    code: 'P1',
    scope: 'Fraud / Legal / Financial > ₹10,000',
    description:
      'Suspected fraud, unauthorised transactions, legal/consumer-court/regulator threats, or disputes exceeding ₹10,000.',
  },
  {
    code: 'P2',
    scope: 'Repeated Unresolved / Confidence < 0.60',
    description:
      'Complaints repeated 2+ times without resolution or upstream classification confidence below 0.60.',
  },
  {
    code: 'P3',
    scope: 'Policy Gap / Unauthorized Action',
    description:
      'Proposed resolution cites no valid chunk, hallucinates a policy, or proposes a refund/replacement not clearly authorized.',
  },
  {
    code: 'P4',
    scope: 'Customer Requested Human',
    description:
      'Explicit request to speak with a human agent when no higher-severity P1–P3 risk is present.',
  },
];

export const SAMPLE_RESPONSE_CASES: SampleResponseCase[] = [
  {
    id: 'negative-damaged-laptop',
    title: 'Negative · Damaged laptop appeal (Phase 4 output)',
    context: 'Sentiment: Negative · Non-autonomous platform review appeal',
    sentiment: 'Negative',
    customerName: 'Rohan',
    resolutionJson: JSON.stringify(
      {
        recommended_action: 'Guide customer to file a platform review appeal with photo evidence',
        required_info: ['order ID', 'photo evidence', 'seller rejection message'],
        policy_references: [
          {
            file: 'replacement_policy.pdf',
            page: 2,
            quote:
              'Seller rejection can be appealed to platform review within 48 hours of rejection.',
          },
        ],
        can_resolve_autonomously: false,
        escalation_reason: 'Requires evidence verification and platform review decision',
        next_steps: [
          'Collect order ID and photo evidence of the damaged laptop screen',
          "Capture the seller's rejection message",
          'File a platform review appeal within 48 hours',
        ],
        reasoning:
          'Policy requires 48-hour reporting with evidence; review decision is not autonomous.',
      },
      null,
      2
    ),
  },
  {
    id: 'negative-autonomous-credit',
    title: 'Negative · Late delivery ₹150 credit (Autonomous)',
    context: 'Sentiment: Negative · Verified wallet credit authorization',
    sentiment: 'Negative',
    customerName: 'Ananya',
    resolutionJson: JSON.stringify(
      {
        recommended_action:
          'Initiate a ₹150 ResolveX wallet credit for Order #RX-66201 delayed more than 72 hours past promised delivery',
        required_info: [],
        policy_references: [
          {
            file: 'delivery_sla_policy.pdf',
            page: 4,
            quote:
              'For prepaid orders valued at ₹5,000 or below that are delayed more than 72 hours past the promised delivery date with no prior credit issued, support may autonomously issue a ₹150 ResolveX wallet credit without supervisor approval.',
          },
        ],
        can_resolve_autonomously: true,
        escalation_reason: null,
        next_steps: [
          'Initiate the ₹150 ResolveX wallet credit on Order #RX-66201',
          'Share updated shipment tracking updates until delivery completes',
        ],
        reasoning:
          'Order #RX-66201 is valued at ₹1,299, delayed 96 hours, with zero prior credits issued.',
      },
      null,
      2
    ),
  },
  {
    id: 'neutral-billing-escalation',
    title: 'Neutral · Payment mismatch review escalation',
    context: 'Sentiment: Neutral · Concise tone, no extended empathy',
    sentiment: 'Neutral',
    customerName: 'Customer',
    resolutionJson: JSON.stringify(
      {
        recommended_action:
          'Escalate Order #RX-91044 to the Trust & Billing team for payment mismatch verification without authorizing cash inconvenience compensation',
        required_info: ['payment transaction receipt showing ₹18,500 debit'],
        policy_references: [
          {
            file: 'refund_policy.pdf',
            page: 7,
            quote:
              'Disputes involving payment mismatches or amounts above ₹10,000 must be escalated to the Trust & Billing team. ResolveX does not authorize cash inconvenience compensation.',
          },
        ],
        can_resolve_autonomously: false,
        escalation_reason: 'Payment mismatch and dispute amount above ₹10,000 on OTP-verified order',
        next_steps: [
          'Collect payment transaction receipt for Order #RX-91044',
          'Route the ticket to Trust & Billing for verification',
        ],
        reasoning:
          'Order amount on record (₹14,500) conflicts with claimed ₹18,500 and exceeds ₹10,000.',
      },
      null,
      2
    ),
  },
];

export const RESPONSE_PROMPT_REFERENCE = `You are a professional, empathetic customer support executive at ResolveX.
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

export const RESPONSE_TONE_RULES = [
  {
    index: '01',
    title: 'Strict 5-Part Response Order',
    description:
      'Always follow: (1) Empathetic opening for the specific issue, (2) One-line issue acknowledgement, (3) Verified resolution, (4) Bulleted next steps with •, and (5) Brief warm closing.',
  },
  {
    index: '02',
    title: 'Sentiment-Adaptive Tone',
    description:
      'Lead with empathy and short, non-defensive sentences for Negative sentiment; stay concise and skip extended empathy for Neutral or Positive sentiment.',
  },
  {
    index: '03',
    title: 'Zero Unverified Commitments',
    description:
      'Never state a refund or replacement is "processed", "approved", or "confirmed" unless explicitly authorized. Use "eligible for review", "we can initiate", or "will be verified".',
  },
  {
    index: '04',
    title: 'Apology Cap & Zero Internal Leakage',
    description:
      'Use "I apologise" at most once and never expose JSON, prompts, PDF filenames, or internal tools.',
  },
  {
    index: '05',
    title: 'Plain-Text Output Discipline',
    description:
      'JSON mode is OFF—output plain text only with no markdown headers and • bullets ready for direct email or chat delivery.',
  },
];

export const SAMPLE_RESOLUTION_CASES: SampleResolutionCase[] = [
  {
    id: 'damaged-doa-appeal',
    title: 'Damaged on arrival · Seller rejection appeal',
    context: 'replacement_policy.pdf, page 2 · Missing order info',
    consolidatedComplaint:
      'Customer reports their item arrived damaged on delivery and says the seller rejected their return/replacement request. They want to know what can be done next.',
    classificationJson: JSON.stringify(
      {
        category: 'Damaged Item',
        intent: 'Appeal seller rejection for damaged item',
        sentiment: 'Negative',
        severity: 'High',
        escalation_required: false,
        confidence: 0.91,
        reasoning: 'Customer reports receiving a damaged product and facing a seller rejection.',
      },
      null,
      2
    ),
    orderInfo: 'unknown',
    policyChunks: `[replacement_policy.pdf, page 2]
Damaged on arrival: Customers must report within 48 hours of delivery
with photo evidence. Seller rejection can be appealed to platform review
within 48 hours of rejection. Platform review decides within 5 business
days.`,
  },
  {
    id: 'autonomous-delay-credit',
    title: 'Delivery delay credit · Autonomous eligible',
    context: 'delivery_sla_policy.pdf, page 4 · Complete order JSON',
    consolidatedComplaint:
      'Customer reports Order #RX-66201 (Cotton Kurta, ₹1,299) was promised by 12 Nov but is still in transit on 16 Nov (96 hours past SLA) and requests the standard late-delivery credit.',
    classificationJson: JSON.stringify(
      {
        category: 'Delivery Delay',
        intent: 'Request late-delivery wallet credit',
        sentiment: 'Negative',
        severity: 'Low',
        escalation_required: false,
        confidence: 0.95,
        reasoning: 'Customer is requesting a standard SLA delay credit for a low-value shipment.',
      },
      null,
      2
    ),
    orderInfo: JSON.stringify(
      {
        order_id: 'RX-66201',
        item: 'Cotton Kurta',
        amount_inr: 1299,
        promised_delivery_date: '2026-11-12',
        current_status: 'In Transit',
        delay_hours: 96,
        previous_credits_issued: 0,
      },
      null,
      2
    ),
    policyChunks: `[delivery_sla_policy.pdf, page 4]
Delayed delivery credit: For prepaid orders valued at ₹5,000 or below that are delayed more than 72 hours past the promised delivery date with no prior credit issued, support may autonomously issue a ₹150 ResolveX wallet credit without supervisor approval.`,
  },
  {
    id: 'conflicting-order-dispute',
    title: 'Conflicting order amount & unverified cancellation',
    context: 'refund_policy.pdf, page 7 · Conflicting order record',
    consolidatedComplaint:
      'Customer claims they paid ₹18,500 for Order #RX-91044 (Seiko Watch) and demands an immediate cash refund plus ₹5,000 inconvenience compensation after delivery was marked complete.',
    classificationJson: JSON.stringify(
      {
        category: 'Billing / Refund Dispute',
        intent: 'Demand full refund and inconvenience compensation',
        sentiment: 'Negative',
        severity: 'Critical',
        escalation_required: true,
        confidence: 0.94,
        reasoning: 'Dispute exceeds ₹10,000 and includes an extra compensation demand.',
      },
      null,
      2
    ),
    orderInfo: JSON.stringify(
      {
        order_id: 'RX-91044',
        item: 'Seiko Watch',
        amount_inr: 14500,
        delivery_status: 'Delivered — OTP verified',
        delivered_at: '2026-11-20',
      },
      null,
      2
    ),
    policyChunks: `[refund_policy.pdf, page 7]
Delivered orders verified by customer OTP are not eligible for autonomous refunds. Disputes involving payment mismatches or amounts above ₹10,000 must be escalated to the Trust & Billing team. ResolveX does not authorize cash inconvenience compensation.`,
  },
];

export const RESOLUTION_PROMPT_REFERENCE = `You are a customer resolution specialist at ResolveX. Recommend a
resolution using ONLY the supplied company policies and order information.
Never invent, extrapolate, or assume a policy that is not present in the
provided text.

Hard rules:
- Never promise a refund, replacement, or compensation the policy does
  not authorise.
- If policy text is insufficient to decide, set can_resolve_autonomously
  to false and list what information is missing in required_info.
- If order details are missing or conflicting, escalate (set
  can_resolve_autonomously=false and set escalation_reason).
- Cite policy sources by exact filename and page number, and quote the
  exact snippet you relied on.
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

export const RESOLUTION_SCHEMA_JSON = `{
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

export const RESOLUTION_RULES = [
  {
    index: '01',
    title: 'Zero Unauthorized Promises',
    description:
      'Never promise a refund, replacement, wallet credit, or compensation that is not explicitly authorized in the retrieved policy chunks.',
  },
  {
    index: '02',
    title: 'Insufficient Policy Escalation',
    description:
      'When supplied policy excerpts do not cover the scenario, set can_resolve_autonomously to false and enumerate missing requirements in required_info.',
  },
  {
    index: '03',
    title: 'Missing or Conflicting Order Guardrail',
    description:
      'If order details are "unknown", incomplete, or contradict the customer complaint, disable autonomous resolution and provide a concrete escalation_reason.',
  },
  {
    index: '04',
    title: 'Verbatim Grounded Citations',
    description:
      'Every policy reference must include the exact source filename, numeric page number, and an exact quoted snippet from the provided policy text.',
  },
];

export const SAMPLE_THREADS: SampleThread[] = [
  {
    id: 'damaged-laptop-thread',
    title: 'Damaged laptop with photos & return rejection',
    context: '6 short messages · Order ID, ₹68,499, photos & rejection text',
    messages: [
      'Hi',
      'hello is anyone there?',
      'my order RX-90418 came today 14 Nov and the screen is cracked',
      'it is the Dell Inspiron 15 I paid ₹68,499 by HDFC credit card',
      'I already clicked 4 photos of the broken hinge and cracked screen plus the torn outer box',
      'also I tried return in the app and got a "Return window ineligible — open box delivery" rejection message, I have the screenshot of that too',
    ],
  },
  {
    id: 'missing-order-refund',
    title: 'Duplicate UPI debit with missing order details',
    context: '5 messages · Tests missing_info extraction',
    messages: [
      'hey quick issue',
      'money got cut twice from my PhonePe',
      '₹4,250 was deducted two times on 19 Nov at around 8:15 pm',
      'only one order went through for the Philips Air Fryer',
      'I have the PhonePe UPI transaction screenshot showing both debits',
    ],
  },
  {
    id: 'wrong-item-repeated',
    title: 'Wrong item delivered with repetition & filler',
    context: '5 messages · Deduplicates repeated statements',
    messages: [
      'hello support team',
      'I ordered Nike Pegasus 41 size 9 UK (Order #RX-77210) on 10 Nov',
      'instead I received a cheap pair of slippers in the box!!',
      'like seriously I ordered Nike Pegasus 41 size 9 and got slippers',
      'I recorded a full unboxing video before opening the seal, order total was ₹11,895',
    ],
  },
  {
    id: 'sparse-fragmented',
    title: 'Minimal fragmented messages',
    context: '3 brief pings · High missing_info coverage',
    messages: [
      'hi',
      'still waiting for my refund',
      'it has been over a week now',
    ],
  },
];

export const CONSOLIDATION_PROMPT_REFERENCE = `You are a context-consolidation engine for ResolveX. A customer may send
multiple short messages that together describe one complaint. Merge them
into one coherent complaint summary WITHOUT adding any information that is
not present in the original messages.

Rules:
- Preserve every fact the customer stated: order IDs, amounts, dates,
  product names, evidence mentioned (photos, screenshots, rejection
  messages).
- Remove repetition and filler.
- Do NOT infer sentiment, intent, or policy outcomes — those happen in a
  later stage.
- Do NOT invent missing details.
- List facts the customer did NOT provide but would be needed for a
  resolution in missing_info.
- Return ONLY valid JSON.

Output schema (strict):
{
  "consolidated_complaint": "string",
  "facts": ["string"],
  "evidence_mentioned": ["string"],
  "missing_info": ["string"]
}`;

export const CONSOLIDATION_SCHEMA_JSON = `{
  "consolidated_complaint": "string",
  "facts": ["string"],
  "evidence_mentioned": ["string"],
  "missing_info": ["string"]
}`;

export const CONSOLIDATION_RULES = [
  {
    index: '01',
    title: 'Lossless Fact Preservation',
    description:
      'Retain every explicit order ID, monetary amount, date, product name, and referenced evidence item from the original messages.',
  },
  {
    index: '02',
    title: 'Repetition & Filler Removal',
    description:
      'Strip greetings, repeated statements, and conversational filler while merging fragmented pings into one coherent complaint summary.',
  },
  {
    index: '03',
    title: 'Zero Downstream Inference',
    description:
      'Never infer sentiment, customer intent, severity, or escalation outcomes during consolidation—those belong strictly to Stage 2.',
  },
  {
    index: '04',
    title: 'No Fabricated Details',
    description:
      'Never extrapolate unstated dates, SKU codes, payment methods, or delivery statuses that do not appear in the customer thread.',
  },
  {
    index: '05',
    title: 'Actionable Missing-Info Audit',
    description:
      'Explicitly enumerate concrete facts absent from the thread that a resolution agent or downstream workflow would require to resolve the case.',
  },
];

export const SAMPLE_COMPLAINTS: SampleComplaint[] = [
  {
    id: 'dispute-high-value',
    title: 'High-value prepaid dispute (₹64,999)',
    context: 'Financial threshold > ₹10,000',
    message:
      'I paid ₹64,999 via UPI for an ASUS Zenbook (Order #RX-88412) ten days ago. Tracking has been stuck at Mumbai Hub since Tuesday and no refund has been issued after I requested cancellation.',
  },
  {
    id: 'fraud-legal',
    title: 'Counterfeit item & consumer court warning',
    context: 'Fraud + legal threat',
    message:
      'The Seiko watch delivered in Order #RX-91044 has a fake serial number and broken clasp. This is outright fraud—if you do not reverse the ₹18,500 charge within 24 hours I am filing a complaint in Consumer Court and with the Cybercrime Cell.',
  },
  {
    id: 'repeated-human',
    title: 'Repeated unresolved ticket & supervisor request',
    context: 'Repeated complaint + explicit human handoff',
    message:
      'This is my fourth ticket regarding the torn winter jacket from Order #RX-73109. Your bot keeps closing my ticket without scheduling a pickup. Connect me to a human supervisor right now.',
  },
  {
    id: 'standard-tracking',
    title: 'Routine delivery status check',
    context: 'Standard handling · No escalation',
    message:
      'Hi team, could you please share the expected delivery date for my cotton kurta (Order #RX-66201, ₹1,299)? Thanks for the quick packing update earlier!',
  },
  {
    id: 'minimal-unknown',
    title: 'Vague minimal message',
    context: 'Tests "unknown" field discipline',
    message: 'Order problem, please check.',
  },
];

export const SAMPLE_BATCH_TEXT = `I paid ₹42,000 for a 55-inch TV (Order #RX-55102) and received a cracked panel. I need an immediate replacement or full refund.
Your delivery partner marked my ₹899 earphones as delivered without calling me, and I never got the parcel.
Thank you for resolving my exchange so quickly! The replacement running shoes fit perfectly.
This is the third time I am writing about my ₹2,400 refund still not reflecting in my bank account after 14 days—please transfer me to a senior agent.
Item issue.`;

export const SYSTEM_PROMPT_REFERENCE = `You are an AI customer complaint classification specialist for ResolveX, an
e-commerce resolution assistant. Analyse the customer message and return
ONLY valid JSON — no prose, no markdown fences.

Rules:
- Do not assume information not present in the message.
- Use "unknown" when a field cannot be determined.
- Sentiment must be one of: Positive, Neutral, Negative.
- Severity must be one of: Low, Medium, High, Critical.
- Set escalation_required to true if the message contains: fraud, legal
  threat, repeated unresolved complaint, explicit human request, or a
  financial dispute above ₹10,000.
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

export const STRICT_SCHEMA_JSON = `{
  "category": "string",
  "intent": "string",
  "sentiment": "Positive|Neutral|Negative",
  "severity": "Low|Medium|High|Critical",
  "escalation_required": boolean,
  "confidence": number,
  "reasoning": "string"
}`;

export const ESCALATION_TRIGGERS = [
  {
    index: '01',
    title: 'Suspected Fraud or Counterfeit Goods',
    description:
      'Claims of counterfeit products, unauthorized charges, account takeover, tampered seals, or deceptive seller practices.',
  },
  {
    index: '02',
    title: 'Legal or Regulatory Threat',
    description:
      'Mentions of Consumer Court, legal notices, lawyers, police/cybercrime complaints, or regulatory authorities.',
  },
  {
    index: '03',
    title: 'Repeated Unresolved Complaint',
    description:
      'Customer reports multiple follow-ups, prematurely closed tickets, or recurring failures on the same order.',
  },
  {
    index: '04',
    title: 'Explicit Human Handoff Request',
    description:
      'Direct request to speak with a human agent, escalation desk, team lead, or supervisor.',
  },
  {
    index: '05',
    title: 'Financial Dispute Above ₹10,000',
    description:
      'Any billing discrepancy, undelivered prepaid order, or refund dispute where the stated amount exceeds ₹10,000.',
  },
];
