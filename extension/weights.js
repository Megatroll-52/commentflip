// Only immutable model data comes from the network. Executable code is bundled.
const { block, bytes, url, id } = modelInfo;
const count = Math.ceil(bytes / block);
const length = i => Math.min(block, bytes - i * block);
let db, checks;
function database() {
  return db ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('youtube-translation-' + id, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('blocks');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => { db = null; throw error; });
}
async function store(action, key, value) {
  const data = await database();
  return new Promise((resolve, reject) => {
    const tx = data.transaction('blocks', action === 'get' ? 'readonly' : 'readwrite');
    const table = tx.objectStore('blocks');
    const request = action === 'get' ? table.get(key) :
      action === 'put' ? table.put(value, key) : table.clear();
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error || Error('disk'));
  });
}
export const clearWeights = () => store('clear');

async function verify(blob, i) {
  if (blob?.size !== length(i)) return false;
  checks ??= await (await fetch('./integrity.json')).json();
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('') === checks[i];
}
async function fetchBlock(i, signal, update) {
  const start = i * block;
  const range = start + '-' + (start + length(i) - 1);
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(150000)]),
    headers: { Range: 'bytes=' + range }, credentials: 'omit',
    cache: 'no-store', referrerPolicy: 'no-referrer'
  });
  if (response.status !== 206 || response.headers.get('Content-Range') !== 'bytes ' + range + '/' + bytes) {
    await response.body?.cancel();
    throw Error(response.status === 429 ? 'limit' : 'source');
  }
  const reader = response.body.getReader();
  const pieces = [];
  let n = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > length(i)) {
      await reader.cancel();
      throw Error('invalid');
    }
    pieces.push(value);
    update(n);
  }
  const blob = new Blob(pieces);
  if (!await verify(blob, i)) throw Error('invalid');
  return blob;
}
export async function download(signal, report) {
  const missing = [];
  let done = 0, previous = 0;
  const active = new Map();
  let lastStep;
  function progress(step, force = false) {
    if (signal.aborted) return;
    if (force || lastStep !== step || Date.now() - previous > 450) {
      lastStep = step;
      previous = Date.now();
      const total = done + [...active.values()].reduce((a, b) => a + b, 0);
      report(step, Math.min(bytes, total));
    }
  }
  for (let i = 0; i < count; i++) {
    signal.throwIfAborted();
    const blob = await store('get', i);
    if (await verify(blob, i)) done += blob.size;
    else missing.push(i);
    progress('checking');
  }
  if (missing.length) progress('downloading', true);
  const controller = new AbortController();
  const scoped = AbortSignal.any([signal, controller.signal]);
  async function worker() {
    while (missing.length) {
      scoped.throwIfAborted();
      const i = missing.shift();
      let blob;
      for (let retry = 0; retry < 3; retry++) {
        try {
          blob = await fetchBlock(i, scoped, n => {
            active.set(i, n);
            progress('downloading');
          });
          break;
        } catch (error) {
          scoped.throwIfAborted();
          if (retry === 2 || ['limit', 'source', 'invalid'].includes(error.message)) throw error;
          active.delete(i);
          progress('retrying');
          await new Promise(resolve => setTimeout(resolve, 900 * (retry + 1)));
        }
      }
      scoped.throwIfAborted();
      await store('put', i, blob);
      active.delete(i);
      done += blob.size;
      progress('downloading');
    }
  }
  const jobs = Array.from({ length: 3 }, worker);
  try {
    await Promise.all(jobs);
  } catch (error) {
    controller.abort();
    await Promise.allSettled(jobs);
    throw Object.assign(error, { saved: done });
  }
  signal.throwIfAborted();
  if (done !== bytes) throw Error('invalid');
}

export async function readWeights(signal, report) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    signal.throwIfAborted();
    const blob = await store('get', i);
    if (blob?.size !== length(i)) throw Error('missingModel');
    parts.push(blob);
    if (i % 20 === 0) report(Math.floor((i + 1) / count * 100));
  }
  return new Blob(parts);
}
