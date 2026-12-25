import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, LogOut, Moon, Search, Sun, CheckCircle2 } from 'lucide-react';
import { useStore } from '../store';
import { NAV } from '../nav';
import { useWorkspace } from '../workspace';
import CommandPalette from './CommandPalette';

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme, toggleTheme, logout, toasts, user } = useStore();
  const { data, mode, storageError } = useWorkspace();
  const location = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-screen">
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white/60 backdrop-blur-xl transition-all duration-300 dark:border-white/10 dark:bg-white/[0.02] md:flex ${collapsed ? 'w-[72px]' : 'w-64'}`}
      >
        <div className="flex items-center gap-3 px-4 py-5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 font-bold text-white shadow-lg shadow-violet-600/30">A</div>
          {!collapsed && (
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-wide">ACADEMIA OS</p>
              <p className="text-[11px] text-slate-500">Student workspace</p>
            </div>
          )}
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600/20 to-blue-600/10 text-violet-600 dark:text-violet-300'
                    : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-white/5'
                }`
              }
            >
              <item.icon size={18} className="shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>
        <button onClick={() => setCollapsed((c) => !c)} className="btn-ghost m-3" aria-label="Toggle sidebar">
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          {!collapsed && 'Collapse'}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-100/80 px-4 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-[#0b1020]/80 md:px-8">
          <button onClick={() => setPaletteOpen(true)} className="btn-ghost min-w-0 flex-1 justify-start md:max-w-sm">
            <Search size={15} />
            <span className="truncate text-slate-500">Search or jump to...</span>
            <kbd className="ml-auto hidden rounded bg-slate-200 px-1.5 py-0.5 text-[10px] dark:bg-white/10 sm:inline">Ctrl K</kbd>
          </button>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="btn-ghost !px-2.5" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">{data.preferences.name || user?.name}</p>
              <p className="text-[11px] text-slate-500">{user?.role}</p>
            </div>
            <button onClick={logout} className="btn-ghost !px-2.5" aria-label="Log out">
              <LogOut size={16} />
            </button>
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 py-2 dark:border-white/10 md:hidden">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `chip whitespace-nowrap ${isActive ? 'bg-violet-600 text-white' : 'bg-slate-200/70 text-slate-600 dark:bg-white/5 dark:text-slate-300'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 p-4 md:p-8">
          {storageError && <p role="alert" className="mb-3 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-500">Changes cannot be saved. Browser storage may be unavailable or contain an unreadable workspace. Existing stored data has been left untouched.</p>}
          {mode === 'sample' && <p className="mb-3 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-600">Sample workspace · Change back in Student Settings.</p>}
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              className="glass flex items-center gap-2 px-4 py-3 text-sm"
            >
              <CheckCircle2 size={16} className="text-emerald-500" />
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
