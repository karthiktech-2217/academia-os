import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NAV } from '../nav';

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const items = NAV.filter((n) => n.label.toLowerCase().includes(query.trim().toLowerCase()));

  const go = (to: string) => {
    navigate(to);
    onClose();
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 p-4 pt-[15vh]">
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Jump to a section" className="command-dialog glass w-full max-w-lg overflow-hidden !p-0">
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Jump to a section..."
          onKeyDown={(e) => {
            if (e.key === 'Enter' && items[0]) go(items[0].to);
            if (e.key === 'Escape') onClose();
          }}
          className="w-full border-b border-slate-200 bg-transparent px-4 py-4 text-sm outline-none dark:border-white/10"
        />
        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 && <p className="p-4 text-sm text-slate-500">No matching sections</p>}
          {items.map((item) => (
            <button
              key={item.to}
              onClick={() => go(item.to)}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-slate-100 dark:hover:bg-white/5"
            >
              <item.icon size={16} className="text-violet-500" />
              {item.label}
            </button>
          ))}
        </div>
        <div className="border-t border-slate-200 px-4 py-2 text-[11px] text-slate-500 dark:border-white/10">
          Enter opens the first match. Esc closes.
        </div>
      </div>
    </div>
  );
}
