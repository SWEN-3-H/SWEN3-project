// Entspricht document-api.service.ts und label-api.service.ts der Website.
// Die App spricht das Backend direkt an (ohne Nginx-Proxy), deshalb gibt es eine einstellbare Basisadresse.

let baseUrl = 'http://localhost:8080';

export function setBaseUrl(url) {
  baseUrl = (url || '').trim().replace(/\/+$/, '');
}

export function getBaseUrl() {
  return baseUrl;
}

/**
 * Fehler der REST-Schnittstelle. status = HTTP-Statuscode.
 * Sonderwerte: 0 = Server nicht erreichbar, -1 = Adresse ungueltig, -2 = Antwort nicht lesbar.
 */
export class ApiError extends Error {
  constructor(status) {
    super('API error ' + status);
    this.status = status;
  }
}

export function statusOf(error) {
  return error && typeof error.status === 'number' ? error.status : 0;
}

async function request(method, path, { json, formData, timeoutMs = 30000 } = {}) {
  if (!/^https?:\/\/[^/]+/i.test(baseUrl)) {
    throw new ApiError(-1);
  }

  const headers = { Accept: 'application/json' };
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (formData) {
    body = formData;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(baseUrl + path, { method, headers, body, signal: controller.signal });
  } catch (e) {
    throw new ApiError(0);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new ApiError(response.status);
  }
  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new ApiError(-2);
  }
}

/**
 * Upload. Neuere Expo-Versionen haben je nach SDK ein anderes fetch/FormData,
 * deshalb gibt es zwei Wege:
 * 1. klassisch ueber XMLHttpRequest mit { uri, name, type } (React Native)
 * 2. Datei als Blob laden und per fetch senden (Web-Standard)
 */
function uploadWithXhr(file, timeoutMs) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append('file', { uri: file.uri, name: file.name, type: 'application/pdf' });

    xhr.open('POST', baseUrl + '/api/documents');
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.timeout = timeoutMs;
    xhr.onload = () => resolve(xhr.status);
    xhr.onerror = () => reject(new ApiError(0));
    xhr.ontimeout = () => reject(new ApiError(0));
    xhr.send(form);
  });
}

async function uploadWithBlob(file, timeoutMs) {
  const blob = await (await fetch(file.uri)).blob();
  const formData = new FormData();
  formData.append('file', blob, file.name);
  return request('POST', '/api/documents', { formData, timeoutMs });
}

async function uploadDocument(file) {
  if (!/^https?:\/\/[^/]+/i.test(baseUrl)) {
    throw new ApiError(-1);
  }

  try {
    const status = await uploadWithXhr(file, 120000);
    if (status >= 200 && status < 300) {
      return null;
    }
    throw new ApiError(status);
  } catch (first) {
    const status = statusOf(first);
    // 0 = Netzwerkfehler, 400 = Datei kam nicht korrekt an: zweiten Weg versuchen
    if (status !== 0 && status !== 400) {
      throw first;
    }
    console.warn('Upload via XMLHttpRequest failed (status ' + status + '), trying blob upload');
    try {
      return await uploadWithBlob(file, 120000);
    } catch (second) {
      console.warn('Upload via blob failed: ' + (second && second.message));
      throw second;
    }
  }
}

export const api = {
  // Documents
  findAll: () => request('GET', '/api/documents'),
  findById: (id) => request('GET', `/api/documents/${id}`),
  search: (q) => request('GET', `/api/documents/search?q=${encodeURIComponent(q)}`),
  upload: uploadDocument,
  updateFilename: (id, filename) => request('PUT', `/api/documents/${id}`, { json: { filename } }),
  deleteDocument: (id) => request('DELETE', `/api/documents/${id}`),
  addLabel: (documentId, labelId) => request('POST', `/api/documents/${documentId}/labels/${labelId}`),
  removeLabel: (documentId, labelId) => request('DELETE', `/api/documents/${documentId}/labels/${labelId}`),

  // Labels
  findLabels: () => request('GET', '/api/labels'),
  createLabel: (name, color) => request('POST', '/api/labels', { json: { name, color } }),
  updateLabel: (id, name, color) => request('PUT', `/api/labels/${id}`, { json: { name, color } }),
  deleteLabel: (id) => request('DELETE', `/api/labels/${id}`),
};
