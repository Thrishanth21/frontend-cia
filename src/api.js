const configuredApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const API_URL = new URL(
  configuredApiUrl.includes('://') ? configuredApiUrl : `https://${configuredApiUrl}`,
).origin;

export async function apiRequest(path, { user, method = 'GET', body } = {}) {
  const headers = {};
  if (user?.token) headers.authorization = `Bearer ${user.token}`;
  else if (user) headers['x-user'] = user.username;
  if (body !== undefined) headers['content-type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(`Could not connect to the API at ${API_URL}. Check that the backend is running.`);
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error || `The request failed (${response.status}).`);
  }
  return payload;
}
