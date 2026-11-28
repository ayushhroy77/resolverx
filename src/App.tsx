import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { BatchTriageView } from './components/BatchTriageView';
import { ClassifierView } from './components/ClassifierView';
import { ConsolidatorView } from './components/ConsolidatorView';
import { EscalationView, type EscalationDraft } from './components/EscalationView';
import { EvalEngineView, type EvalEngineDraft } from './components/EvalEngineView';
import { PolicyRulesView } from './components/PolicyRulesView';
import { PromptLabView } from './components/PromptLabView';
import { QueueLogView } from './components/QueueLogView';
import { ResolverView, type ResolverDraft } from './components/ResolverView';
import { ResponderView, type ResponderDraft } from './components/ResponderView';
import { Sidebar } from './components/Sidebar';
import {
  SAMPLE_COMPLAINTS,
  SAMPLE_ESCALATION_CASES,
  SAMPLE_EVAL_SUITE_CASES,
  SAMPLE_RESOLUTION_CASES,
  SAMPLE_RESPONSE_CASES,
} from './data/samples';
import type {
  ClassifyApiResponse,
  ClassifiedRecord,
  ConsolidateApiResponse,
  EscalateApiResponse,
  GenerateResponseApiResult,
  PromptEvalEngineApiResponse,
  PromptExperimentApiResponse,
  ResolveApiResponse,
  Sentiment,
  ViewId,
} from './types';

const STORAGE_KEY = 'resolvex_classified_queue_v1';

const VIEW_TITLES: Record<ViewId, string> = {
  consolidator: 'Context Consolidator',
  classifier: 'Classifier',
  resolver: 'Resolution Specialist',
  responder: 'Customer Response',
  escalation: 'Escalation Judge',
  experiments: 'Prompt Lab',
  'eval-engine': 'Eval Engine',
  batch: 'Batch Triage',
  queue: 'Queue Log',
  rules: 'Policy Rules',
};

const EMPTY_RESOLVER_DRAFT: ResolverDraft = {
  consolidatedComplaint: '',
  classificationJson: '',
  orderInfo: 'unknown',
  policyChunks: SAMPLE_RESOLUTION_CASES[0].policyChunks,
};

const EMPTY_RESPONDER_DRAFT: ResponderDraft = {
  resolutionJson: '',
  sentiment: 'Negative',
  customerName: 'Customer',
};

const EMPTY_ESCALATION_DRAFT: EscalationDraft = {
  consolidatedComplaint: '',
  classificationJson: '',
  resolutionJson: '',
  policyChunks: '',
};

const EMPTY_EVAL_DRAFT: EvalEngineDraft = {
  customerMessage: '',
  expectedClassification: 'unknown',
  verifiedResolution: '',
  aiResponse: '',
};

function loadInitialRecords(): ClassifiedRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ClassifiedRecord[]) : [];
  } catch {
    return [];
  }
}

function extractSentimentFromJson(classificationJson: string): Sentiment {
  try {
    const parsed = JSON.parse(classificationJson) as { sentiment?: unknown };
    if (
      parsed?.sentiment === 'Positive' ||
      parsed?.sentiment === 'Neutral' ||
      parsed?.sentiment === 'Negative'
    ) {
      return parsed.sentiment;
    }
  } catch {
    // Fall back to Negative
  }
  return 'Negative';
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('eval-engine');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [records, setRecords] = useState<ClassifiedRecord[]>(loadInitialRecords);
  const [threadMessages, setThreadMessages] = useState<string[]>(['', '']);
  const [activeConsolidation, setActiveConsolidation] = useState<ConsolidateApiResponse | null>(
    null
  );
  const [draftMessage, setDraftMessage] = useState('');
  const [activeResult, setActiveResult] = useState<ClassifyApiResponse | null>(null);
  const [resolverDraft, setResolverDraft] = useState<ResolverDraft>({
    consolidatedComplaint: SAMPLE_RESOLUTION_CASES[0].consolidatedComplaint,
    classificationJson: SAMPLE_RESOLUTION_CASES[0].classificationJson,
    orderInfo: SAMPLE_RESOLUTION_CASES[0].orderInfo,
    policyChunks: SAMPLE_RESOLUTION_CASES[0].policyChunks,
  });
  const [activeResolution, setActiveResolution] = useState<ResolveApiResponse | null>(null);
  const [responderDraft, setResponderDraft] = useState<ResponderDraft>({
    resolutionJson: SAMPLE_RESPONSE_CASES[0].resolutionJson,
    sentiment: SAMPLE_RESPONSE_CASES[0].sentiment,
    customerName: SAMPLE_RESPONSE_CASES[0].customerName,
  });
  const [activeResponse, setActiveResponse] = useState<GenerateResponseApiResult | null>(null);
  const [escalationDraft, setEscalationDraft] = useState<EscalationDraft>({
    consolidatedComplaint: SAMPLE_ESCALATION_CASES[0].consolidatedComplaint,
    classificationJson: SAMPLE_ESCALATION_CASES[0].classificationJson,
    resolutionJson: SAMPLE_ESCALATION_CASES[0].resolutionJson,
    policyChunks: SAMPLE_ESCALATION_CASES[0].policyChunks,
  });
  const [activeEscalation, setActiveEscalation] = useState<EscalateApiResponse | null>(null);
  const [experimentMessage, setExperimentMessage] = useState(SAMPLE_COMPLAINTS[0].message);
  const [activeExperiment, setActiveExperiment] = useState<PromptExperimentApiResponse | null>(
    null
  );
  const [evalDraft, setEvalDraft] = useState<EvalEngineDraft>({
    customerMessage: SAMPLE_EVAL_SUITE_CASES[0].customerMessage,
    expectedClassification: SAMPLE_EVAL_SUITE_CASES[0].expectedClassification,
    verifiedResolution: SAMPLE_EVAL_SUITE_CASES[0].verifiedResolution,
    aiResponse: SAMPLE_EVAL_SUITE_CASES[0].aiResponse,
  });
  const [activeEvalResult, setActiveEvalResult] = useState<PromptEvalEngineApiResponse | null>(
    null
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 200)));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [records]);

  const escalatedCount = records.filter((r) => r.result.escalation_required).length;

  const handleRecordClassified = (record: ClassifiedRecord) => {
    setRecords((prev) => [record, ...prev]);
  };

  const handleBatchRecordsClassified = (newRecords: ClassifiedRecord[]) => {
    setRecords((prev) => [...newRecords, ...prev]);
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handleClearAll = () => {
    setRecords([]);
  };

  const handleSendToClassifier = (consolidatedComplaint: string) => {
    setDraftMessage(consolidatedComplaint);
    setActiveResult(null);
    setActiveView('classifier');
  };

  const handleSendToResolver = (complaint: string, classificationJson: string) => {
    setResolverDraft((prev) => ({
      ...prev,
      consolidatedComplaint: complaint,
      classificationJson,
    }));
    setActiveResolution(null);
    setActiveView('resolver');
  };

  const handleSendToResponder = (resolutionJson: string, classificationJson: string) => {
    setResponderDraft((prev) => ({
      ...prev,
      resolutionJson,
      sentiment: extractSentimentFromJson(classificationJson),
    }));
    setActiveResponse(null);
    setActiveView('responder');
  };

  const handleSendToEscalation = (payload: EscalationDraft) => {
    setEscalationDraft(payload);
    setActiveEscalation(null);
    setActiveView('escalation');
  };

  const handleNewAction = () => {
    if (activeView === 'consolidator') {
      setThreadMessages(['', '']);
      setActiveConsolidation(null);
    } else if (activeView === 'resolver') {
      setResolverDraft(EMPTY_RESOLVER_DRAFT);
      setActiveResolution(null);
    } else if (activeView === 'responder') {
      setResponderDraft(EMPTY_RESPONDER_DRAFT);
      setActiveResponse(null);
    } else if (activeView === 'escalation') {
      setEscalationDraft(EMPTY_ESCALATION_DRAFT);
      setActiveEscalation(null);
    } else if (activeView === 'experiments') {
      setExperimentMessage('');
      setActiveExperiment(null);
    } else if (activeView === 'eval-engine') {
      setEvalDraft(EMPTY_EVAL_DRAFT);
      setActiveEvalResult(null);
    } else {
      setDraftMessage('');
      setActiveResult(null);
      setActiveView('classifier');
    }
  };

  const topActionLabel =
    activeView === 'consolidator'
      ? 'New Thread'
      : activeView === 'resolver'
        ? 'New Resolution'
        : activeView === 'responder'
          ? 'New Response'
          : activeView === 'escalation'
            ? 'New Audit'
            : activeView === 'experiments'
              ? 'New Experiment'
              : activeView === 'eval-engine'
                ? 'New Evaluation'
                : 'New Classification';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        totalClassified={records.length}
        escalatedCount={escalatedCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar following SaaS dashboard contract: Breadcrumb left + 1 primary action right */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-semibold text-slate-500 whitespace-nowrap shrink-0">
                ResolveX
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {VIEW_TITLES[activeView]}
              </span>
            </nav>
          </div>

          <button
            type="button"
            onClick={handleNewAction}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {topActionLabel}
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 lg:px-8 py-8">
          {activeView === 'consolidator' && (
            <ConsolidatorView
              messages={threadMessages}
              onMessagesChange={setThreadMessages}
              activeResult={activeConsolidation}
              onResultChange={setActiveConsolidation}
              onSendToClassifier={handleSendToClassifier}
            />
          )}
          {activeView === 'classifier' && (
            <ClassifierView
              onRecordClassified={handleRecordClassified}
              draftMessage={draftMessage}
              onDraftChange={setDraftMessage}
              activeResult={activeResult}
              onResultChange={setActiveResult}
              onSendToResolver={handleSendToResolver}
            />
          )}
          {activeView === 'resolver' && (
            <ResolverView
              draft={resolverDraft}
              onDraftChange={setResolverDraft}
              activeResult={activeResolution}
              onResultChange={setActiveResolution}
              onSendToResponder={handleSendToResponder}
              onSendToEscalation={handleSendToEscalation}
            />
          )}
          {activeView === 'responder' && (
            <ResponderView
              draft={responderDraft}
              onDraftChange={setResponderDraft}
              activeResult={activeResponse}
              onResultChange={setActiveResponse}
            />
          )}
          {activeView === 'escalation' && (
            <EscalationView
              draft={escalationDraft}
              onDraftChange={setEscalationDraft}
              activeResult={activeEscalation}
              onResultChange={setActiveEscalation}
            />
          )}
          {activeView === 'experiments' && (
            <PromptLabView
              message={experimentMessage}
              onMessageChange={setExperimentMessage}
              activeResult={activeExperiment}
              onResultChange={setActiveExperiment}
            />
          )}
          {activeView === 'eval-engine' && (
            <EvalEngineView
              draft={evalDraft}
              onDraftChange={setEvalDraft}
              activeResult={activeEvalResult}
              onResultChange={setActiveEvalResult}
            />
          )}
          {activeView === 'batch' && (
            <BatchTriageView onBatchRecordsClassified={handleBatchRecordsClassified} />
          )}
          {activeView === 'queue' && (
            <QueueLogView
              records={records}
              onDeleteRecord={handleDeleteRecord}
              onClearAll={handleClearAll}
              onNavigateClassifier={() => setActiveView('classifier')}
            />
          )}
          {activeView === 'rules' && <PolicyRulesView />}
        </main>
      </div>
    </div>
  );
}
