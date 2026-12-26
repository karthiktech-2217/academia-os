import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, FileText, Loader2, Send, Sparkles, Trash2, Upload, User as UserIcon } from 'lucide-react';
import { useStore } from '../store';
import { attendancePct, daysUntil } from '../lib/calc';
import { latestTranscript, latestMarkedSemester, subjectMarkPercent } from '../lib/transcript';
import { copilotFetch, readCopilotJson, clipUtf8 } from '../lib/copilot-client';
import { useWorkspace, type Workspace } from '../workspace';
import { Card, PageHeader } from '../components/ui';

interface Source { name: string; page: number | null }
interface Msg { role: 'user' | 'assistant'; text: string; sources?: Source[] }
interface ChatResponse { text?: string; sources?: Source[]; error?: string }
interface StudyDocument { id: string; name: string; uploadedAt: string; chunks: number; subjectId?: string }
interface DocumentResponse { documents?: StudyDocument[]; document?: StudyDocument; error?: string }
const SUGGESTIONS = [
  'Which subject needs the most attention this week?',
  'Make a 3-day revision plan for my upcoming exams.',
  'Show my recorded academic results.',
];

function buildContext(data: Workspace, subjectId: string): string {
  const marks = latestTranscript(data.transcript, data.semesters);
  const subjects = subjectId ? data.subjects.filter(s => s.id === subjectId) : data.subjects;
  const latest = latestMarkedSemester(data.transcript, data.semesters);
  const subjectLines = subjects.map((s) =>
    `- ${s.id} ${s.name}: grade ${s.grade}, ${s.credits} credits, attendance ${s.attended}/${s.total} (${attendancePct(s.attended, s.total).toFixed(1)}%)`,
  ).join('\n');
  const pending = data.assignments.filter((a) => !a.done && (!subjectId || a.subjectId === subjectId))
    .map((a) => `- ${a.title} (${a.subjectId}), due ${a.due}, weight ${a.weight}%, about ${Math.ceil(daysUntil(a.due))} days left`)
    .join('\n');
  return [
    'You are the ACADEMIA OS AI Study Copilot, an academic assistant for one student.',
    'Be accurate, concise and encouraging. If you are unsure, say so. Do not invent grades, dates or institutional rules.',
    'Explanation preference: ' + data.preferences.explanation,
    'Only use the recorded data below. Say when records are missing.',
    'Recorded SGPA: ' + (marks?.sgpa ?? 'not entered'),
    'Recorded yearly CGPA: ' + (marks?.yearCgpa ?? 'not entered'),
    'Upcoming exams: ' + data.exams.filter(e => !subjectId || e.subjectId === subjectId).map(e => e.title + ' ' + e.date + ' (' + e.subjectId + ')').join('; '),
    'Study goals: ' + data.goals.map(g => g.title + ' ' + g.targetMinutes + ' minutes').join('; '),
    'Latest marked semester: ' + (latest?.semester ?? 'not recorded'),
    ...(latest?.rows.filter(r => !subjectId || r.code.toUpperCase() === subjectId.toUpperCase()).map(r =>
      r.code + ' ' + r.subject + ': IA-1 ' + (r.ia1 ?? '—') + '/' + r.ia1Max + ', IA-2 ' + (r.ia2 ?? '—') + '/' + r.ia2Max +
      ', SEE ' + (r.see ?? '—') + '/' + r.seeMax + ', combined ' + (subjectMarkPercent(r, data.preferences.internalWeight)?.toFixed(1) ?? 'incomplete') + '%') ?? []),
    'Subjects:', subjectLines, 'Pending assignments:', pending || '- none',
  ].join('\n').slice(0, 12000);
}

async function askCopilot(history: Msg[], systemText: string, documentId: string | null): Promise<ChatResponse> {
  const messages = [];
  let remaining = 28000;
  for (const { role, text } of [...history].reverse().slice(0, 20)) {
    if (remaining <= 0) break;
    const content = clipUtf8(text, Math.min(8000, remaining));
    messages.unshift({ role, content }); remaining -= new TextEncoder().encode(content).length;
  }
  const response = await copilotFetch('/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemInstruction: clipUtf8(systemText, 10000), messages, documentId }),
  });
  const data = await readCopilotJson<ChatResponse>(response);
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`);
  return data;
}

export default function Copilot() {
  const { data: workspace } = useWorkspace();
  const [contextSubject, setContextSubject] = useState('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [uploadSubject, setUploadSubject] = useState('');
  const [libraryFilter, setLibraryFilter] = useState('');
  const [editingDocument, setEditingDocument] = useState<StudyDocument | null>(null);
  const visibleDocuments = documents.filter(document => !libraryFilter || (libraryFilter === '__none__' ? !document.subjectId : document.subjectId === libraryFilter));
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const refreshDocuments = async () => {
    try {
      const response = await copilotFetch('/api/knowledge/documents');
      const data = await readCopilotJson<DocumentResponse>(response);
      if (!response.ok) throw new Error(data.error || 'Could not load study library.');
      const loaded = data.documents || [];
      setDocuments(loaded);
      setSelectedId(current => loaded.some(document => document.id === current)
        ? current : [...loaded].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))[0]?.id ?? null);
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : 'Could not load study library.');
    }
  };

  useEffect(() => { void refreshDocuments(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);

  const uploadFile = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setLibraryError(null);
    try {
      const response = await copilotFetch(`/api/knowledge/documents?name=${encodeURIComponent(file.name)}&subjectId=${encodeURIComponent(uploadSubject)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file,
      });
      const data = await readCopilotJson<DocumentResponse>(response);
      if (!response.ok) throw new Error(data.error || `Upload failed (${response.status})`);
      if (data.document) setSelectedId(data.document.id);
      await refreshDocuments();
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : 'Could not upload file.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const saveDocument = async () => {
    if (!editingDocument) return;
    try {
      const response = await copilotFetch('/api/knowledge/documents/' + encodeURIComponent(editingDocument.id), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editingDocument),
      });
      const result = await readCopilotJson<DocumentResponse>(response);
      if (!response.ok) throw new Error(result.error || 'Could not update document.');
      setEditingDocument(null); await refreshDocuments();
    } catch (err) { setLibraryError(err instanceof Error ? err.message : 'Could not update document.'); }
  };

  const removeDocument = async (document: StudyDocument) => {
    setLibraryError(null);
    try {
      const response = await copilotFetch(`/api/knowledge/documents/${encodeURIComponent(document.id)}`, { method: 'DELETE' });
      const data = await readCopilotJson<DocumentResponse>(response);
      if (!response.ok) throw new Error(data.error || 'Could not delete document.');
      const remaining = documents.filter(item => item.id !== document.id);
      setDocuments(remaining);
      setSelectedId(current => current === document.id ? remaining[0]?.id ?? null : current);
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : 'Could not delete document.');
    }
  };

  const send = async (text: string, documentId = selectedId) => {
    const question = text.trim();
    if (!question || busy) return;
    const next: Msg[] = [...messages, { role: 'user', text: question }];
    setMessages(next); setInput(''); setBusy(true); setError(null);
    try {
      const reply = await askCopilot(next.slice(-39), buildContext(workspace, contextSubject), documentId);
      setMessages([...next, { role: 'assistant', text: reply.text || 'The Copilot returned an empty response.', sources: reply.sources }]);
    } catch (err) {
      setMessages(messages); setInput(question);
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally { setBusy(false); }
  };

  const summarize = async () => {
    if (!selectedId || busy) return;
    const next: Msg[] = [...messages, { role: 'user', text: 'Summarize the selected document.' }];
    setMessages(next); setBusy(true); setError(null);
    try {
      const response = await copilotFetch('/api/knowledge/documents/' + encodeURIComponent(selectedId) + '/summary', { method: 'POST' });
      const result = await readCopilotJson<ChatResponse>(response);
      if (!response.ok || !result.text) throw new Error(result.error || 'Could not summarize the document.');
      setMessages([...next, { role: 'assistant', text: result.text, sources: result.sources }]);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not summarize the document.'); }
    finally { setBusy(false); }
  };

  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(input); };

  return (
    <div>
      <PageHeader title="AI Study Copilot" subtitle="Answers use your academic context and uploaded study materials" />

      <div className="copilot-layout">
      <Card className="mb-5">
        <div id="study-library" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 font-semibold"><FileText size={17} className="text-violet-600" /> Study library</h2>
            <p className="mt-1 text-xs text-slate-500">Add PDF, TXT, Markdown or photo (PNG, JPG) notes for the Copilot to search.</p>
          </div>
          <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.png,.jpg,.jpeg,application/pdf,text/plain,text/markdown,image/png,image/jpeg" className="hidden" onChange={(e) => void uploadFile(e.target.files?.[0])} />
          <button type="button" className="btn-ghost inline-flex items-center gap-2 text-sm disabled:opacity-50" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            {uploading ? 'Indexing…' : 'Add study material'}
          </button>
        </div>
        {libraryError && <p className="mt-3 text-xs text-rose-500">{libraryError}</p>}
        <label className="mt-3 block text-xs text-slate-500">Organize new uploads by subject
          <select className="input mt-1" value={uploadSubject} onChange={e => setUploadSubject(e.target.value)}>
            <option value="">Uncategorized</option>{workspace.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        {documents.length > 0 && <label className="mt-3 block text-xs text-slate-500">Filter library
          <select className="input mt-1" value={libraryFilter} onChange={e => setLibraryFilter(e.target.value)}>
            <option value="">All subjects</option><option value="__none__">Uncategorized</option>
            {workspace.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>}
        {visibleDocuments.length > 0 ? (
          <ul className="mt-4 divide-y divide-slate-200 dark:divide-white/10">
            {visibleDocuments.map((document) => (
              <li key={document.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <button type="button" className={`min-w-0 truncate text-left ${selectedId === document.id ? 'font-semibold text-violet-600' : ''}`} onClick={() => setSelectedId(document.id)} aria-pressed={selectedId === document.id}>
                  {document.name} <span className="text-xs text-slate-500">· {workspace.subjects.find(s => s.id === document.subjectId)?.name || 'Uncategorized'} · {document.chunks} searchable sections</span>
                </button>
                <span className="flex items-center gap-1">
                  <button type="button" className="btn-ghost !px-2" onClick={() => setEditingDocument(document)}>Edit</button>
                  <button type="button" title={`Remove ${document.name}`} aria-label={`Remove ${document.name}`} className="btn-ghost !p-2 text-slate-500 hover:text-rose-500" onClick={() => { if (window.confirm('Remove this study document?')) void removeDocument(document); }}><Trash2 size={15} /></button>
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-4 text-xs text-slate-500">{documents.length ? 'No documents match this filter.' : 'No study materials added yet.'}</p>}
        {editingDocument && <div className="mt-3 space-y-2">
          <label className="block text-xs">Document name<input className="input" value={editingDocument.name} onChange={e => setEditingDocument({ ...editingDocument, name: e.target.value })} /></label>
          <label className="block text-xs">Subject<select className="input" value={editingDocument.subjectId || ''} onChange={e => setEditingDocument({ ...editingDocument, subjectId: e.target.value })}>
            <option value="">Uncategorized</option>{workspace.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></label>
          <button className="btn" onClick={() => void saveDocument()}>Save document</button>
          <button className="btn-ghost ml-2" onClick={() => setEditingDocument(null)}>Cancel</button>
        </div>}
        {selectedId && <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Selected · {documents.find(d => d.id === selectedId)?.name}</span>
          <button type="button" className="btn-ghost text-xs" onClick={() => setSelectedId(null)}>General chat</button>
          <button type="button" className="btn-ghost text-xs" disabled={busy} onClick={() => void summarize()}>Summarize selected document</button>
          <button type="button" className="btn-ghost text-xs" disabled={busy} onClick={() => void send('Create five revision questions with answers from the selected document.')}>Practice questions</button>
          <button type="button" className="btn-ghost text-xs" disabled={busy} onClick={() => void send('Create revision notes and key points from the selected document.')}>Revision notes</button>
          <button type="button" className="btn-ghost text-xs" disabled={busy} onClick={() => void send('Make flashcards from the selected document. Give a question and answer for each.')}>Flashcards</button>
        </div>}
        <p className="mt-3 text-[11px] text-slate-500">Select a document to ask about it. Excerpts are sent to Groq for answers. Summarizing long documents may use multiple AI requests. Avoid confidential student records.</p>
      </Card>

      <Card className="copilot-chat flex h-[58vh] flex-col !p-0">
        <div className="chat-header"><h2 className="section-title">Study conversation</h2></div>
        <label className="px-4 pt-3 text-xs text-slate-500">Academic context
          <select className="input mt-1" value={contextSubject} onChange={e => setContextSubject(e.target.value)}>
            <option value="">All subjects</option>{workspace.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="grid h-full place-items-center text-center">
              <div>
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-800 to-violet-800 text-white"><Sparkles size={20} /></div>
                <p className="font-medium">How can I help with your studies?</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => <button key={s} onClick={() => void send(s)} className="btn-ghost text-xs disabled:opacity-40">{s}</button>)}
                </div>
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}>
              {m.role === 'assistant' && <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-600 text-white"><Bot size={15} /></div>}
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${m.role === 'user' ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-white/5'}`}>
                {m.text}
                {m.sources && m.sources.length > 0 && <p className="mt-3 border-t border-slate-300/70 pt-2 text-xs text-slate-500">Sources: {[...new Set(m.sources.map((source) => source.page ? `${source.name}, p. ${source.page}` : source.name))].join(' · ')}</p>}
              </div>
              {m.role === 'user' && <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-200 dark:bg-white/10"><UserIcon size={15} /></div>}
            </div>
          ))}
          {busy && <p className="text-xs text-slate-500">Searching your study library and thinking…</p>}
          {error && <p className="text-xs text-rose-500">Error: {error}</p>}
          <div ref={endRef} />
        </div>
        <form onSubmit={onSubmit} className="flex gap-2 border-t border-slate-200 p-4 dark:border-white/10">
          <input className="input" maxLength={8000} placeholder={selectedId ? "Ask about the selected document…" : "Ask about your subjects, deadlines or notes…"} value={input} disabled={busy} onChange={(e) => setInput(e.target.value)} />
          <button type="submit" className="btn !px-4" disabled={busy || !input.trim()} aria-label="Send"><Send size={15} /></button>
        </form>
      </Card>
      </div>
    </div>
  );
}
