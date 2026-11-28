import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ClassifiedRecord, Severity } from '../types';
import {
  copyTextToClipboard,
  exportRecordsAsCsv,
  exportRecordsAsJson,
  formatShortTimestamp,
} from '../utils/export';

interface QueueLogViewProps {
  records: ClassifiedRecord[];
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
  onNavigateClassifier: () => void;
}

type EscalationFilter = 'all' | 'escalated' | 'standard';
type SeverityFilter = 'all' | Severity;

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

export function QueueLogView({
  records,
  onDeleteRecord,
  onClearAll,
  onNavigateClassifier,
}: QueueLogViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [escalationFilter, setEscalationFilter] = useState<EscalationFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copied, setCopied] = useState(false);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (escalationFilter === 'escalated' && !rec.result.escalation_required) return false;
      if (escalationFilter === 'standard' && rec.result.escalation_required) return false;
      if (severityFilter !== 'all' && rec.result.severity !== severityFilter) return false;
      if (q) {
        const hay =
          `${rec.id} ${rec.message} ${rec.result.category} ${rec.result.intent} ${rec.result.reasoning}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, searchQuery, escalationFilter, severityFilter]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? null,
    [records, selectedId]
  );

  const stats = useMemo(() => {
    const total = records.length;
    const escalated = records.filter((r) => r.result.escalation_required).length;
    const highOrCritical = records.filter(
      (r) => r.result.severity === 'High' || r.result.severity === 'Critical'
    ).length;
    const avgConfidence =
      total > 0
        ? records.reduce((acc, r) => acc + r.result.confidence, 0) / total
        : 0;
    return { total, escalated, highOrCritical, avgConfidence };
  }, [records]);

  const handleCopyJson = async (rawJson: string) => {
    const ok = await copyTextToClipboard(rawJson);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Classified Queue Log
          </h1>
          <p className="text-sm text-slate-600">
            Search, filter, inspect, and export all customer messages analysed in this workspace.
          </p>
        </div>

        {records.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportRecordsAsJson(filteredRecords)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => exportRecordsAsCsv(filteredRecords)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>
            {confirmClear ? (
              <div className="flex items-center gap-1.5 pl-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setSelectedId(null);
                    setConfirmClear(false);
                  }}
                  className="px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-md hover:bg-red-800 whitespace-nowrap shrink-0"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-md hover:bg-red-50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Log</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Real session metrics strip (single flat container with hairline dividers) */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Total Classified</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Escalations Flagged</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-red-700 tabular-nums">
            {stats.escalated}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">High & Critical Severity</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.highOrCritical}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Mean Confidence</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.total > 0 ? stats.avgConfidence.toFixed(2) : '—'}
          </div>
        </div>
      </div>

      {records.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-lg py-16 px-6 text-center space-y-4">
          <h2 className="text-base font-semibold text-slate-900">No classified messages yet</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Every single or batch classification you run is automatically logged here for audit,
            filtering, and JSON/CSV export.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onNavigateClassifier}
              className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Classify First Message
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {/* Filter toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search message, category, intent…"
                aria-label="Search classified queue"
                className="w-full pl-9 pr-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-md placeholder:text-slate-400 focus:bg-white focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label="Escalation filter"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
              >
                {(['all', 'escalated', 'standard'] as EscalationFilter[]).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setEscalationFilter(val)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      escalationFilter === val
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {val === 'all' ? 'All Routing' : val === 'escalated' ? 'Escalated' : 'Standard'}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600">
                <span className="whitespace-nowrap">Severity</span>
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as SeverityFilter)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:border-blue-700 focus:outline-none"
                >
                  <option value="all">All</option>
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </label>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-slate-500">
              No records match the current search and filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-6 pr-3 whitespace-nowrap">Time</th>
                    <th className="py-3 px-3">Customer Message</th>
                    <th className="py-3 px-3 whitespace-nowrap">Category</th>
                    <th className="py-3 px-3 whitespace-nowrap">Sentiment</th>
                    <th className="py-3 px-3 whitespace-nowrap">Severity</th>
                    <th className="py-3 px-3 whitespace-nowrap">Escalation</th>
                    <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredRecords.map((rec) => {
                    const isSelected = selectedId === rec.id;
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => setSelectedId(isSelected ? null : rec.id)}
                        className={`cursor-pointer transition-colors duration-100 ${
                          isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 pl-6 pr-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatShortTimestamp(rec.createdAt)}
                        </td>
                        <td className="py-3 px-3 max-w-sm">
                          <div className="truncate text-slate-900">{rec.message}</div>
                        </td>
                        <td className="py-3 px-3 text-slate-800 whitespace-nowrap">
                          {rec.result.category}
                        </td>
                        <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                          {rec.result.sentiment}
                        </td>
                        <td
                          className={`py-3 px-3 whitespace-nowrap ${severityColor(
                            rec.result.severity
                          )}`}
                        >
                          {rec.result.severity}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {rec.result.escalation_required ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>Escalate</span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">Standard</span>
                          )}
                        </td>
                        <td className="py-3 pl-3 pr-6 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                          {rec.result.confidence.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Selected record detail inspector */}
          {selectedRecord && (
            <div className="border-t border-slate-200 bg-slate-50/70 p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                    <span>{selectedRecord.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedRecord.source === 'batch' ? 'Batch triage' : 'Single run'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{selectedRecord.durationMs} ms</span>
                  </div>
                  <p className="text-sm text-slate-900 leading-relaxed">{selectedRecord.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyJson(selectedRecord.rawJson)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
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
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteRecord(selectedRecord.id);
                      setSelectedId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-md hover:bg-red-50 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Close detail panel"
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-500">
                    Intent · Reasoning
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {selectedRecord.result.intent}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {selectedRecord.result.reasoning}
                  </p>
                </div>

                <pre className="overflow-x-auto bg-slate-950 text-slate-100 font-mono text-xs leading-5 p-4 rounded-md">
                  <code>{selectedRecord.rawJson}</code>
                </pre>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
