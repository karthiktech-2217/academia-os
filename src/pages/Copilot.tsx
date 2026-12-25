import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, FileText, Loader2, Send, Sparkles, Trash2, Upload, User as UserIcon } from 'lucide-react';
import { useStore } from '../store';
import { ASSIGNMENTS, SUBJECTS } from '../data/demo';
import { attendancePct, daysUntil, sgpa } from '../lib/calc';
import { Card, PageHeader } from '../components/ui';

interface Source { name: string; page: number | null }
interface Msg { role: 'user' | 'assistant'; text: string; sources?: Source[] }
interface ChatResponse { text?: string; sources?: Source[]; error?: string }
interface StudyDocument { id: string; name: string; uploadedAt: string; chunks: number }
interface DocumentResponse { documents?: StudyDocument[]; document?: StudyDocument; error?: string }
const SUGGESTIONS = [
  'Which subject needs the most attention this week?',
  'Make a 3-day revision plan for my upcoming exams.',
  'Explain how SGPA is calculated.',
];

function buildContext(submittedIds: string[]): string {
  const subjectLines = SUBJECTS.map((s) =>
    `- ${s.id} ${s.name}: grade ${s.grade}, ${s.credits} credits, internal ${s.internal}/${s.maxInternal}, attendance ${s.attended}/${s.total} (${attendancePct(s.attended, s.total).toFixed(1)}%)`,
  ).join('\n');
  const pending = ASSIGNMENTS.filter((a) => !submittedIds.includes(a.id))
    .map((a) => `- ${a.title} (${a.subjectId}), due ${a.due}, weight ${a.weight}%, about ${Math.ceil(daysUntil(a.due))} days left`)
    .join('\n');
  return [
    'You are the ACADEMIA OS AI Study Copilot, an academic assistant for one student.',
    'Be accurate, concise and encouraging. If you are unsure, say so. Do not invent grades, dates or institutional rules.',
    'The data below is demo data from a prototype.',
    `Current SGPA (calculated): ${sgpa(SUBJECTS).toFixed(2)}`,
    'Subjects:', subjectLines, 'Pending assignments:', pending || '- none',
  ].join('\n');
}

async function askCopilot(history: Msg[], systemText: string, documentId: string | null): Promise<ChatResponse> {
  const messages = history.map(({ role, text }) => ({ role, content: text }));
  const response = await fetch('/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemInstruction: systemText, messages, documentId }),
  });
  const data = (await response.json()) as ChatResponse;
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`);
  return data;
}

export default function Copilot() {
  const { submitted } = useStore();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const refreshDocuments = async () => {
    try {
      const response = await fetch('/api/knowledge/documents');
      const data = (await response.json()) as DocumentResponse;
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
      const response = await fetch(`/api/knowledge/documents?name=${encodeURIComponent(file.name)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file,
      });
      const data = (await response.json()) as DocumentResponse;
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

  const removeDocument = async (document: StudyDocument) => {
    setLibraryError(null);
    try {
      const response = await fetch(`/api/knowledge/documents/${encodeURIComponent(document.id)}`, { method: 'DELETE' });
      const data = (await response.json()) as DocumentResponse;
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
      const reply = await askCopilot(next.slice(-39), buildContext(submitted), documentId);
      setMessages([...next, { role: 'assistant', text: reply.text || 'The Copilot returned an empty response.', sources: reply.sources }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally { setBusy(false); }
  };

  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(input); };

  return (
    <div>
      <PageHeader title="AI Study Copilot" subtitle="Answers use your academic context and uploaded study materials" />

      <Card className="mb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 font-semibold"><FileText size={17} className="text-violet-600" /> Study library</h2>
            <p className="mt-1 text-xs text-slate-500">Add PDF, TXT or Markdown notes for the Copilot to search.</p>
          </div>
          <input ref={fileRef} type="file" accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" className="hidden" onChange={(e) => void uploadFile(e.target.files?.[0])} />
          <button type="button" className="btn-ghost inline-flex items-center gap-2 text-sm disabled:opacity-50" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            {uploading ? 'Indexing…' : 'Add study material'}
          </button>
        </div>
        {libraryError && <p className="mt-3 text-xs text-rose-500">{libraryError}</p>}
        {documents.length > 0 ? (
          <ul className="mt-4 divide-y divide-slate-200 dark:divide-white/10">
            {documents.map((document) => (
              <li key={document.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <button type="button" className={`min-w-0 truncate text-left ${selectedId === document.id ? 'font-semibold text-violet-600' : ''}`} onClick={() => setSelectedId(document.id)} aria-pressed={selectedId === document.id}>
                  {document.name} <span className="text-xs text-slate-500">· {document.chunks} searchable sections</span>
                </button>
                <button type="button" title={`Remove ${document.name}`} aria-label={`Remove ${document.name}`} className="btn-ghost !p-2 text-slate-500 hover:text-rose-500" onClick={() => void removeDocument(document)}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-4 text-xs text-slate-500">No study materials added yet.</p>}
        {selectedId && <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Document selected</span>
          <button type="button" className="btn-ghost text-xs" onClick={() => setSelectedId(null)}>General chat</button>
          <button type="button" className="btn-ghost text-xs" disabled={busy} onClick={() => void send('Summarize the selected document. Include an overview and key points.')}>Summarize selected document</button>
          <button type="button" className="btn-ghost text-xs" disabled={busy} onClick={() => void send('Create five revision questions with answers from the selected document.')}>Practice questions</button>
        </div>}
        <p className="mt-3 text-[11px] text-slate-500">Select a document to ask about it. Relevant excerpts are sent to Groq for answers. Avoid confidential student records.</p>
      </Card>

      <Card className="flex h-[58vh] flex-col !p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="grid h-full place-items-center text-center">
              <div>
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white"><Sparkles size={20} /></div>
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
          <input className="input" placeholder={selectedId ? "Ask about the selected document…" : "Ask about your subjects, deadlines or notes…"} value={input} disabled={busy} onChange={(e) => setInput(e.target.value)} />
          <button type="submit" className="btn !px-4" disabled={busy || !input.trim()} aria-label="Send"><Send size={15} /></button>
        </form>
      </Card>
    </div>
  );
}
