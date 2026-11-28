import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Play,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { SAMPLE_BATCH_TEXT } from '../data/samples';
import type { BatchClassificationItem, ClassifiedRecord, Severity } from '../types';
import {
  copyTextToClipboard,
  exportRecordsAsCsv,
  exportRecordsAsJson,
} from '../utils/export';

interface BatchTriageViewProps {
  onBatchRecordsClassified: (records: ClassifiedRecord[]) => void;
}

function parseBatchMessages(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.includes('\n---\n')) {
    return trimmed
      .split(/\r?\n---\r?\n/)
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function severityColor(severity: Severity): string {
  switch (severity) {
    case 'Critical':
      return 'text-red-700 font-semibold';
    case 'High':
      return 'text-red-600 font-medium';
    case 'Medium':
      return 'text-amber-700 font-medium';
    case 'Low':
      return 'text-emerald-700';
  }
}

export function BatchTriageView({ onBatchRecordsClassified }: BatchTriageViewProps) {
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<BatchClassificationItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<BatchClassificationItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedLines = parseBatchMessages(inputText);
  const exceedsLimit = parsedLines.length > 15;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      // If CSV with a header line like "message" or "complaint", skip simple header
      const lines = content
        .split(/\r?\n/)
        .map((l) => l.trim().replace(/^"(.*)"$/, '$1'))
        .filter(Boolean);
      const cleaned =
        lines.length > 1 && /^(message|complaint|text|body)$/i.test(lines[0])
          ? lines.slice(1)
          : lines;
      setInputText(cleaned.slice(0, 15).join('\n'));
      setError(null);
    } catch {
      setError('Could not read the selected file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRunBatch = async () => {
    if (parsedLines.length === 0 || exceedsLimit || loading) return;

    setLoading(true);
    setError(null);
    setSelectedItem(null);

    try {
      const payloadMessages = parsedLines.map((text, idx) => ({
        id: `B-${String(idx + 1).padStart(2, '0')}`,
        text,
      }));

      const response = await fetch('/api/classify-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: payloadMessages }),
      });

      const data = (await response.json()) as {
        items?: BatchClassificationItem[];
        error?: string;
      };

      if (!response.ok || !data.items) {
        throw new Error(data.error || `Batch classification failed (${response.status}).`);
      }

      setItems(data.items);

      const now = new Date().toISOString();
      const successfulRecords: ClassifiedRecord[] = data.items
        .filter(
          (item): item is Required<Pick<BatchClassificationItem, 'result' | 'rawJson' | 'durationMs'>> &
            BatchClassificationItem =>
            item.status === 'success' && Boolean(item.result) && Boolean(item.rawJson)
        )
        .map((item, idx) => ({
          id: `RX-${Date.now().toString(36).toUpperCase()}-${idx + 1}`,
          message: item.message,
          result: item.result,
          rawJson: item.rawJson,
          durationMs: item.durationMs ?? 0,
          createdAt: now,
          source: 'batch',
        }));

      if (successfulRecords.length > 0) {
        onBatchRecordsClassified(successfulRecords);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch classification failed.');
    } finally {
      setLoading(false);
    }
  };

  const toExportableRecords = (): ClassifiedRecord[] =>
    items
      .filter((item) => item.status === 'success' && item.result && item.rawJson)
      .map((item) => ({
        id: item.id,
        message: item.message,
        result: item.result!,
        rawJson: item.rawJson!,
        durationMs: item.durationMs ?? 0,
        createdAt: new Date().toISOString(),
        source: 'batch',
      }));

  const handleCopyItemJson = async (item: BatchClassificationItem) => {
    if (!item.rawJson) return;
    const ok = await copyTextToClipboard(item.rawJson);
    if (ok) {
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const successItems = items.filter((i) => i.status === 'success' && i.result);
  const escalatedCount = successItems.filter((i) => i.result?.escalation_required).length;

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Batch Complaint Triage</h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Classify up to 15 customer messages in one run. Enter one message per line (or separate
          multi-line messages with <span className="font-mono text-slate-800">---</span>) and export
          structured JSON or CSV.
        </p>
      </div>

      {/* Input panel */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label htmlFor="batch-input" className="text-sm font-semibold text-slate-900">
              Batch Messages
            </label>
            <span
              className={`font-mono text-xs tabular-nums ${
                exceedsLimit ? 'text-red-700 font-semibold' : 'text-slate-500'
              }`}
            >
              · {parsedLines.length} / 15 messages detected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" />
              <span>Upload .txt / .csv</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInputText(SAMPLE_BATCH_TEXT);
                setError(null);
              }}
              className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              Load 5 Samples
            </button>
          </div>
        </div>

        <textarea
          id="batch-input"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          rows={6}
          placeholder="Paste one customer message per line..."
          className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:bg-white focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
        />

        {exceedsLimit && (
          <p className="text-xs text-red-700">
            Batch limit is 15 messages per run. Remove {parsedLines.length - 15} message(s) before
            running.
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-md border border-red-200 bg-red-50/60 text-sm text-red-800"
          >
            <ShieldAlert className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setInputText('');
              setItems([]);
              setSelectedItem(null);
              setError(null);
            }}
            disabled={loading || (!inputText && items.length === 0)}
            className="px-3.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => void handleRunBatch()}
            disabled={loading || parsedLines.length === 0 || exceedsLimit}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            <span>
              {loading
                ? `Classifying ${parsedLines.length} messages…`
                : `Classify Batch (${parsedLines.length})`}
            </span>
          </button>
        </div>
      </section>

      {/* Batch results table */}
      {(loading || items.length > 0) && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
            <div className="flex items-center gap-3 text-sm">
              <h2 className="font-semibold text-slate-900">Batch Results</h2>
              {!loading && items.length > 0 && (
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  · {successItems.length}/{items.length} succeeded · {escalatedCount} escalated
                </span>
              )}
            </div>

            {!loading && successItems.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportRecordsAsJson(toExportableRecords(), 'resolvex-batch.json')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportRecordsAsCsv(toExportableRecords(), 'resolvex-batch.csv')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500" />
                  <span>Export CSV</span>
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-3 w-16">ID</th>
                  <th className="py-3 px-3">Message</th>
                  <th className="py-3 px-3 whitespace-nowrap">Category</th>
                  <th className="py-3 px-3 whitespace-nowrap">Sentiment</th>
                  <th className="py-3 px-3 whitespace-nowrap">Severity</th>
                  <th className="py-3 px-3 whitespace-nowrap">Escalation</th>
                  <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {loading
                  ? Array.from({ length: Math.min(parsedLines.length, 5) }).map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td className="py-3.5 pl-6 pr-3">
                          <div className="h-3.5 w-8 bg-slate-200 rounded" />
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="h-3.5 w-64 bg-slate-200 rounded" />
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="h-3.5 w-24 bg-slate-100 rounded" />
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="h-3.5 w-16 bg-slate-100 rounded" />
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="h-3.5 w-16 bg-slate-100 rounded" />
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="h-3.5 w-14 bg-slate-100 rounded" />
                        </td>
                        <td className="py-3.5 pl-3 pr-6">
                          <div className="h-3.5 w-10 bg-slate-100 rounded ml-auto" />
                        </td>
                      </tr>
                    ))
                  : items.map((item) => {
                      const isSelected = selectedItem?.id === item.id;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setSelectedItem(item)}
                          className={`cursor-pointer transition-colors duration-100 ${
                            isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 pl-6 pr-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                            {item.id}
                          </td>
                          <td className="py-3 px-3 max-w-sm">
                            <div className="truncate text-slate-900">{item.message}</div>
                          </td>
                          {item.status === 'error' || !item.result ? (
                            <td colSpan={5} className="py-3 px-3 text-xs text-red-700">
                              {item.error || 'Classification error'}
                            </td>
                          ) : (
                            <>
                              <td className="py-3 px-3 text-slate-800 whitespace-nowrap">
                                {item.result.category}
                              </td>
                              <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                                {item.result.sentiment}
                              </td>
                              <td
                                className={`py-3 px-3 whitespace-nowrap ${severityColor(
                                  item.result.severity
                                )}`}
                              >
                                {item.result.severity}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {item.result.escalation_required ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    <span>Escalate</span>
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-500">Standard</span>
                                )}
                              </td>
                              <td className="py-3 pl-3 pr-6 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                                {item.result.confidence.toFixed(2)}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>

          {/* Inline row JSON inspector */}
          {selectedItem && (
            <div className="border-t border-slate-200 bg-slate-50/60 p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-slate-500">
                    Inspecting {selectedItem.id}
                  </div>
                  <p className="text-sm text-slate-900 leading-relaxed">{selectedItem.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {selectedItem.rawJson && (
                    <button
                      type="button"
                      onClick={() => void handleCopyItemJson(selectedItem)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      {copiedId === selectedItem.id ? (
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
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedItem(null)}
                    aria-label="Close inspector"
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {selectedItem.result && selectedItem.rawJson && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-slate-500">
                      Intent & Reasoning
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {selectedItem.result.intent}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {selectedItem.result.reasoning}
                    </p>
                  </div>
                  <pre className="overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-5 p-4 rounded-md">
                    <code>{selectedItem.rawJson}</code>
                  </pre>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
