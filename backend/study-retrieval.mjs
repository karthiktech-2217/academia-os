const stop = new Set('a an and are as at be been by can could did do does for from had has have how i in is it its me my of on or our say should so tell that the their them then there these this to us was we what when where which who why will with would you your uploaded upload file document notes material read'.split(' '));

function terms(text) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || [])
    .map(word => word.length > 5 && word.endsWith('ing') ? word.slice(0, -3) : word.length > 4 && word.endsWith('s') ? word.slice(0, -1) : word)
    .filter(word => word.length > 1 && !stop.has(word));
}

// Sample across the whole document for overview requests.
function overview(chunks, limit = 12) {
  if (chunks.length <= limit) return chunks;
  return Array.from({ length: limit }, (_, i) => chunks[Math.round(i * (chunks.length - 1) / (limit - 1))]);
}

export function retrieveStudyPassages(query, documents, selectedId) {
  const selected = selectedId ? documents.find(document => document.id === selectedId) : null;
  if (selectedId && !selected) return [];
  const scope = selected ? [selected] : documents;
  const chunks = scope.flatMap(document => document.chunks.map((chunk, order) => ({
    ...chunk, documentId: document.id, name: document.name, order,
  })));
  if (!chunks.length) return [];
  const overviewRequest = /\b(summar(?:y|ies|i[sz]e|i[sz]ation)|overview|key (?:points|takeaways)|main (?:points|ideas)|practice questions|revision questions|read|understand)\b/i.test(query);
  if (selected && overviewRequest) return overview(chunks);
  const queryTerms = [...new Set(terms(query))];
  if (!queryTerms.length) return selected ? overview(chunks, 4) : [];
  const tokens = chunks.map(chunk => terms(chunk.text));
  const frequency = new Map(queryTerms.map(term => [term, tokens.filter(words => words.includes(term)).length]));
  const ranked = chunks.map((chunk, i) => {
    let score = 0;
    for (const term of queryTerms) {
      const count = tokens[i].filter(word => word === term).length;
      if (count) score += Math.log(1 + (chunks.length - frequency.get(term) + 0.5) / (frequency.get(term) + 0.5)) * count / (count + 1.2);
    }
    return { ...chunk, score };
  }).filter(chunk => chunk.score > 0).sort((a, b) => b.score - a.score);
  return ranked.length ? ranked.slice(0, 4) : selected ? overview(chunks, 4) : [];
}
