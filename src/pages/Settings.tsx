import { useState, type FormEvent } from 'react';
import { Card, PageHeader, SectionTitle } from '../components/ui';
import { Field, NumberField } from '../components/fields';
import { DAYS, QUICK_ACTIONS, WIDGETS, useWorkspace, type Preferences, type Widget } from '../workspace';
import { useStore } from '../store';

export default function Settings() {
  const { mode, setMode } = useWorkspace();
  return <div>
    <PageHeader title="Student settings" subtitle="Configure your academic workspace and preferences." />
    <Card className="mb-4">
      <SectionTitle>Workspace</SectionTitle>
      <p className="mb-3 text-sm">Current workspace · {mode === 'student' ? 'Your records' : 'Sample data'}</p>
      <button className="btn-ghost" onClick={() => setMode(mode === 'student' ? 'sample' : 'student')}>
        {mode === 'student' ? 'Open separate sample workspace' : 'Return to your records'}
      </button>
      <p className="mt-2 text-xs text-slate-500">Switching workspaces keeps both sets of records.</p>
    </Card>
    <PreferencesForm key={mode} />
  </div>;
}
function PreferencesForm() {
  const { data, update } = useWorkspace();
  const { toast, theme, toggleTheme } = useStore();
  const [draft, setDraft] = useState<Preferences>(data.preferences);
  const [grades, setGrades] = useState(Object.entries(draft.gradePoints).map(([name, points]) => name + '=' + points).join(', '));
  const [boundaries, setBoundaries] = useState(Object.entries(draft.gradeBoundaries).map(([name, percent]) => name + '=' + percent).join(', '));
  const [types, setTypes] = useState(draft.assessmentTypes.join(', '));
  const [error, setError] = useState('');
  const change = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setDraft(p => ({ ...p, [key]: value }));
  const move = (widget: Widget, delta: number) => {
    const widgets = [...draft.widgets], i = widgets.indexOf(widget), j = i + delta;
    if (j < 0 || j >= widgets.length) return;
    [widgets[i], widgets[j]] = [widgets[j], widgets[i]];
    change('widgets', widgets);
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const entries = grades.split(',').map(part => part.trim().split('='));
    if (!entries.length || entries.some(([name, n]) => !name?.trim() || n === undefined || !n.trim() || !Number.isFinite(Number(n)) || Number(n) < 0) ||
      new Set(entries.map(([name]) => name.trim())).size !== entries.length) {
      setError('Enter unique grade labels and nonnegative points, such as A=10, B=8, F=0.'); return;
    }
    if (draft.termStart && draft.termEnd && draft.termStart > draft.termEnd) { setError('Term end must follow term start.'); return; }
    const thresholds = boundaries.split(',').map(part => part.trim().split('='));
    if (thresholds.some(([name, n]) => !name?.trim() || n === undefined || !n.trim() || !Number.isFinite(Number(n)) || Number(n) < 0 || Number(n) > 100 || !entries.some(([grade]) => grade.trim() === name.trim()))) {
      setError('Grade boundaries must use your grade labels and percentages from 0 to 100.'); return;
    }
    const assessmentTypes = types.split(',').map(s => s.trim()).filter(Boolean);
    if (!assessmentTypes.length) { setError('Add at least one assessment type.'); return; }
    const preferences = { ...draft, gradePoints: Object.fromEntries(entries.map(([name, n]) => [name.trim(), Number(n)])),
      gradeBoundaries: Object.fromEntries(thresholds.map(([name, n]) => [name.trim(), Number(n)])), assessmentTypes };
    update(p => ({ ...p, preferences }));
    setDraft(preferences); setError(''); toast('Preferences saved');
  };
  const textFields = [
    ['name', 'Student name'], ['institution', 'Institution'], ['program', 'Degree or course'],
    ['semester', 'Semester'], ['academicYear', 'Academic year'], ['termStart', 'Term starts'], ['termEnd', 'Term ends'],
  ] as const;
  return <form onSubmit={save} className="space-y-4">
    <Card>
      <SectionTitle>Academic profile</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2">
        {textFields.map(([key, label]) => <Field key={key} label={label}><input className="input" type={key === 'termStart' || key === 'termEnd' ? 'date' : 'text'} value={draft[key]} onChange={e => change(key, e.target.value)} /></Field>)}
        <NumberField label="Program credits" value={draft.programCredits} max={10000} onChange={n => change('programCredits', n)} />
        <Field label="Grade points by label"><input className="input" value={grades} onChange={e => setGrades(e.target.value)} /></Field>
        <Field label="Minimum percentage by grade"><input className="input" value={boundaries} onChange={e => setBoundaries(e.target.value)} /></Field>
        <Field label="Assessment types, comma separated"><input className="input" value={types} onChange={e => setTypes(e.target.value)} /></Field>
        <NumberField label="Default attendance target (%)" min={1} value={draft.attendanceTarget} onChange={n => change('attendanceTarget', n)} />
        <NumberField label="Internal assessment weight (%)" value={draft.internalWeight} onChange={n => change('internalWeight', n)} />
      </div>
    </Card>
    <Card>
      <SectionTitle>Dashboard and appearance</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Accent"><select className="input" value={draft.accent} onChange={e => change('accent', e.target.value as Preferences['accent'])}>
          {['violet', 'blue', 'teal'].map(v => <option key={v} value={v}>{v === 'violet' ? 'indigo' : v}</option>)}
        </select></Field>
        <Field label="Density"><select className="input" value={draft.density} onChange={e => change('density', e.target.value as Preferences['density'])}>
          <option>comfortable</option><option>compact</option>
        </select></Field>
        <Field label="Landing page"><select className="input" value={draft.defaultPage} onChange={e => change('defaultPage', e.target.value)}>
          <option value="/">Dashboard</option><option value="/planner">Study planner</option><option value="/timetable">Timetable</option><option value="/assignments">Assignments</option>
        </select></Field>
      </div>
      <p className="my-3 text-sm">Dashboard widgets</p>
      {draft.widgets.map((widget, i) => <div key={widget} className="flex items-center gap-2 py-1">
        <label className="flex flex-1 items-center gap-2 capitalize"><input type="checkbox" checked={!draft.hiddenWidgets.includes(widget)} onChange={e => change('hiddenWidgets', e.target.checked ? draft.hiddenWidgets.filter(w => w !== widget) : [...draft.hiddenWidgets, widget])} />{widget}</label>
        <button type="button" className="btn-ghost" disabled={i === 0} onClick={() => move(widget, -1)} aria-label={'Move ' + widget + ' up'}>↑</button>
        <button type="button" className="btn-ghost" disabled={i === WIDGETS.length - 1} onClick={() => move(widget, 1)} aria-label={'Move ' + widget + ' down'}>↓</button>
      </div>)}
      <div className="mt-4">
        <p className="mb-2 text-sm font-medium">Theme</p>
        <div className="flex gap-2" role="group" aria-label="Theme">
          {(['light', 'dark'] as const).map(t => <button key={t} type="button" aria-pressed={theme === t}
            className={theme === t ? 'btn' : 'btn-ghost'} onClick={() => { if (theme !== t) toggleTheme(); }}>
            {t === 'light' ? 'Light' : 'Dark'}
          </button>)}
        </div>
      </div>
      <p className="my-3 text-sm">Dashboard quick actions</p>
      <div className="flex flex-wrap gap-3">{QUICK_ACTIONS.map(path => <label key={path} className="flex gap-1">
        <input type="checkbox" checked={draft.quickActions.includes(path)} onChange={e => change('quickActions', e.target.checked ? [...draft.quickActions, path] : draft.quickActions.filter(p => p !== path))} />{path.slice(1)}
      </label>)}</div>
    </Card>
    <Card>
      <SectionTitle>Study and reminders</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2">
        <NumberField label="Daily study goal (minutes)" min={1} max={1440} value={draft.dailyMinutes} onChange={n => change('dailyMinutes', n)} />
        <NumberField label="Session length (minutes)" min={1} max={240} value={draft.sessionMinutes} onChange={n => change('sessionMinutes', n)} />
        <NumberField label="Break length (minutes)" max={120} value={draft.breakMinutes} onChange={n => change('breakMinutes', n)} />
        <NumberField label="Available study hours per day" min={1} max={24} value={draft.availableHours} onChange={n => change('availableHours', n)} />
        <NumberField label="Reminder lead time (days)" max={30} value={draft.reminderDays} onChange={n => change('reminderDays', n)} />
        <Field label="Copilot explanation style"><select className="input" value={draft.explanation} onChange={e => change('explanation', e.target.value as Preferences['explanation'])}>
          {['beginner', 'concise', 'detailed', 'exam-focused'].map(v => <option key={v}>{v}</option>)}
        </select></Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-3">{DAYS.map(day => <label key={day} className="flex gap-1"><input type="checkbox" checked={draft.studyDays.includes(day)} onChange={e => change('studyDays', e.target.checked ? [...draft.studyDays, day] : draft.studyDays.filter(d => d !== day))} />{day}</label>)}</div>
      <label className="mt-3 flex gap-2"><input type="checkbox" checked={draft.reminders} onChange={e => change('reminders', e.target.checked)} />Show deadline reminders</label>
      <label className="mt-2 flex gap-2"><input type="checkbox" checked={draft.attendanceAlerts} onChange={e => change('attendanceAlerts', e.target.checked)} />Show attendance alerts</label>
    </Card>
    {error && <p role="alert" className="text-rose-500">{error}</p>}
    <button className="btn" type="submit">Save preferences</button>
  </form>;
}
