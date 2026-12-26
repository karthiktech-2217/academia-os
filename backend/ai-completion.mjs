export class AiServiceError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export async function completeStudyChat({ apiKey, model, messages, maxTokens = 2048, fetchImpl = fetch }) {
  if (!apiKey) throw new AiServiceError(503, 'AI is not configured. Set GROQ_API_KEY and restart the backend.');
  let response;
  try {
    response = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens }),
      signal: AbortSignal.timeout(90000),
    });
  } catch (error) {
    if (error?.name === 'TimeoutError') throw new AiServiceError(504, 'The AI service timed out. Try again.');
    throw new AiServiceError(502, 'The backend could not reach the AI service. Try again.');
  }
  if (response.status === 429) throw new AiServiceError(429, 'The AI service is rate limited. Wait a moment and try again.');
  if (response.status === 401 || response.status === 403) throw new AiServiceError(503, 'The AI provider configuration was rejected. Check the backend configuration.');
  if (!response.ok) throw new AiServiceError(502, 'The AI provider could not complete the request. Check the configured model or try again.');
  const body = await response.json().catch(() => null);
  const text = body?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new AiServiceError(502, 'The AI service returned no answer. Try again.');
  return text;
}
