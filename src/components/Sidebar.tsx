import {
  ClipboardCheck,
  Combine,
  FileCode2,
  FlaskConical,
  Gavel,
  Inbox,
  Layers,
  MessageSquareText,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ViewId } from '../types';

interface SidebarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  totalClassified: number;
  escalatedCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: ViewId; label: string; icon: typeof Inbox }> = [
  { id: 'consolidator', label: 'Consolidator', icon: Combine },
  { id: 'classifier', label: 'Classifier', icon: Inbox },
  { id: 'resolver', label: 'Resolver', icon: Scale },
  { id: 'responder', label: 'Response', icon: MessageSquareText },
  { id: 'escalation', label: 'Escalation Judge', icon: Gavel },
  { id: 'experiments', label: 'Prompt Lab', icon: FlaskConical },
  { id: 'eval-engine', label: 'Eval Engine', icon: ClipboardCheck },
  { id: 'batch', label: 'Batch Triage', icon: Layers },
  { id: 'queue', label: 'Queue Log', icon: FileCode2 },
  { id: 'rules', label: 'Policy Rules', icon: ShieldCheck },
];

export function Sidebar({
  activeView,
  onSelectView,
  totalClassified,
  escalatedCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (id: ViewId) => {
    onSelectView(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200">
        <button
          type="button"
          onClick={() => handleSelect('classifier')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          ResolveX
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'queue' && totalClassified > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {totalClassified}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-6 py-5 border-t border-slate-200 space-y-3">
        <div className="text-xs font-medium text-slate-500">Session Summary</div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {totalClassified}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Classified</div>
          </div>
          <div>
            <div className="font-mono text-xl font-semibold text-red-700 tabular-nums">
              {escalatedCount}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Escalated</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
