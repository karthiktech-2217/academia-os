export async function copilotFetch(input: string, init?: RequestInit): Promise<Response> {
  try { return await fetch(input, init); }
  catch { throw new Error('Cannot reach the Academia OS backend. Start the app with npm run dev and try again.'); }
}
export async function readCopilotJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (data === null) throw new Error('The backend returned an unexpected response. Check that the backend is running.');
  return data as T;
}

export function clipUtf8(text: string, maxBytes: number): string {
  const bytes = new TextEncoder().encode(text);
  return bytes.length <= maxBytes ? text : new TextDecoder().decode(bytes.slice(0, maxBytes), { stream: true });
}
