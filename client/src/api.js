let csrfToken = null;
let onSignedOut = () => {};

export const setCsrfToken = (token) => (csrfToken = token);
export const setSignedOutHandler = (handler) => (onSignedOut = handler);

export class ApiError extends Error {
  constructor(message, { status, code, fields } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields ?? {};
  }
}

const SIGNED_OUT_CODES = ['SESSION_EXPIRED', 'SESSION_ENDED', 'UNAUTHENTICATED'];

async function send(path, method, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(method !== 'GET' && { 'X-CSRF-Token': csrfToken }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  throw new ApiError(data?.error ?? 'Something went wrong. Please try again.', {
    ...data,
    status: response.status,
  });
}

async function refreshCsrfToken() {
  csrfToken = (await send('/auth/csrf', 'GET')).csrfToken;
}

export async function api(path, { method = 'GET', body } = {}) {
  try {
    if (method !== 'GET' && !csrfToken) await refreshCsrfToken();
    try {
      return await send(path, method, body);
    } catch (error) {
      // The token changes when another tab signs in or out; fetch it and retry once.
      if (error.code !== 'CSRF') throw error;
      await refreshCsrfToken();
      return await send(path, method, body);
    }
  } catch (error) {
    if (SIGNED_OUT_CODES.includes(error.code)) {
      csrfToken = null;
      onSignedOut(error);
    }
    throw error;
  }
}
