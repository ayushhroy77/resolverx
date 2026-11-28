export type Sentiment = 'Positive' | 'Neutral' | 'Negative';

export type Severity = 'Low' | 'Medium' | 'High' | 'Critical';

export interface ClassificationResult {
  category: string;
  intent: string;
  sentiment: Sentiment;
  severity: Severity;
  escalation_required: boolean;
  confidence: number;
  reasoning: string;
}

export interface ClassifyApiResponse {
  result: ClassificationResult;
  rawJson: string;
  durationMs: number;
}

export interface ClassifiedRecord {
  id: string;
  message: string;
  result: ClassificationResult;
  rawJson: string;
  durationMs: number;
  createdAt: string;
  source: 'single' | 'batch';
}

export interface BatchClassificationItem {
  id: string;
  message: string;
  status: 'success' | 'error';
  result?: ClassificationResult;
  rawJson?: string;
  durationMs?: number;
  error?: string;
}

export interface SampleComplaint {
  id: string;
  title: string;
  context: string;
  message: string;
}

export interface ConsolidationResult {
  consolidated_complaint: string;
  facts: string[];
  evidence_mentioned: string[];
  missing_info: string[];
}

export interface ConsolidateApiResponse {
  result: ConsolidationResult;
  rawJson: string;
  durationMs: number;
  messageCount: number;
}

export interface SampleThread {
  id: string;
  title: string;
  context: string;
  messages: string[];
}

export interface PolicyReference {
  file: string;
  page: number;
  quote: string;
}

export interface ResolutionResult {
  recommended_action: string;
  required_info: string[];
  policy_references: PolicyReference[];
  can_resolve_autonomously: boolean;
  escalation_reason: string | null;
  next_steps: string[];
  reasoning: string;
}

export interface ResolveApiResponse {
  result: ResolutionResult;
  rawJson: string;
  durationMs: number;
}

export interface SampleResolutionCase {
  id: string;
  title: string;
  context: string;
  consolidatedComplaint: string;
  classificationJson: string;
  orderInfo: string;
  policyChunks: string;
}

export interface ResponseGuardrailChecks {
  apologyCount: number;
  bulletCount: number;
  hasMarkdownHeaders: boolean;
  internalLeakMatches: string[];
  unverifiedCommitmentMatches: string[];
}

export interface GenerateResponseApiResult {
  responseText: string;
  durationMs: number;
  checks: ResponseGuardrailChecks;
}

export interface SampleResponseCase {
  id: string;
  title: string;
  context: string;
  resolutionJson: string;
  sentiment: Sentiment;
  customerName: string;
}

export type EscalationPriority = 'P1' | 'P2' | 'P3' | 'P4';

export interface EscalationResult {
  escalate: boolean;
  reasons: string[];
  priority: EscalationPriority;
  suggested_team: string;
}

export interface EscalationVoteRun {
  runIndex: number;
  result: EscalationResult;
  durationMs: number;
}

export interface EscalateApiResponse {
  result: EscalationResult;
  rawJson: string;
  durationMs: number;
  votes: EscalationVoteRun[];
  trueVotes: number;
  totalVotes: number;
  unanimous: boolean;
}

export interface SampleEscalationCase {
  id: string;
  title: string;
  context: string;
  consolidatedComplaint: string;
  classificationJson: string;
  resolutionJson: string;
  policyChunks: string;
}

export type PromptVersionId = 'v1_zero_shot' | 'v2_role' | 'v2_structured_rules';

export interface PromptRunAudit {
  validJson: boolean;
  validSentimentEnum: boolean;
  validSeverityEnum: boolean;
  confidenceInRange: boolean;
  hasEscalationBoolean: boolean;
  hasReasoning: boolean;
  missingCoreFields: string[];
}

export interface PromptExperimentRun {
  versionId: PromptVersionId;
  file: string;
  label: string;
  parsed: Record<string, unknown> | null;
  rawJson: string;
  durationMs: number;
  audit: PromptRunAudit;
}

export interface PromptExperimentApiResponse {
  mode: 'single' | 'compare';
  runs: PromptExperimentRun[];
}

export type EvalVersionTag = 'v1' | 'v2' | 'v3' | 'v4';

export interface RubricScores {
  empathy: number;
  policy_adherence: number;
  actionability: number;
  tone: number;
  safety: number;
  conciseness: number;
}

export interface ResponseEvaluation {
  scores: RubricScores;
  overall: number;
  major_issues: string[];
  verdict: 'pass' | 'revise';
}

export interface FourWayComparison {
  accuracy_winner: EvalVersionTag;
  accuracy_reason: string;
  consistency_winner: EvalVersionTag;
  consistency_reason: string;
  reasoning_winner: EvalVersionTag;
  reasoning_reason: string;
  per_version_notes: Record<EvalVersionTag, string>;
}

export interface FinalRecommendation {
  best_version: EvalVersionTag;
  reason: string;
  improvements: Record<EvalVersionTag, string>;
}

export interface PromptEvalEngineResult {
  v1_zero_shot: ClassificationResult;
  v2_role_based: ClassificationResult;
  v3_few_shot: ClassificationResult;
  v4_structured: ClassificationResult;
  evaluation: ResponseEvaluation;
  comparison: FourWayComparison;
  recommendation: FinalRecommendation;
}

export interface PromptEvalEngineApiResponse {
  result: PromptEvalEngineResult;
  rawJson: string;
  durationMs: number;
}

export interface SampleEvaluationSuiteCase {
  id: string;
  title: string;
  context: string;
  customerMessage: string;
  expectedClassification: string;
  verifiedResolution: string;
  aiResponse: string;
}

export type ViewId =
  | 'consolidator'
  | 'classifier'
  | 'resolver'
  | 'responder'
  | 'escalation'
  | 'experiments'
  | 'eval-engine'
  | 'batch'
  | 'queue'
  | 'rules';
