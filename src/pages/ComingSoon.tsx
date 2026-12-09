import { Sparkles } from 'lucide-react';
import { Card, PageHeader } from '../components/ui';

export default function ComingSoon({ title, description, features }: { title: string; description: string; features: string[] }) {
  return (
    <div>
      <PageHeader title={title} subtitle={description} />
      <Card>
        <div className="mb-4 flex items-center gap-2 text-sm text-violet-500">
          <Sparkles size={16} /> Planned for Phase 2
        </div>
        <p className="mb-3 text-sm text-slate-500">This section is in the project specification and will be built in the next phase. Planned features:</p>
        <ul className="grid gap-2 md:grid-cols-2">
          {features.map((f) => (
            <li key={f} className="rounded-xl bg-slate-100 px-4 py-3 text-sm dark:bg-white/5">{f}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
