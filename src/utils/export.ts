import type { ClassifiedRecord } from '../types';

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }
}

function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRecordsAsJson(records: ClassifiedRecord[], filename = 'resolvex-classifications.json') {
  const payload = records.map((rec) => ({
    id: rec.id,
    createdAt: rec.createdAt,
    source: rec.source,
    message: rec.message,
    classification: rec.result,
  }));
  triggerFileDownload(JSON.stringify(payload, null, 2), filename, 'application/json');
}

function escapeCsvField(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsAsCsv(records: ClassifiedRecord[], filename = 'resolvex-classifications.csv') {
  const headers = [
    'id',
    'created_at',
    'source',
    'category',
    'intent',
    'sentiment',
    'severity',
    'escalation_required',
    'confidence',
    'reasoning',
    'message',
  ];

  const rows = records.map((rec) => [
    rec.id,
    rec.createdAt,
    rec.source,
    rec.result.category,
    rec.result.intent,
    rec.result.sentiment,
    rec.result.severity,
    rec.result.escalation_required,
    rec.result.confidence.toFixed(2),
    rec.result.reasoning,
    rec.message,
  ]);

  const csv = [
    headers.map(escapeCsvField).join(','),
    ...rows.map((row) => row.map(escapeCsvField).join(',')),
  ].join('\n');

  triggerFileDownload(csv, filename, 'text/csv;charset=utf-8;');
}

export function formatShortTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
