import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CalendarCheck, Check, CheckCircle2, ShieldAlert, ShieldCheck, Trash2, X } from 'lucide-react';
import { useStore } from '../store';
import { useData } from '../data';
import {
  planRemaining, project, summarize, weeklyTrend, type AttendanceStatus, type AttendanceSummary,
} from '../lib/attendance';
import { formatDate, todayISO } from '../lib/dates';
import { Card, DataGate, DemoBadge, Empty, Field, NeedSubjects, PageHeader, Progress, SectionTitle, Stat } from '../components/ui';

const tooltipStyle = { background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, color: '#e2e8f0' };

const STATUS_STYLE: Record<AttendanceStatus, { label: string; chip: string }> = {
  'no-data': { label: 'No classes yet', chip: 'bg-slate-500/15 text-slate-500' },
  eligible: { label: 'Eligible', chip: 'bg-emerald-500/15 text-emerald-500' },
  condonable: { label: 'Condonation range', chip: 'bg-amber-500/15 text-amber-500' },
  shortage: { label: 'Shortage', chip: 'bg-rose-500/15 text-rose-500' },
};

function guidance(s: AttendanceSummary): string {
  if (s.status === 'no-data') return 'No classes recorded yet.';
  if (s.status === 'eligible') {
    return s.canMissNow === Infinity
      ? 'No minimum requirement applies.'
      : `Meets ${s.threshold}%. You could miss ${s.canMissNow} class${s.canMissNow === 1 ? '' : 'es'} in a row and stay eligible.`;
  }
  const base = s.toReach === null
    ? `${s.threshold}% cannot be reached by attending alone.`
    : `Attend the next ${s.toReach} class${s.toReach === 1 ? '' : 'es'} in a row to reach ${s.threshold}%.`;
  return s.status === 'condonable' ? `Below ${s.threshold}% but within the condonation range (${s.condonation}%+). ${base}` : base;
}

function RulesCard() {
  const { user } = useStore();
  const { actions } = useData();
  const [threshold, setThreshold] = useState('75');
  const [condonation, setCondonation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setThreshold(String(user.attendanceThreshold));
    setCondonation(user.condonationThreshold === null ? '' : String(user.condonationThreshold));
  }, [user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = Number(threshold);
    const c = condonation === '' ? null : Number(condonation);
    if (!(t >= 1 && t <= 100)) return setError('Requirement must be between 1 and 100');
    if (c !== null && !(c >= 1 && c < t)) return setError('Condonation limit must be lower than the requirement');
    setError(null);
    setBusy(true);
    await actions.saveProfile({ attendanceThreshold: t, condonationThreshold: c });
    setBusy(false);
  };

  return (
    <Card>
      <SectionTitle>Institution rules</SectionTitle>
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-4" noValidate>
        <Field label="Minimum attendance %"><input type="number" step="0.5" className="input" value={threshold} onChange={(e) => setThreshold(e.target.value)} /></Field>
        <Field label="Condonation limit % (optional)"><input type="number" step="0.5" className="input" placeholder="e.g. 65" value={condonation} onChange={(e) => setCondonation(e.target.value)} /></Field>
        <div className="flex items-end"><button className="btn" disabled={busy}>Save rules</button></div>
        <p className="self-end text-xs text-slate-500">A subject can override the minimum from My Subjects. Condonation means a shortfall that may be excused (for example with medical proof).</p>
      </form>
      {error && <p role="alert" className="mt-2 text-xs text-rose-500">{error}</p>}
    </Card>
  );
}

export default function Attendance() {
  const { user } = useStore();
  const { subjects, records, slots, actions } = useData();
  const rules = { threshold: user?.attendanceThreshold ?? 75, condonation: user?.condonationThreshold ?? null };

  const [date, setDate] = useState(todayISO());
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [remaining, setRemaining] = useState('10');
  const [plannedAttend, setPlannedAttend] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const selectedId = subjectId !== null && subjects.some((s) => s.id === subjectId) ? subjectId : subjects[0]?.id ?? null;
  const selected = subjects.find((s) => s.id === selectedId);

  const summaries = useMemo(
    () => new Map(subjects.map((s) => [s.id, summarize(s, records, rules)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subjects, records, rules.threshold, rules.condonation],
  );

  const overall = useMemo(() => {
    let a = 0; let t = 0;
    summaries.forEach((s) => { a += s.attended; t += s.total; });
    return { pct: t > 0 ? (a / t) * 100 : null, attended: a, total: t };
  }, [summaries]);
  const shortage = [...summaries.values()].filter((s) => s.status === 'shortage').length;
  const eligible = [...summaries.values()].filter((s) => s.status === 'eligible').length;

  const mark = async (id: number, status: 'present' | 'absent') => {
    setBusyKey(`${id}-${status}`);
    await actions.markAttendance(id, date, status);
    setBusyKey(null);
  };

  const sel = selected ? summaries.get(selected.id) : undefined;
  const remainingN = Math.max(0, Math.floor(Number(remaining) || 0));
  const plan = sel ? planRemaining(sel.attended, sel.total, sel.threshold, remainingN) : null;
  const plannedAttendN = plannedAttend === '' ? remainingN : Math.min(remainingN, Math.max(0, Math.floor(Number(plannedAttend) || 0)));
  const projected = sel ? project(sel.attended, sel.total, remainingN, plannedAttendN) : null;

  const trend = useMemo(() => {
    if (!selected) return [];
    return weeklyTrend(selected.baseAttended, selected.baseTotal, records.filter((r) => r.subjectId === selected.id));
  }, [selected, records]);

  const recent = useMemo(
    () => [...records].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 12),
    [records],
  );
  const todayClasses = slots.filter((s) => s.day === ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${date}T12:00:00`).getDay()]);
  const scheduledIds = new Set(todayClasses.map((s) => s.subjectId));

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Track classes, check eligibility and plan how many you can miss">
        <DemoBadge />
      </PageHeader>
      <DataGate>
        {subjects.length === 0 ? <NeedSubjects what="mark attendance and see your eligibility" /> : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
              <Stat label="Overall attendance" value={overall.pct === null ? '–' : `${overall.pct.toFixed(1)}%`} hint={overall.total ? `${overall.attended} of ${overall.total} classes` : 'No classes recorded'} icon={CalendarCheck} accent="#3b82f6" />
              <Stat label="Subjects eligible" value={`${eligible}/${subjects.length}`} hint={`Minimum ${rules.threshold}%`} icon={ShieldCheck} accent="#10b981" />
              <Stat label="In shortage" value={String(shortage)} hint={shortage ? 'Needs attention' : 'None'} icon={ShieldAlert} accent={shortage ? '#f43f5e' : '#10b981'} />
            </div>

            <RulesCard />

            <Card>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <SectionTitle>Mark attendance</SectionTitle>
                <div className="w-44">
                  <Field label="Date"><input type="date" className="input" max={todayISO()} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
                </div>
              </div>
              <p className="mb-3 text-xs text-slate-500">
                Each tap records one class. For a double period, tap twice. Classes scheduled on this day are listed first.
              </p>
              <div className="space-y-2">
                {[...subjects].sort((a, b) => Number(scheduledIds.has(b.id)) - Number(scheduledIds.has(a.id))).map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
                    <span className="h-8 w-1 rounded-full" style={{ background: s.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{s.name}</p>
                      <p className="text-xs text-slate-500">
                        {s.code}{scheduledIds.has(s.id) ? ' · scheduled this day' : ''}
                        {' · '}{records.filter((r) => r.subjectId === s.id && r.date === date).length} recorded on {formatDate(date)}
                      </p>
                    </div>
                    <button className="btn-ghost !border-emerald-500/40 !text-emerald-600 dark:!text-emerald-400" disabled={busyKey !== null} onClick={() => void mark(s.id, 'present')} aria-label={`Mark ${s.code} present`}>
                      <Check size={14} /> Present
                    </button>
                    <button className="btn-ghost !border-rose-500/40 !text-rose-500" disabled={busyKey !== null} onClick={() => void mark(s.id, 'absent')} aria-label={`Mark ${s.code} absent`}>
                      <X size={14} /> Absent
                    </button>
                  </div>
                ))}
              </div>
            </Card>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {subjects.map((s) => {
                const sum = summaries.get(s.id)!;
                const st = STATUS_STYLE[sum.status];
                return (
                  <Card key={s.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{s.name}</p>
                        <p className="text-xs text-slate-500">{sum.attended} of {sum.total} classes attended</p>
                      </div>
                      <span className={`chip shrink-0 ${st.chip}`}>{sum.pct === null ? '–' : `${sum.pct.toFixed(1)}%`}</span>
                    </div>
                    <div className="mt-4"><Progress value={sum.pct ?? 0} color={sum.status === 'shortage' ? '#f43f5e' : sum.status === 'condonable' ? '#f59e0b' : s.color} /></div>
                    <p className="mt-3 flex items-center gap-1.5 text-xs font-medium">
                      <span className={`chip ${st.chip}`}>{st.label}</span>
                      <span className="text-slate-500">requires {sum.threshold}%</span>
                    </p>
                    <p className="mt-2 text-xs text-slate-500">{guidance(sum)}</p>
                    <button onClick={() => setSubjectId(s.id)} className="mt-3 text-xs text-violet-500 hover:underline">Plan and trend for this subject</button>
                  </Card>
                );
              })}
            </div>

            {selected && sel && plan && (
              <div className="grid gap-4 xl:grid-cols-2">
                <Card>
                  <SectionTitle>Attendance planner</SectionTitle>
                  <div className="grid gap-3 md:grid-cols-3">
                    <Field label="Subject">
                      <select className="input" value={selected.id} onChange={(e) => setSubjectId(Number(e.target.value))}>
                        {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
                      </select>
                    </Field>
                    <Field label="Classes still to be held"><input type="number" min={0} className="input" value={remaining} onChange={(e) => setRemaining(e.target.value)} /></Field>
                    <Field label="Of those, I will attend"><input type="number" min={0} className="input" placeholder={String(remainingN)} value={plannedAttend} onChange={(e) => setPlannedAttend(e.target.value)} /></Field>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="rounded-xl bg-slate-100 p-4 dark:bg-white/5">
                      <p className="text-xs uppercase tracking-wider text-slate-500">Projection (estimate, not a record)</p>
                      <p className="mt-1 text-2xl font-semibold">{projected === null ? '–' : `${projected.toFixed(1)}%`}</p>
                      <p className="text-xs text-slate-500">
                        Current {sel.pct === null ? '–' : `${sel.pct.toFixed(1)}%`} + attending {plannedAttendN} of {remainingN} future classes.
                      </p>
                    </div>
                    <div className={`rounded-xl p-4 ${plan.noClasses ? 'bg-slate-500/10' : plan.reachable ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}>
                      <p className={`flex items-start gap-2 text-sm ${plan.noClasses ? 'text-slate-500' : plan.reachable ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                        {plan.reachable ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
                        {plan.noClasses
                          ? 'No classes have been held and none are remaining, so there is nothing to calculate. Enter the classes still to be held.'
                          : plan.reachable
                            ? `To finish at or above ${sel.threshold}%: attend at least ${plan.minAttend} of the ${plan.remaining} remaining classes. You can miss up to ${plan.maxMiss}.`
                            : `${sel.threshold}% cannot be reached with ${plan.remaining} classes left, even if you attend every one (best case ${project(sel.attended, sel.total, plan.remaining, plan.remaining)?.toFixed(1)}%).`}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] text-slate-500">Calculated from the counts you entered. Confirm against your institution's official records.</p>
                </Card>

                <Card>
                  <SectionTitle>Trend: {selected.code}</SectionTitle>
                  {trend.length < 2 ? (
                    <Empty text="A trend needs attendance recorded in at least one week. Mark classes above to build it." />
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trend}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                          <XAxis dataKey="label" stroke="#64748b" fontSize={12} />
                          <YAxis domain={[0, 100]} stroke="#64748b" fontSize={12} unit="%" />
                          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v.toFixed(1)}%`, 'Cumulative']} />
                          <ReferenceLine y={sel.threshold} stroke="#f43f5e" strokeDasharray="4 4" label={{ value: `${sel.threshold}%`, fill: '#f43f5e', fontSize: 11, position: 'insideTopRight' }} />
                          <Line type="monotone" dataKey="pct" stroke={selected.color} strokeWidth={2.5} dot />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <p className="mt-2 text-xs text-slate-500">Cumulative attendance at the end of each week. Historical records only, no forecasting.</p>
                </Card>
              </div>
            )}

            <Card>
              <SectionTitle>Recent records</SectionTitle>
              {recent.length === 0 ? <Empty text="No individual records yet. Marks you add above appear here and can be undone." /> : (
                <div className="space-y-1">
                  {recent.map((r) => {
                    const s = subjects.find((x) => x.id === r.subjectId);
                    return (
                      <div key={r.id} className="flex items-center gap-3 rounded-lg p-2 text-sm hover:bg-slate-100 dark:hover:bg-white/5">
                        <span className={`chip ${r.status === 'present' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}`}>{r.status}</span>
                        <span className="flex-1 truncate">{s?.code} · {s?.name}</span>
                        <span className="text-xs text-slate-500">{formatDate(r.date)}</span>
                        <button onClick={() => void actions.removeRecord(r.id)} className="text-slate-400 hover:text-rose-500" aria-label="Delete record"><Trash2 size={14} /></button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        )}
      </DataGate>
    </div>
  );
}
