import { useState } from 'react';
import { ArrowRight, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { SAMPLE_THREADS } from '../data/samples';
import type { ConsolidateApiResponse } from '../types';
import { ConsolidationResultPanel } from './ConsolidationResultPanel';

interface ConsolidatorViewProps {
  messages: string[];
  onMessagesChange: (messages: string[]) => void;
  activeResult: ConsolidateApiResponse | null;
  onResultChange: (res: ConsolidateApiResponse | null) => void;
  onSendToClassifier: (consolidatedComplaint: string) => void;
}

export function ConsolidatorView({
  messages,
  onMessagesChange,
  activeResult,
  onResultChange,
  onSendToClassifier,
}: ConsolidatorViewProps) {
  const [inputMode, setInputMode] = useState<'list' | 'paste'>('list');
  const [pasteBuffer, setPasteBuffer] = useState(() => messages.filter(Boolean).join('\n'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nonEmptyMessages =
    inputMode === 'list'
      ? messages.map((m) => m.trim()).filter(Boolean)
      : pasteBuffer
          .split(/\r?\n/)
          .map((m) => m.trim())
          .filter(Boolean);

  const totalChars = nonEmptyMessages.reduce((acc, m) => acc + m.length, 0);
  const exceedsMessageLimit = nonEmptyMessages.length > 30;
  const exceedsCharLimit = totalChars > 12000;

  const switchMode = (nextMode: 'list' | 'paste') => {
    if (nextMode === inputMode) return;
    if (nextMode === 'paste') {
      setPasteBuffer(messages.map((m) => m.trim()).filter(Boolean).join('\n'));
    } else {
      const parsed = pasteBuffer
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      onMessagesChange(parsed.length > 0 ? parsed : ['', '']);
    }
    setInputMode(nextMode);
  };

  const runConsolidation = async (msgsToConsolidate: string[]) => {
    const cleaned = msgsToConsolidate.map((m) => m.trim()).filter(Boolean);
    if (cleaned.length === 0 || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/consolidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: cleaned }),
      });

      const payload = (await response.json()) as ConsolidateApiResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || `Request failed with status ${response.status}.`);
      }

      onResultChange(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to consolidate messages right now.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (exceedsMessageLimit || exceedsCharLimit) return;
    void runConsolidation(nonEmptyMessages);
  };

  const handleMessageEdit = (index: number, value: string) => {
    const next = [...messages];
    next[index] = value;
    onMessagesChange(next);
  };

  const handleAddMessage = () => {
    if (messages.length >= 30) return;
    onMessagesChange([...messages, '']);
  };

  const handleRemoveMessage = (index: number) => {
    if (messages.length <= 1) {
      onMessagesChange(['']);
      return;
    }
    onMessagesChange(messages.filter((_, i) => i !== index));
  };

  const handleLoadSample = (sampleMessages: string[], autoRun = false) => {
    onMessagesChange([...sampleMessages]);
    setPasteBuffer(sampleMessages.join('\n'));
    setError(null);
    if (autoRun) {
      void runConsolidation(sampleMessages);
    }
  };

  const handleClear = () => {
    onMessagesChange(['', '']);
    setPasteBuffer('');
    onResultChange(null);
    setError(null);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Context Consolidation Engine
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Merge fragmented customer messages into one coherent, lossless complaint summary before
          classification—preserving every stated fact and listing missing resolution details.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: Multi-message thread composer + sample threads */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-semibold text-slate-900">Customer Thread</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    exceedsMessageLimit || exceedsCharLimit
                      ? 'text-red-700 font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  · {nonEmptyMessages.length} / 30 msgs
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Thread input mode"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === 'list'}
                  onClick={() => switchMode('list')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    inputMode === 'list'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Message List
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === 'paste'}
                  onClick={() => switchMode('paste')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    inputMode === 'paste'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Paste Lines
                </button>
              </div>
            </div>

            {inputMode === 'list' ? (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {messages.map((msg, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 pt-2.5 w-7 shrink-0 tabular-nums">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <textarea
                      value={msg}
                      onChange={(e) => handleMessageEdit(idx, e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                          e.preventDefault();
                          if (!exceedsMessageLimit && !exceedsCharLimit) {
                            void runConsolidation(nonEmptyMessages);
                          }
                        }
                      }}
                      rows={2}
                      aria-label={`Customer message ${idx + 1}`}
                      placeholder={
                        idx === 0
                          ? 'First customer message (e.g., "Hi, my order #RX-90418 arrived damaged")'
                          : 'Follow-up message...'
                      }
                      className="flex-1 rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 leading-snug focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveMessage(idx)}
                      aria-label={`Remove message ${idx + 1}`}
                      className="p-2 text-slate-400 hover:text-red-700 rounded-md transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddMessage}
                  disabled={messages.length >= 30}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Customer Message</span>
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <textarea
                  value={pasteBuffer}
                  onChange={(e) => setPasteBuffer(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      if (!exceedsMessageLimit && !exceedsCharLimit) {
                        void runConsolidation(nonEmptyMessages);
                      }
                    }
                  }}
                  rows={8}
                  aria-label="Paste customer messages one per line"
                  placeholder="Paste one short customer message per line..."
                  className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 resize-y"
                />
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>One customer chat message per line</span>
                  <span className="font-mono tabular-nums">{totalChars} / 12,000 chars</span>
                </div>
              </div>
            )}

            {(exceedsMessageLimit || exceedsCharLimit) && (
              <p className="text-xs text-red-700">
                {exceedsMessageLimit
                  ? 'Maximum 30 messages can be consolidated at once.'
                  : 'Combined thread exceeds the 12,000-character limit.'}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">Press Ctrl + Enter to consolidate</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={loading || (nonEmptyMessages.length === 0 && !activeResult && !error)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
                <button
                  type="submit"
                  disabled={
                    loading ||
                    nonEmptyMessages.length === 0 ||
                    exceedsMessageLimit ||
                    exceedsCharLimit
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <span>{loading ? 'Consolidating…' : 'Consolidate Thread'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>

          {/* Sample multi-message threads */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Sample Chat Threads</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Load multi-message threads to test lossless merging and missing-info detection.
              </p>
            </div>
            <ul className="divide-y divide-slate-200">
              {SAMPLE_THREADS.map((thread) => (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => handleLoadSample(thread.messages, false)}
                    className="w-full text-left px-6 py-3.5 hover:bg-slate-50 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium text-slate-900">{thread.title}</span>
                      <span className="text-xs text-blue-700 font-medium whitespace-nowrap shrink-0">
                        Load
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{thread.context}</div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right column: Consolidation output */}
        <div className="lg:col-span-7 flex flex-col">
          <ConsolidationResultPanel
            result={activeResult?.result ?? null}
            rawJson={activeResult?.rawJson ?? null}
            durationMs={activeResult?.durationMs ?? null}
            messageCount={activeResult?.messageCount ?? null}
            loading={loading}
            error={error}
            onRetry={() => void runConsolidation(nonEmptyMessages)}
            onLoadSample={() => handleLoadSample(SAMPLE_THREADS[0].messages, true)}
            onSendToClassifier={onSendToClassifier}
          />
        </div>
      </div>
    </div>
  );
}
