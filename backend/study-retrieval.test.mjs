import test from 'node:test';
import assert from 'node:assert/strict';
import { retrieveStudyPassages } from './study-retrieval.mjs';

const documents = [
  { id: 'a', name: 'Biology', chunks: Array.from({ length: 30 }, (_, i) => ({ page: i + 1, text: 'Cell respiration section ' + i })) },
  { id: 'b', name: 'Physics', chunks: [{ page: 1, text: 'Momentum equals mass times velocity.' }] },
];
test('summaries cover the selected document across its length', () => {
  const passages = retrieveStudyPassages('Summarize the selected document', documents, 'a');
  assert.equal(passages.length, 12);
  assert.equal(passages[0].page, 1);
  assert.equal(passages.at(-1).page, 30);
  assert.ok(passages.every(p => p.documentId === 'a'));
});
test('can you read it uses the selected document', () => {
  assert.equal(retrieveStudyPassages('Can you read it?', documents, 'b')[0].name, 'Physics');
});
test('questions respect the selection', () => {
  assert.ok(retrieveStudyPassages('What is momentum?', documents, 'b').every(p => p.documentId === 'b'));
  assert.equal(retrieveStudyPassages('What is momentum?', documents, 'missing').length, 0);
});
test('general questions can search the library', () => {
  assert.equal(retrieveStudyPassages('Explain momentum', documents)[0].documentId, 'b');
  assert.deepEqual(retrieveStudyPassages('Hello', []), []);
});
