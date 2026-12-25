import 'dotenv/config';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const app = express();
const port = Number(process.env.PORT || 8787);
const groqApiKey = process.env.GROQ_API_KEY;
const groqModel = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const indexPath = path.join(dataDir, 'knowledge-index.json');

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

async function loadIndex() {
  try {
    const data = JSON.parse(await readFile(indexPath, 'utf8'));
    return Array.isArray(data.documents) ? data : { documents: [] };
  } catch (error) {
    if (error.code === 'ENOENT') return { documents: [] };
    throw error;
  }
}

async function saveIndex(index) {
  await mkdir(dataDir, { recursive: true });
  const temporary = `${indexPath}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(index), 'utf8');
  await rename(temporary, indexPath);
}

function chunkText(text, page) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const chunks = [];
  const size = 1100;
  const overlap = 140;
  for (let start = 0; start < clean.length && chunks.length < 60; start += size - overlap) {
    const content = clean.slice(start, start + size).trim();
    if (content.length >= 40) chunks.push({ page, text: content });
  }
  return chunks;
}

const stopWords = new Set('a an and are as at be been by can could did do does for from had has have how i in is it its me my of on or our say should so tell that the their them then there these this to us was we what when where which who why will with would you your uploaded upload file document notes material'.split(' '));
function terms(text) {
  return text.toLowerCase().match(/[a-z0-9]+/g)?.map((word) => {
    if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
    if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
    if (word.length > 4 && word.endsWith('s')) return word.slice(0, -1);
    return word;
  }).filter((word) => word.length > 1 && !stopWords.has(word)) || [];
}

function retrieve(query, index) {
  const chunks = index.documents.flatMap((document) => document.chunks.map((chunk, order) => ({
    ...chunk,
    documentId: document.id,
    name: document.name,
    uploadedAt: document.uploadedAt,
    order,
  })));
  if (!chunks.length) return [];

  const broadQuestion = /\b(what|summari[sz]|explain|describe|overview|tell)\b/i.test(query) &&
    /\b(upload|uploaded|file|document|notes?|material)\b/i.test(query);
  if (broadQuestion) {
    const latest = [...index.documents].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))[0];
    return latest.chunks.slice(0, 4).map((chunk) => ({ ...chunk, documentId: latest.id, name: latest.name }));
  }

  const queryTerms = [...new Set(terms(query))];
  if (!queryTerms.length) return [];
  const tokenized = chunks.map((chunk) => terms(chunk.text));
  const documentFrequency = new Map(queryTerms.map((term) => [term, tokenized.filter((words) => words.includes(term)).length]));
  const ranked = chunks.map((chunk, i) => {
    const words = tokenized[i];
    let score = 0;
    for (const term of queryTerms) {
      const frequency = words.filter((word) => word === term).length;
      if (frequency) {
        const df = documentFrequency.get(term) || 0;
        const idf = Math.log(1 + (chunks.length - df + 0.5) / (df + 0.5));
        score += idf * (frequency * 2.2) / (frequency + 1.2);
      }
    }
    return { ...chunk, score };
  }).filter((chunk) => chunk.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);
  return ranked;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, groqConfigured: Boolean(groqApiKey), model: groqModel });
});

app.get('/api/knowledge/documents', async (_req, res) => {
  try {
    const { documents } = await loadIndex();
    res.json({ documents: documents.map(({ id, name, uploadedAt, chunks }) => ({ id, name, uploadedAt, chunks: chunks.length })) });
  } catch {
    res.status(500).json({ error: 'Could not read the local study library.' });
  }
});

app.post('/api/knowledge/documents', express.raw({ type: 'application/octet-stream', limit: '8mb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'Choose a non-empty PDF, TXT or Markdown file.' });
  const name = path.basename(String(req.query.name || 'study-material')).slice(0, 180);
  const extension = path.extname(name).toLowerCase();
  if (!['.pdf', '.txt', '.md'].includes(extension)) return res.status(400).json({ error: 'Supported files are PDF, TXT and Markdown.' });
  try {
    const pages = [];
    if (extension === '.pdf') {
      const pdf = await pdfjs.getDocument({ data: new Uint8Array(req.body) }).promise;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        pages.push({ page: pageNumber, text: content.items.map((item) => item.str || '').join(' ') });
      }
    } else {
      pages.push({ page: null, text: req.body.toString('utf8') });
    }
    const chunks = pages.flatMap(({ page, text }) => chunkText(text, page));
    if (!chunks.length) return res.status(400).json({ error: 'No readable text found. Scanned image PDFs need OCR before upload.' });
    if (chunks.length > 60) return res.status(413).json({ error: 'This file is too long for the starter library. Split it into smaller files and upload again.' });
    const document = { id: randomUUID(), name, uploadedAt: new Date().toISOString(), chunks };
    const index = await loadIndex();
    index.documents.push(document);
    await saveIndex(index);
    res.status(201).json({ document: { id: document.id, name, uploadedAt: document.uploadedAt, chunks: chunks.length } });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Could not add this file to the local study library.' });
  }
});

app.delete('/api/knowledge/documents/:id', async (req, res) => {
  try {
    const index = await loadIndex();
    const updated = index.documents.filter((document) => document.id !== req.params.id);
    if (updated.length === index.documents.length) return res.status(404).json({ error: 'Document not found.' });
    index.documents = updated;
    await saveIndex(index);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not update the local study library.' });
  }
});

app.post('/api/chat', async (req, res) => {
  if (!groqApiKey) return res.status(503).json({ error: 'Groq is not configured. Add GROQ_API_KEY to the backend .env file, then restart the backend.' });
  const { messages, systemInstruction } = req.body ?? {};
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 40) return res.status(400).json({ error: 'messages must contain between 1 and 40 chat messages.' });
  const valid = messages.every((message) => message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string' && message.content.trim() && message.content.length <= 8000);
  if (!valid) return res.status(400).json({ error: 'Each message needs a user or assistant role and non-empty content up to 8000 characters.' });
  if (systemInstruction !== undefined && (typeof systemInstruction !== 'string' || !systemInstruction.trim() || systemInstruction.length > 12000)) return res.status(400).json({ error: 'systemInstruction must be non-empty text up to 12000 characters.' });

  try {
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    const index = await loadIndex();
    const sources = lastUser ? retrieve(lastUser.content, index) : [];
    const ragInstruction = sources.length
      ? `\n\nSTUDY LIBRARY EVIDENCE (retrieved locally from uploaded files):\n${sources.map((source, i) => `[${i + 1}] ${source.name}${source.page ? `, page ${source.page}` : ''}: ${source.text}`).join('\n')}\nAnswer questions about uploaded study materials using these passages. For broad requests to explain or summarize an uploaded file, summarize the passages as bullet points. Cite supporting claims with [filename, page N] (or [filename] for text files). If evidence is insufficient, say so clearly. Do not invent content from the library.`
      : '\nNo matching uploaded study notes were found. For questions about uploaded materials, tell the student that you could not find supporting notes.';
    const systemText = `${systemInstruction || 'You are the ACADEMIA OS AI Study Copilot. Be accurate, clear, and concise.'}${ragInstruction}`;
    const groqMessages = [
      { role: 'system', content: systemText },
      ...messages.map(({ role, content }) => ({ role, content })),
    ];
    const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: groqModel, messages: groqMessages, max_tokens: 2048 }),
      signal: AbortSignal.timeout(90000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(502).json({ error: `Groq request failed (${upstream.status}). Check the Groq API key, model ID, and account limits.` });
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) return res.status(502).json({ error: 'Groq returned no text. Try rephrasing your question.' });
    const citations = [...new Map(sources.map((source) => [`${source.documentId}:${source.page}`, { name: source.name, page: source.page }])).values()];
    res.json({ text, sources: citations });
  } catch (error) {
    const timeout = error?.name === 'TimeoutError';
    res.status(timeout ? 504 : 502).json({ error: timeout ? 'Groq request timed out.' : (error.message || 'Could not reach Groq.') });
  }
});

app.listen(port, () => console.log(`ACADEMIA OS backend listening on http://localhost:${port}`));
