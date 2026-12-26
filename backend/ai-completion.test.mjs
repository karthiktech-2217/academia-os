import test from 'node:test';
import assert from 'node:assert/strict';
import { AiServiceError, completeStudyChat } from './ai-completion.mjs';

test('study chat returns the provider answer', async () => {
  const text = await completeStudyChat({ apiKey: 'fixture', model: 'fixture', messages: [],
    fetchImpl: async () => Response.json({ choices: [{ message: { content: '  Study answer  ' } }] }) });
  assert.equal(text, 'Study answer');
});
test('study chat reports rate limits and empty responses', async () => {
  const options = { apiKey: 'fixture', model: 'fixture', messages: [] };
  await assert.rejects(completeStudyChat({ ...options, fetchImpl: async () => new Response('', { status: 429 }) }),
    error => error instanceof AiServiceError && error.status === 429);
  await assert.rejects(completeStudyChat({ ...options, fetchImpl: async () => Response.json({ choices: [] }) }),
    error => error instanceof AiServiceError && error.status === 502);
});
