import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Bot, Send, Sparkles, User as UserIcon } from 'lucide-react';
import { useStore } from '../store';
import { ASSIGNMENTS, SUBJECTS } from '../data/demo';
import { attendancePct, daysUntil, sgpa } from '../lib/calc';
import { Card, PageHeader } from '../components/ui';

interface Msg { role: 'user' | 'assistant'; text: string }
interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  error?: { message: string };
}

const MODEL = 'gemini-3.8-flash';
const SUGGESTIONS = [
  'Which subject needs the most attention this week?',
  'Make a 3-day revision plan for my upcoming exams.',
  'Explain how SGPA is calculated.',
];

function buildContext(submittedIds: string[]): string {
  const subjectLines = SUBJECTS.map((s) =>
    `- ${s.id} ${s.name}: grade ${s.grade}, ${s.credits} credits, internal ${s.internal}/${s.maxInternal}, attendance ${s.attended}/${s.total} (${attendancePct(s.attended, s.total).toFixed(1)}%)`,
  ).join('\n');
  const pending = ASSIGNMENTS
    .filter((a) => !submittedIds.includes(a.id))
    .map((a) => `- ${a.title} (${a.subjectId}), due ${a.due}, weight ${a.weight}%, about ${Math.ceil(daysUntil(a.due))} days left`)
    .join('\n');
  return [
    'You are the ACADEMIA OS AI Study Copilot, an academic assistant for one student.',
    'Be accurate, concise and encouraging. If you are unsure, say so. Do not invent grades, dates or institutional rules.',
    'The data below is demo data from a prototype.',
    `Current SGPA (calculated): ${sgpa(SUBJECTS).toFixed(2)}`,
    'Subjects:',
    subjectLines,
    'Pending assignments:',
    pending || '- none',
  ].join('\n');
}

async function askGemini(apiKey: string, history: Msg[], systemText: string): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: history.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
      }),
    },
  );
  const data = (await res.json()) as GeminiResponse;
  if (!res.ok) throw new Error(data.error?.message ?? `Request failed (${res.status})`);
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? 'The model returned an empty response.';
}

export default function Copilot() {
  const { submitted } = useStore();
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy || !apiKey) return;
    const next: Msg[] = [...messages, { role: 'user', text: question }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setError(null);
    try {
      const reply = await askGemini(apiKey, next, buildContext(submitted));
      setMessages([...next, { role: 'assistant', text: reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  return (
    <div>
      <PageHeader title="AI Study Copilot" subtitle="Answers use your subjects, attendance and pending assignments as context" />

      {!apiKey && (
        <div className="mb-4 flex items-start gap-3 rounded-xl bg-amber-400/10 p-4 text-sm text-amber-600 dark:text-amber-300">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">AI is not configured</p>
            <p className="mt-1 text-xs">
              Add a Gemini key to <code>.env</code> as <code>VITE_GEMINI_API_KEY</code> and restart the dev server.
              The Copilot will not fabricate answers without a model.
            </p>
          </div>
        </div>
      )}

      <Card className="flex h-[65vh] flex-col !p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="grid h-full place-items-center text-center">
              <div>
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white">
                  <Sparkles size={20} />
                </div>
                <p className="font-medium">How can I help with your studies?</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} disabled={!apiKey} onClick={() => send(s)} className="btn-ghost text-xs disabled:opacity-40">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}>
              {m.role === 'assistant' && (
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-600 text-white"><Bot size={15} /></div>
              )}
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${m.role === 'user' ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-white/5'}`}>
                {m.text}
              </div>
              {m.role === 'user' && (
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-200 dark:bg-white/10"><UserIcon size={15} /></div>
              )}
            </div>
          ))}
          {busy && <p className="text-xs text-slate-500">Thinking...</p>}
          {error && <p className="text-xs text-rose-500">Error: {error}</p>}
          <div ref={endRef} />
        </div>

        <form onSubmit={onSubmit} className="flex gap-2 border-t border-slate-200 p-4 dark:border-white/10">
          <input
            className="input"
            placeholder={apiKey ? 'Ask about your subjects, deadlines or exams...' : 'Configure a Gemini key to chat'}
            value={input}
            disabled={!apiKey || busy}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" className="btn !px-4" disabled={!apiKey || busy || !input.trim()} aria-label="Send">
            <Send size={15} />
          </button>
        </form>
      </Card>
    </div>
  );
}
