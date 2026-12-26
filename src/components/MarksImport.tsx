import { useState } from 'react';
import { useWorkspace } from '../workspace';

// CSV columns: subject code or name, grade, internal marks, maximum internal marks.
export default function MarksImport() {
  const { data, update } = useWorkspace();
  const [result, setResult] = useState('');
  const read = async (file?: File) => {
    if (!file) return;
    const rows = new Map((await file.text()).split(/\r?\n/).map((line) => line.split(',').map((c) => c.trim().replace(/^"|"$/g, '')))
      .filter((r) => r.length >= 4).map((r) => [r[0].toLowerCase(), r]));
    let count = 0;
    const subjects = data.subjects.map((s) => {
      const row = rows.get(s.id.toLowerCase()) || rows.get(s.name.toLowerCase());
      if (!row) return s;
      const [, grade, internal, max] = row;
      const i = Number(internal), m = Number(max);
      if (!(grade.toUpperCase() in data.preferences.gradePoints) || !internal || !(m > 0) || !(i >= 0 && i <= m)) return s;
      count++;
      return { ...s, grade: grade.toUpperCase(), internal: i, maxInternal: m };
    });
    update((p) => ({ ...p, subjects }));
    setResult(`Updated ${count} of ${data.subjects.length} subjects.`);
  };
  return (
    <div className="glass mb-4 flex flex-wrap items-center gap-3 p-4 text-sm">
      <label className="btn cursor-pointer">Import marks CSV<input type="file" accept=".csv" className="sr-only" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} /></label>
      <span className="text-slate-500" role="status">{result || 'Columns: subject, grade, internal, maximum'}</span>
    </div>
  );
}
