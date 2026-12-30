import { getAppConfig, keycloak } from '../auth/keycloak';

export class ApiError extends Error {
  constructor(status, message, data = null) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

function extractErrorMessage(data, fallback) {
  if (data && typeof data === 'object') {
    if (typeof data.reason === 'string' && data.reason.trim()) return data.reason;
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
    if (data.detail && typeof data.detail === 'object' && !Array.isArray(data.detail)) {
      if (typeof data.detail.detail === 'string' && data.detail.detail.trim()) return data.detail.detail;
      if (typeof data.detail.reason === 'string' && data.detail.reason.trim()) return data.detail.reason;
      if (typeof data.detail.reason_code === 'string' && data.detail.reason_code.trim()) {
        return data.detail.reason_code;
      }
    }
  }
  return fallback;
}

export async function apiRequest(path, { method = 'GET', body = null, engine = null, headers = {}, onUnauthorized = null } = {}) {
  if (keycloak.authenticated) {
    try {
      await keycloak.updateToken(30);
    } catch {
      if (onUnauthorized) onUnauthorized();
      throw new ApiError(401, 'Session expired. Please sign in again.');
    }
  }

  const reqHeaders = {
    ...headers,
  };

  if (keycloak.token) {
    reqHeaders['Authorization'] = `Bearer ${keycloak.token}`;
  }

  const { labMode } = getAppConfig();
  if (labMode && engine && ['opa', 'cedar', 'keycloak'].includes(engine)) {
    reqHeaders['X-Auth-Engine'] = engine;
  }

  const options = {
    method,
    headers: reqHeaders,
  };

  if (body !== null) {
    reqHeaders['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const resp = await fetch(path, options);
  const text = await resp.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }

  if (resp.status === 401) {
    if (onUnauthorized) onUnauthorized();
    throw new ApiError(401, extractErrorMessage(data, 'Unauthenticated or invalid token (401).'), data);
  }

  if (resp.status === 403) {
    const reason = extractErrorMessage(data, 'Access denied (403).');
    throw new ApiError(403, reason, data);
  }

  if (!resp.ok) {
    throw new ApiError(resp.status, extractErrorMessage(data, `System error (${resp.status}).`), data);
  }

  return data;
}
