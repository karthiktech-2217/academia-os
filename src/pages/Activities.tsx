import { useState } from 'react';
import { Card, Empty, PageHeader, SectionTitle } from '../components/ui';
import { Field } from '../components/fields';
import { uid, useWorkspace, type Activity } from '../workspace';
export default function Activities({ kind }: { kind: Activity['kind'] }) {
  const { data, update } = useWorkspace();
  const fresh = (): Activity => ({ id: '', kind, title: '', date: '', notes: '', status: 'planned' });
  const [draft, setDraft] = useState<Activity>(fresh);
  const rows = data.activities.filter(a => a.kind === kind).sort((a, b) => a.date.localeCompare(b.date));
  return <div>
    <PageHeader title={kind === 'placement' ? 'Placement tracker' : 'Campus activities'} subtitle="Keep your own opportunities, dates and notes in one place." />
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <SectionTitle>Entries</SectionTitle>
        {!rows.length && <Empty text="Add your first entry using the form." />}
        {rows.map(a => <div key={a.id} className="flex items-start justify-between gap-3 border-t border-slate-200 py-3 dark:border-white/10">
          <div><p className="font-medium">{a.title}</p><p className="text-xs text-slate-500">{a.date || 'No date'} · {a.status}</p><p className="text-sm">{a.notes}</p></div>
          <div className="flex gap-2"><button className="btn-ghost" onClick={() => setDraft(a)}>Edit</button>
            <button className="text-rose-500" onClick={() => { if (window.confirm('Delete this entry?')) {
              update(p => ({ ...p, activities: p.activities.filter(x => x.id !== a.id) }));
              if (draft.id === a.id) setDraft(fresh());
            } }}>Delete</button>
          </div>
        </div>)}
      </Card>
      <Card>
        <SectionTitle>{draft.id ? 'Edit entry' : 'Add entry'}</SectionTitle>
        <form className="space-y-3" onSubmit={e => {
          e.preventDefault();
          if (!draft.title.trim()) return;
          const entry = { ...draft, title: draft.title.trim(), id: draft.id || uid() };
          update(p => ({ ...p, activities: draft.id ? p.activities.map(a => a.id === draft.id ? entry : a) : [...p.activities, entry] }));
          setDraft(fresh());
        }}>
          <Field label="Title"><input required className="input" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></Field>
          <Field label="Date"><input type="date" className="input" value={draft.date} onChange={e => setDraft({ ...draft, date: e.target.value })} /></Field>
          <Field label="Status"><select className="input" value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as Activity['status'] })}>
            <option>planned</option><option>in progress</option><option>complete</option>
          </select></Field>
          <Field label="Notes"><textarea className="input" value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} /></Field>
          <button className="btn" type="submit">Save entry</button>
          {draft.id && <button className="btn-ghost ml-2" type="button" onClick={() => setDraft(fresh())}>Cancel</button>}
        </form>
      </Card>
    </div>
  </div>;
}
