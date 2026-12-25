'use strict';
importScripts('languages.js', 'model.js');

// A low-quality memory hit can be missing the end of the last word. Only take
// an alternative for the same source and a matching prefix, never a looser hit.
function completeEnglish(text, result, matches) {
  if (!Array.isArray(matches) || !/[a-z]$/i.test(result) || !/[!?]$/.test(text)) return result;
  const bare = s => s.toLowerCase().trim().replace(/[.!?…]+$/u, '');
  const primary = matches.find(m => m?.translation === result);
  if (!primary || Number(primary.quality) !== 0 || typeof primary.segment !== 'string' ||
      bare(primary.segment) !== bare(text)) return result;
  const compare = s => bare(s).replace(/\b(you|they|we)['’]re\b/g, '$1 are').replace(/\bi['’]m\b/g, 'i am');
  const prefix = compare(result);
  for (const m of matches) {
    if (typeof m?.segment !== 'string' || bare(m.segment) !== bare(text) ||
        typeof m.translation !== 'string' || !/[.!?]$/.test(m.translation) ||
        !(Number(m.match) >= 0.9)) continue;
    const candidate = compare(m.translation);
    if (candidate.startsWith(prefix) && /^[a-z]{1,3}$/.test(candidate.slice(prefix.length))) {
      return m.translation.replace(/[.!?]+$/, text.match(/[!?]+$/)[0]);
    }
  }
  return result;
}

// Only the fixed translation endpoint is reachable from the content script.
async function requestTranslation({ text, from, to }) {
  if (typeof text !== 'string' || !text.trim() || new TextEncoder().encode(text).length > 500 ||
      !/^[a-z]{2,3}$/.test(from) || !Object.hasOwn(languages, to) || from === to) {
    return { error: 'unsupported' };
  }

  const url = new URL('https://api.mymemory.translated.net/get');
  url.search = new URLSearchParams({ q: text, langpair: from + '|' + to });
  const signal = AbortSignal.timeout(to === 'en' ? 4600 : 14000);
  try {
    const response = await fetch(url, {
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      cache: 'no-store', signal
    });
    if (response.status === 429) return { error: 'quota' };
    if (!response.ok) return { error: 'service' };
    const data = await response.json();
    const result = data?.responseData?.translatedText;
    if (data?.quotaFinished === true || Number(data?.responseStatus) === 429 ||
        /^MYMEMORY WARNING/i.test(result)) return { error: 'quota' };
    if (Number(data?.responseStatus) !== 200) return { error: 'unsupported' };
    if (typeof result !== 'string' || !result.trim() || result.length > 5000) {
      return { error: 'badResult' };
    }
    return { result: from === 'ru' && to === 'en' ? completeEnglish(text, result, data.matches) : result };
  } catch (error) {
    if (signal.aborted) return { error: 'timeout' };
    return { error: error instanceof SyntaxError ? 'badResult' : 'network' };
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 ||
      !['https://www.youtube.com', 'https://youtube.com'].includes(sender.origin) ||
      message?.type !== 'translate') return false;
  requestTranslation(message).then(respond, () => respond({ error: 'service' }));
  return true;
});

// One offscreen page owns the model across tabs. A separate port per click
// carries progress and lets us cancel when a draft changes or a tab closes.
const pageURL = chrome.runtime.getURL('engine.html');
const requests = new Map();
let opening;
async function startEngine() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [pageURL]
  });
  if (!contexts.length) {
    await chrome.offscreen.createDocument({
      url: 'engine.html', reasons: ['WORKERS', 'BLOBS'],
      justification: 'Переводить текст на английский на устройстве с помощью встроенной модели.'
    });
  }
}

function ensureEngine() {
  return opening ??= startEngine().finally(() => { opening = null; });
}

function youtube(sender) {
  return sender.id === chrome.runtime.id && sender.frameId === 0 &&
    ['https://www.youtube.com', 'https://youtube.com'].includes(sender.origin);
}

// The offscreen document can use IndexedDB but only runtime messaging from
// extension APIs. Publish non-sensitive progress to all open YouTube tabs.
let writes = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type === 'modelState' && sender.id === chrome.runtime.id && sender.url === pageURL) {
    const change = { aiState: message.state };
    if (message.mode) change.aiMode = message.mode;
    writes = writes.then(() => chrome.storage.local.set(change))
      .then(() => respond({ ok: true }), () => respond({ error: 'storage' }));
    return true;
  }
  if (message?.type !== 'manageAI' || !youtube(sender) ||
      !['sync','start','pause','remove','warm','base','ai'].includes(message.command)) return false;
  (async () => {
    await ensureEngine();
    await writes;
    const { aiState, aiMode } = await chrome.storage.local.get(['aiState', 'aiMode']);
    return chrome.runtime.sendMessage({
      type: 'manageModel', command: message.command, aiMode,
      previous: aiState?.id === modelInfo.id ? aiState : null
    });
  })().then(reply => respond(reply || { error: 'unavailable' }),
            () => respond({ error: 'unavailable' }));
  return true;
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.url !== pageURL || message?.type !== 'modelProgress') {
    return false;
  }
  const port = requests.get(message.id);
  if (port && message.progress) port.postMessage({ progress: message.progress });
  respond({ active: !!port });
  return false;
});

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'english' || port.sender?.id !== chrome.runtime.id || port.sender.frameId !== 0 ||
      !['https://www.youtube.com', 'https://youtube.com'].includes(port.sender.origin)) {
    port.disconnect();
    return;
  }
  const id = crypto.randomUUID();
  let started = false;
  port.onDisconnect.addListener(() => {
    if (requests.delete(id) && started) {
      // A page that has already closed has no remaining job to cancel.
      chrome.runtime.sendMessage({ type: 'modelCancel', id }).catch(() => {});
    }
  });
  port.onMessage.addListener(async message => {
    if (requests.has(id) || started) return;
    const start = Number.isSafeInteger(message.started) ? Math.min(message.started, Date.now()) : Date.now();
    const parts = message?.parts;
    if (!Array.isArray(parts) || !parts.length || parts.length > 300 ||
        parts.some(p => typeof p !== 'string' || !p.trim()) || parts.join('').length > 10000) {
      port.postMessage({ error: 'unsupported' });
      return;
    }
    requests.set(id, port);
    let reply;
    try {
      await ensureEngine();
      if (!requests.has(id)) return;
      // A freshly recreated offscreen document has no in-memory state.
      await writes;
      const { aiState, aiMode } = await chrome.storage.local.get(['aiState', 'aiMode']);
      if (!requests.has(id)) return;
      if (aiMode !== 'ai' || aiState?.id !== modelInfo.id || aiState.phase !== 'ready') {
        throw Error('unavailable');
      }
      started = true;
      const context = {
        title: String(message.context?.title || '').slice(0, 120),
        reply: String(message.context?.reply || '').slice(0, 220)
      };
      reply = await chrome.runtime.sendMessage({ type: 'modelTranslate', id, parts, context, previous: aiState, start });
    } catch {
      reply = { error: 'unavailable' };
    }
    if (requests.delete(id)) port.postMessage(reply?.results ? { results: reply.results } :
      { error: reply?.error || 'badResult' });
  });
});
