'use strict';

// The Firebase Admin SDK and private service-account key stay on the server.
// Browser code talks to the same-origin API so local and hosted URLs both work.
const BACKEND_URL = window.location.origin;

async function requestApi(path, options = {}) {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}

window.FBBridge = Object.freeze({
  apiBaseUrl: BACKEND_URL,
  onReady(callback) { callback(); },
  get(path) { return requestApi(path); },
  post(path, body) { return requestApi(path, { method: 'POST', body: JSON.stringify(body) }); },
  put(path, body) { return requestApi(path, { method: 'PUT', body: JSON.stringify(body) }); },
});

window.API = Object.freeze({
  get: path => requestApi(path),
  post: (path, body) => requestApi(path, { method: 'POST', body: JSON.stringify(body) }),
  put: (path, body) => requestApi(path, { method: 'PUT', body: JSON.stringify(body) }),
});
