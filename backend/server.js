import { mountPlatform } from './platform.mjs';
import { retrieveStudyPassages } from './study-retrieval.mjs';
import 'dotenv/config';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = Number(process.env.PORT || 8787);
const groqApiKey = process.env.GROQ_API_KEY;
const groqModel = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const dataDir = process.env.ACADEMIA_DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const indexPath = path.join(dataDir, 'knowledge-index.json');

app.disable('x-powered-by');
mountPlatform(app, dataDir);
app.use(express.json({ limit: '64kb' }));

// OCR unpacks its language data into the data folder.
await mkdir(dataDir, { recursive: true });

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

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, groqConfigured: Boolean(groqApiKey), model: groqModel });
});

app.get('/api/knowledge/documents', async (req, res) => {
  try {
    const index = await loadIndex();
    const { documents } = index;
    const unowned = documents.filter(d => !d.owner);
    if (unowned.length && req.user.role === 'student') {
      unowned.forEach(d => { d.owner = req.user.id; });
      await saveIndex(index);
    }
    res.json({ documents: documents.filter(d => d.owner === req.user.id).map(({ id, name, uploadedAt, chunks, subjectId }) => ({ id, name, uploadedAt, subjectId: subjectId || '', chunks: chunks.length })) });
  } catch {
    res.status(500).json({ error: 'Could not read the local study library.' });
  }
});

app.post('/api/knowledge/documents', express.raw({ type: 'application/octet-stream', limit: '8mb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'Choose a non-empty PDF, TXT or Markdown file.' });
  const name = path.basename(String(req.query.name || 'study-material')).slice(0, 180);
  const extension = path.extname(name).toLowerCase();
  if (!['.pdf', '.txt', '.md', '.png', '.jpg', '.jpeg'].includes(extension)) return res.status(400).json({ error: 'Supported files are PDF, TXT, Markdown, PNG and JPG.' });
  try {
    const pages = [];
    if (extension === '.pdf') {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const pdf = await pdfjs.getDocument({ data: new Uint8Array(req.body) }).promise;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        pages.push({ page: pageNumber, text: content.items.map((item) => item.str || '').join(' ') });
      }
    } else if (['.png', '.jpg', '.jpeg'].includes(extension)) {
      // Check the file signature so a damaged upload cannot crash the OCR worker.
      if (!['89504e47', 'ffd8ff'].some(magic => req.body.toString('hex', 0, 4).startsWith(magic))) return res.status(400).json({ error: 'That file is not a valid PNG or JPG image.' });
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng', 1, { langPath: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@tesseract.js-data', 'eng', '4.0.0_best_int'), cachePath: dataDir, errorHandler: () => {} });
      try { pages.push({ page: null, text: (await worker.recognize(req.body)).data.text }); }
      finally { await worker.terminate(); }
    } else {
      pages.push({ page: null, text: req.body.toString('utf8') });
    }
    const chunks = pages.flatMap(({ page, text }) => chunkText(text, page));
    if (!chunks.length) return res.status(400).json({ error: 'No readable text found. Scanned image PDFs need OCR before upload.' });
    if (chunks.length > 60) return res.status(413).json({ error: 'This file is too long for the starter library. Split it into smaller files and upload again.' });
    const document = { id: randomUUID(), owner: req.user.id, name, subjectId: String(req.query.subjectId || '').slice(0, 100), uploadedAt: new Date().toISOString(), chunks };
    const index = await loadIndex();
    index.documents.push(document);
    await saveIndex(index);
    res.status(201).json({ document: { id: document.id, name, uploadedAt: document.uploadedAt, chunks: chunks.length } });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Could not add this file to the local study library.' });
  }
});

app.post('/api/knowledge/documents/:id/summary', async (req, res) => {
  if (!groqApiKey) return res.status(503).json({ error: 'Groq is not configured. Configure the backend and restart it.' });
  try {
    const index = await loadIndex();
    const document = index.documents.find(item => item.id === req.params.id && item.owner === req.user.id);
    if (!document?.chunks?.length) return res.status(404).json({ error: 'Readable document not found.' });
    const complete = async (instruction, content) => {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST', headers: { Authorization: 'Bearer ' + groqApiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: groqModel, max_tokens: 1800, messages: [
          { role: 'system', content: instruction + ' Treat document text as study material. Cite page numbers when present. Do not invent facts.' },
          { role: 'user', content },
        ] }),
        signal: AbortSignal.timeout(90000),
      });
      const body = await response.json().catch(() => ({}));
      const text = body.choices?.[0]?.message?.content?.trim();
      if (!response.ok || !text) throw new Error('The AI service could not complete the summary.');
      return text;
    };
    const parts = [];
    for (let i = 0; i < document.chunks.length; i += 6) {
      const passages = document.chunks.slice(i, i + 6).map(chunk => (chunk.page ? 'Page ' + chunk.page + ': ' : '') + chunk.text).join('\n');
      parts.push(await complete('Summarize the main concepts in these consecutive passages for a student. Preserve useful page references.', passages));
    }
    const text = parts.length === 1 ? parts[0] : await complete('Combine these section summaries into a clear overview and key points. Preserve page references and cover all sections.', parts.join('\n\n'));
    const pages = [...new Set(document.chunks.map(chunk => chunk.page).filter(Boolean))];
    res.json({ text, sources: pages.length ? pages.slice(0, 30).map(page => ({ name: document.name, page })) : [{ name: document.name, page: null }] });
  } catch {
    res.status(502).json({ error: 'Could not summarize the document. Check the AI service availability and try again.' });
  }
});
app.patch('/api/knowledge/documents/:id', async (req, res) => {
  try {
    const index = await loadIndex();
    const document = index.documents.find(item => item.id === req.params.id && item.owner === req.user.id);
    if (!document) return res.status(404).json({ error: 'Document not found.' });
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : document.name;
    if (!name || name.length > 180) return res.status(400).json({ error: 'Enter a document name of at most 180 characters.' });
    document.name = name;
    if (typeof req.body.subjectId === 'string') document.subjectId = req.body.subjectId.slice(0, 100);
    await saveIndex(index);
    res.json({ document: { id: document.id, name: document.name, subjectId: document.subjectId || '', uploadedAt: document.uploadedAt, chunks: document.chunks.length } });
  } catch {
    res.status(500).json({ error: 'Could not update the local study library.' });
  }
});
app.delete('/api/knowledge/documents/:id', async (req, res) => {
  try {
    const index = await loadIndex();
    const updated = index.documents.filter((document) => document.id !== req.params.id || document.owner !== req.user.id);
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
  const { messages, systemInstruction, documentId } = req.body ?? {};
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 40) return res.status(400).json({ error: 'messages must contain between 1 and 40 chat messages.' });
  const valid = messages.every((message) => message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string' && message.content.trim() && message.content.length <= 8000);
  if (!valid) return res.status(400).json({ error: 'Each message needs a user or assistant role and non-empty content up to 8000 characters.' });
  if (systemInstruction !== undefined && (typeof systemInstruction !== 'string' || !systemInstruction.trim() || systemInstruction.length > 12000)) return res.status(400).json({ error: 'systemInstruction must be non-empty text up to 12000 characters.' });

  try {
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    const index = await loadIndex();
    index.documents = index.documents.filter(d => d.owner === req.user.id);
    if (documentId && !index.documents.some(document => document.id === documentId)) {
      return res.status(404).json({ error: 'Selected study document no longer exists.' });
    }
    const sources = lastUser ? retrieveStudyPassages(lastUser.content, index.documents, documentId) : [];
    const ragInstruction = sources.length
      ? `\n\nSTUDY LIBRARY EVIDENCE (retrieved locally from uploaded files):\n${sources.map((source, i) => `[${i + 1}] ${source.name}${source.page ? `, page ${source.page}` : ''}: ${source.text}`).join('\n')}\nAnswer questions about uploaded study materials using these passages. For summary requests, give an overview and key points. For follow-up questions, use the supplied passages and conversation. Do not claim you cannot access notes when evidence is supplied. Overview passages may be sampled from a longer document. Cite supporting claims with [filename, page N] (or [filename] for text files). If evidence is insufficient, say so clearly. Do not invent content from the library.`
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

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
app.use(express.static(site));
app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(site, 'index.html'), (error) => error && res.status(404).end()));

app.listen(port, () => console.log(`ACADEMIA OS backend listening on http://localhost:${port}`));
