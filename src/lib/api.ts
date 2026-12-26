const raw = window.fetch.bind(window);

// Attach the session token to our own API calls and drop expired sessions.
window.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : '';
  if (!url.startsWith('/api/') || url.startsWith('/api/auth/')) return raw(input, init);
  const headers = new Headers(init.headers);
  const token = localStorage.getItem('academia.token');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await raw(input, { ...init, headers });
  if (response.status === 401 && token && token !== 'local' && localStorage.getItem('academia.token') === token) {
    localStorage.removeItem('academia.token');
    localStorage.removeItem('academia.user');
    location.reload();
  }
  return response;
};

export async function api<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The server is not running. Start the app with npm run dev, or continue offline.');
  return data as T;
}
