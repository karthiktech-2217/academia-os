import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, LogOut, Moon, Search, Sun, CheckCircle2, GraduationCap, Menu, X } from 'lucide-react';
import { useStore } from '../store';
import { NAV } from '../nav';
import { useWorkspace } from '../workspace';
import CommandPalette from './CommandPalette';

const groups = [
  { title: 'Workspace', paths: ['/overview', '/academics', '/attendance', '/timetable'] },
  { title: 'Study', paths: ['/assignments', '/examinations', '/planner', '/copilot', '/analytics'] },
  { title: 'Student life', paths: ['/placement', '/campus', '/department'] },
  { title: 'Preferences', paths: ['/notifications', '/settings'] },
];

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme, logout, toasts, user } = useStore();
  const { data, mode, storageError } = useWorkspace();
  const location = useLocation();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); setPaletteOpen(o => !o);
      }
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  const navigation = (compact: boolean) => groups.map(group => (
    <div className="nav-group" key={group.title}>
      {!compact && <p className="nav-heading">{group.title}</p>}
      {group.paths.map(to => NAV.find(n => n.to === to)).filter(n => !!n).map(item => (
        <NavLink key={item.to} to={item.to} title={compact ? item.label : undefined}
          className={({ isActive }) => 'nav-item' + (isActive || (location.pathname === '/' && item.to === '/overview') ? ' is-current' : '')}>
          <item.icon size={19} strokeWidth={1.8} className="shrink-0" />
          {!compact && <span>{item.label}</span>}
        </NavLink>
      ))}
    </div>
  ));
  return (
    <div className={'app-shell' + (collapsed ? ' sidebar-collapsed' : '')}>
      <aside className="workspace-sidebar">
        <Link to="/overview" className="brand" aria-label="Academia OS overview">
          <span className="brand-mark"><GraduationCap size={22} strokeWidth={2} /></span>
          {!collapsed && <span className="brand-name"><strong>Academia OS</strong><small>Student workspace</small></span>}
        </Link>
        <nav className="sidebar-navigation" aria-label="Main navigation">{navigation(collapsed)}</nav>
        <button onClick={() => setCollapsed(c => !c)} className="collapse-button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </aside>
      <div className="workspace-content">
        <header className="workspace-bar">
          <button className="icon-button mobile-menu-button" onClick={() => setMobileOpen(o => !o)} aria-label="Toggle navigation" aria-expanded={mobileOpen}>
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <button onClick={() => setPaletteOpen(true)} className="search-trigger">
            <Search size={17} /><span>Search or jump to...</span><kbd>Ctrl K</kbd>
          </button>
          <div className="bar-actions">
            <button onClick={toggleTheme} className="icon-button" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <div className="profile-summary">
              <span className="profile-avatar" aria-hidden="true">{(data.preferences.name || user?.name || 'S').charAt(0).toUpperCase()}</span>
              <span className="profile-label"><strong>{data.preferences.name || user?.name}</strong><small>{user?.role}</small></span>
            </div>
            <button onClick={logout} className="icon-button" aria-label="Log out"><LogOut size={18} /></button>
          </div>
        </header>
        {mobileOpen && <nav className="mobile-navigation" aria-label="Mobile navigation">{navigation(false)}</nav>}
        <main className={'workspace-main page-' + (location.pathname.split('/')[1] || 'overview')}>
          {storageError && <p role="alert" className="notice-danger">Changes cannot be saved. Browser storage may be unavailable or contain an unreadable workspace. Existing stored data has been left untouched.</p>}
          {mode === 'sample' && <p className="notice-warning">Sample workspace · Change back in Student Settings.</p>}
          <AnimatePresence mode="wait">
            <motion.div key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <div className="toast-stack" aria-live="polite">
        <AnimatePresence>{toasts.map(t => <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="toast-item">
          <CheckCircle2 size={17} />{t.message}
        </motion.div>)}</AnimatePresence>
      </div>
    </div>
  );
}
