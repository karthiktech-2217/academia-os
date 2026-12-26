import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, LogOut, Menu, Moon, Search, Sun, CheckCircle2 } from 'lucide-react';
import { useStore } from '../store';
import { NAV } from '../nav';
import { useWorkspace } from '../workspace';
import CommandPalette from './CommandPalette';

const GROUPS: [string, string[]][] = [
  ['Workspace', ['/overview', '/academics', '/attendance', '/timetable']],
  ['Study', ['/assignments', '/examinations', '/planner', '/copilot', '/analytics']],
  ['Campus', ['/placement', '/campus', '/department', '/notifications']],
  ['Account', ['/settings']],
];

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme, toggleTheme, logout, toasts, user } = useStore();
  const { data, mode, storageError } = useWorkspace();
  const [menu, setMenu] = useState(false);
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
      {menu && <button className="fixed inset-0 z-40 bg-slate-950/50 md:hidden" aria-label="Close menu" onClick={() => setMenu(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex h-screen shrink-0 flex-col bg-[#111736] text-slate-300 transition-all md:sticky md:top-0 md:translate-x-0 ${menu ? 'translate-x-0' : '-translate-x-full'} ${collapsed ? 'w-[72px]' : 'w-64'}`}>
        <div className="flex h-16 items-center gap-3 px-5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-500 text-sm font-bold text-white">A</div>
          {!collapsed && <div className="leading-tight"><p className="text-sm font-semibold text-white">Academia OS</p><p className="text-xs text-slate-400">{user?.role === 'student' ? 'Student workspace' : 'Staff workspace'}</p></div>}
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {GROUPS.map(([group, paths]) => (
            <div key={group} className="mt-4">
              {!collapsed && <p className="mb-1 px-3 text-xs font-medium text-slate-500">{group}</p>}
              {NAV.filter((n) => paths.includes(n.to)).map((item) => (
                <NavLink key={item.to} to={item.to} title={item.label} aria-label={item.label} onClick={() => setMenu(false)}
                  className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-white/10 font-medium text-white' : 'hover:bg-white/5 hover:text-white'}`}>
                  <item.icon size={17} className="shrink-0" />{!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <button onClick={() => setCollapsed((c) => !c)} className="m-3 hidden items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/5 md:flex" aria-label="Toggle sidebar">
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}{!collapsed && 'Collapse'}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-[#0c0f17]/90 md:px-8">
          <button className="btn-ghost !px-2.5 md:hidden" aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={16} /></button>
          <p className="hidden text-sm font-medium lg:block">{NAV.find((n) => n.to === location.pathname)?.label ?? 'Overview'}</p>
          <button onClick={() => setPaletteOpen(true)} className="btn-ghost ml-auto min-w-0 flex-1 justify-start md:max-w-xs">
            <Search size={15} /><span className="truncate text-slate-500">Search</span><kbd className="ml-auto hidden rounded border border-slate-200 px-1.5 text-xs dark:border-slate-700 sm:inline">Ctrl K</kbd>
          </button>
          <button onClick={toggleTheme} className="btn-ghost !px-2.5" aria-label="Toggle theme">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700" title={`${data.preferences.name || user?.name} (${user?.role})`}>
            {(data.preferences.name || user?.name || '?').charAt(0).toUpperCase()}
          </div>
          <button onClick={logout} className="btn-ghost !px-2.5" aria-label="Log out"><LogOut size={16} /></button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8">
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
