import { useEffect } from 'react';
import { useStore } from '../store';
import { useWorkspace } from '../workspace';
import { useClasses } from '../lib/classroom';

// Copies official class data into the student's workspace, so the dashboard,
// analytics, planner, reminders and Copilot all use the same numbers.
function Sync() {
  const { classes } = useClasses();
  const { data, mode, update } = useWorkspace();
  useEffect(() => {
    if (!classes || mode !== 'student') return;
    const subjects = [...data.subjects], assignments = [...data.assignments];
    for (const c of classes) {
      const id = 'cls-' + c.id;
      const i = subjects.findIndex((s) => s.id === id);
      const official = { id, name: `${c.name} (${c.code})`, total: c.sessions.length, attended: c.sessions.filter((s) => s.present).length };
      if (i < 0) subjects.push({ credits: 3, grade: '', internal: 0, maxInternal: 50, color: '#8b5cf6', ...official } as any);
      else subjects[i] = { ...subjects[i], ...official };
      for (const w of c.work) {
        const wid = 'cw-' + w.id;
        const j = assignments.findIndex((a) => a.id === wid);
        const fields = { id: wid, title: w.title, subjectId: id, due: w.due };
        if (j < 0) assignments.push({ weight: 0, done: false, priority: 'normal', subtasks: [], reminderDays: data.preferences.reminderDays, ...fields });
        else assignments[j] = { ...assignments[j], ...fields };
      }
    }
    if (JSON.stringify([subjects, assignments]) !== JSON.stringify([data.subjects, data.assignments]))
      update((p) => ({ ...p, subjects, assignments }));
  }, [classes, data, mode]);
  return null;
}
export default function ClassSync() {
  return useStore().user?.role === 'student' ? <Sync /> : null;
}
