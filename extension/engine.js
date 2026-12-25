import { Wllama, LoggerWithoutDebug } from './runtime/wllama.js';
import { readWeights, download, clearWeights } from './weights.js';
import { analyze, buildPrompt, normalizeTime, repair, assess } from './style.js';

// Inference uses only model blocks already stored in the extension's local database.
const tasks = new Map();
let queue = Promise.resolve();
let model, idleTimer, useGPU = !!navigator.gpu;
let state, transfer, warming;
const transferring = ['checking', 'downloading', 'retrying'];

async function publish(phase, saved, error = '', heat = '', mode) {
  state = { id: modelInfo.id, phase, saved, error, heat };
  const reply = await chrome.runtime.sendMessage({ type: 'modelState', state, mode });
  if (!reply?.ok) throw Error('storage');
}
function problem(e) {
  if (['invalid','source','limit','storage','disk','missingModel'].includes(e.message)) return e.message;
  if (e.name === 'QuotaExceededError') return 'disk';
  if (e.name === 'TimeoutError') return 'timeout';
  return 'network';
}
async function install(controller) {
  const { signal } = controller;
  try {
    await download(signal, (step, saved) => {
      publish(step, saved).catch(() => controller.abort(Error('storage')));
    });
    signal.throwIfAborted();
    await publish('ready', modelInfo.bytes, '', 'warming', 'ai');
    warm();
  } catch (error) {
    const paused = signal.aborted && signal.reason?.message !== 'storage';
    const saved = Math.min(modelInfo.bytes, error.saved ?? state.saved);
    await publish(paused ? 'paused' : 'error', saved, paused ? '' : problem(signal.reason || error));
  } finally {
    transfer = null;
  }
}
function scheduleIdle() {
  clearTimeout(idleTimer);
  if (!tasks.size && model) idleTimer = setTimeout(() => {
    queue = queue.then(async () => {
      if (tasks.size || warming) return;
      await release();
      if (state?.phase === 'ready') await publish('ready', modelInfo.bytes);
    }).catch(reportError);
  }, 600000);
}
function warm() {
  if (warming || state?.phase !== 'ready') return;
  clearTimeout(idleTimer);
  if (model?.isModelLoaded()) {
    scheduleIdle();
    return;
  }
  warming = new AbortController();
  const signal = warming.signal;
  queue = queue.then(async () => {
    if (signal.aborted) return;
    await publish('ready', modelInfo.bytes, '', 'warming');
    try {
      const job = { signal, status: () => {} };
      try {
        await load(job);
      } catch (error) {
        await release();
        if (!useGPU || signal.aborted || ['missingModel','unavailable'].includes(error.message)) throw error;
        useGPU = false;
        await load(job);
      }
      signal.throwIfAborted();
      await publish('ready', modelInfo.bytes, '', 'hot');
    } catch (error) {
      await release();
      if (signal.aborted) return;
      if (error.message === 'missingModel') await publish('error', 0, 'missingModel', '', 'base');
      else await publish('ready', modelInfo.bytes, 'device', 'failed');
    }
  }).catch(reportError).finally(() => { warming = null; scheduleIdle(); });
}
async function manage({ previous, command, aiMode }) {
  if (!state) {
    state = previous || { id: modelInfo.id, phase: 'absent', saved: 0 };
    const wasBusy = transferring.includes(state.phase) || state.phase === 'removing';
    if (wasBusy || state.heat) await publish(wasBusy ? 'paused' : state.phase, state.saved, state.error);
  }
  if (command === 'start') {
    if (transfer || state.phase === 'removing') return { ok: true };
    if (state.phase === 'ready') return { error: 'installed' };
    transfer = new AbortController();
    install(transfer).catch(reportError);
  } else if (command === 'pause') {
    transfer?.abort();
  } else if (command === 'remove') {
    if (transfer || state.phase === 'removing') return { error: 'busy' };
    warming?.abort();
    for (const t of tasks.values()) t.abort();
    clearTimeout(idleTimer);
    await publish('removing', state.saved, '', '', 'base');
    try {
      await queue;
      await release();
      await clearWeights();
      await publish('absent', 0);
    } catch {
      await publish('error', state.saved, 'disk');
    }
  } else if (command === 'base' || command === 'ai') {
    if (command === 'ai' && state.phase !== 'ready') return { error: 'missingModel' };
    await publish(state.phase, state.saved, state.error, state.heat, command);
    if (command === 'ai') warm();
  } else if (command === 'warm' && aiMode === 'ai' && state.heat !== 'failed') {
    warm();
  }
  return { ok: true };
}

async function release() {
  const previous = model;
  model = null;
  await previous?.exit();
}

async function bounded(operation, ms) {
  let timer;
  try {
    return await Promise.race([operation, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('timeout')), ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

async function load(job) {
  if (model) return model;
  if (typeof WebAssembly.Suspending !== 'function') throw Error('unavailable');
  const data = await readWeights(job.signal, percent => job.status('Чтение · ' + percent + '%'));
  job.signal.throwIfAborted();
  job.status(useGPU ? 'Запуск модели…' : 'Запуск на ЦП…');
  const engine = new Wllama({ default: './runtime/wllama.wasm' }, {
    logger: LoggerWithoutDebug, suppressNativeLog: true
  });
  model = engine;
  await bounded(engine.loadModel([data], {
    n_ctx: 2048, n_batch: 256, n_ubatch: 128,
    n_threads: useGPU ? 1 : Math.min(6, navigator.hardwareConcurrency || 4),
    n_gpu_layers: useGPU ? 99 : 0
  }), 55000);
  return engine;
}

// Preserve sentence context wherever possible, including multi-sentence jokes.
// Very long drafts are divided at sentence boundaries, then at word boundaries.
function split(text) {
  if (text.length <= 900) return [text];
  const chunks = [];
  let current = '';
  for (const { segment } of new Intl.Segmenter('ru', { granularity: 'sentence' }).segment(text)) {
    if (current && current.length + segment.length > 900) {
      chunks.push(current);
      current = '';
    }
    current += segment;
    while (current.length > 900) {
      const pos = current.lastIndexOf(' ', 899);
      if (pos < 1) throw Error('tooLong');
      chunks.push(current.slice(0, pos + 1));
      current = current.slice(pos + 1);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function generate(engine, input, signal, prompt) {
  const response = await bounded(engine.createChatCompletion({
    messages: [{ role: 'user', content: prompt }],
    temperature: 0, seed: 42, cache_prompt: true,
    chat_template_kwargs: { enable_thinking: false },
    max_tokens: Math.min(800, Math.max(64, input.length + 32)),
    abortSignal: signal
  }), 6000);
  signal.throwIfAborted();
  const choice = response?.choices?.[0];
  const result = choice?.message?.content?.trim();
  const times = normalizeTime(input).match(/\d{1,3}:\d\d(?::\d\d)?/g) || [];
  if (!result || choice.finish_reason !== 'stop' || !/[a-z]/i.test(result) || times.some(t => !result.includes(t)) ||
      /(?:\[(?:Source|Constraints|Background)|^\s*(?:Reply to|Replying to|Video|Topic|Translation):|<\|)/i.test(result) ||
      result.length > Math.max(80, input.length * 3) || /<｜hy_|<think>|\p{Script=Cyrillic}/u.test(result) ||
      /[\r\n]/.test(result)) throw Error('badResult');
  return result;
}

// A second *independent* translation is optional. Keep a validated primary
// result in hand and reserve time for returning it to the tab before 3 s.
async function translate(engine, input, job, single) {
  const {signal,context,review} = job;
  const info = analyze(input,context);
  const began = Date.now();
  const prepare = raw => {
    const text = repair(input,raw,info);
    return {text, changed:text!==raw, cost:assess(input,text,info)};
  };
  const primary = prepare(await generate(engine,input,signal,buildPrompt(input,context,info)));
  if (primary.changed) review.corrected++;
  const available = Math.floor(job.start + 2680 - Date.now());
  const elapsed = Date.now() - began;
  if (!single || (!info.complex && primary.cost < 2) || tasks.size > 1 ||
      available < Math.max(820,elapsed * 0.96 + 75)) return primary.text;

  job.status('Сравниваю…');
  review.tried++;
  const timeout = new AbortController();
  const scoped = AbortSignal.any([signal,timeout.signal]);
  const work = generate(engine,input,scoped,buildPrompt(input,context,info,true));
  let timer;
  const stop = new Promise(resolve => {
    timer = setTimeout(() => {
      resolve(null);
      timeout.abort();
    }, Math.min(available,1700));
  });
  try {
    const alternative = await Promise.race([work,stop]);
    signal.throwIfAborted();
    if (!alternative) return primary.text;
    const other = prepare(alternative);
    review.compared++;
    if (other.cost < primary.cost) {
      review.selected++;
      review.corrected += Number(other.changed) - Number(primary.changed);
      return other.text;
    }
    return primary.text;
  } catch (error) {
    signal.throwIfAborted();
    // An unavailable/invalid alternative must not force an online fallback.
    review.failed++;
    return primary.text;
  } finally {
    clearTimeout(timer);
    // Never run two inferences on the same engine while an abort settles.
    job.settled = work.then(() => undefined, () => undefined);
  }
}

async function processDraft(job, parts) {
  const { signal } = job;
  signal.throwIfAborted();
  // A queued translation waits for the same warm-up as the next click. Never
  // start a second model load on a failed warm-up or after a removal.
  if (state?.phase !== 'ready' || !model?.isModelLoaded()) throw Error('unavailable');
  if (parts.some(p => /<｜hy_|<\|/u.test(p))) throw Error('unsupported');
  const groups = parts.map(split);
  const needsTranslation = s => /\p{Script=Cyrillic}/u.test(s);
  const count = groups.flat().filter(needsTranslation).length;
  if (!count) throw Error('unsupported');
  for (;;) {
    try {
      const engine = await load(job);
      const results = [];
      let done = 0;
      for (const group of groups) {
        let text = '';
        for (const piece of group) {
          signal.throwIfAborted();
          if (!needsTranslation(piece)) {
            text += piece;
            continue;
          }
          job.status(count === 1 ? 'Перевод…' : 'Перевод · ' + (done + 1) + '/' + count);
          const input = piece.trim();
          const translated = await translate(engine, input, job, count === 1);
          text += piece.replace(input, () => translated);
          done++;
        }
        results.push(text);
      }
      return results;
    } catch (error) {
      if (error.message === 'badResult' || (signal.aborted && model?.isModelLoaded())) throw error;
      await release();
      signal.throwIfAborted();
      if (!useGPU || ['missingModel', 'unavailable'].includes(error.message)) throw error;
      // WebGPU may be blocked or lack enough video memory. Retry locally on CPU.
      useGPU = false;
    }
  }
}

function enqueue(id, parts, context, respond, start) {
  clearTimeout(idleTimer);
  const controller = new AbortController();
  tasks.set(id, controller);
  function status(progress) {
    if (controller.signal.aborted) return;
    chrome.runtime.sendMessage({ type: 'modelProgress', id, progress })
      .then(reply => { if (!reply?.active) controller.abort(); }, () => controller.abort());
  }
  if (warming || !model?.isModelLoaded()) status('Запуск ИИ…');
  else if (tasks.size > 1) status('В очереди…');
  // Keep the MV3 service worker active during a long cold start or CPU job.
  const heartbeat = setInterval(() => status(null), 10000);
  const review = { tried:0, compared:0, selected:0, corrected:0, failed:0 };
  const job = {signal:controller.signal, status, context, start, review};
  queue = queue.then(() => processDraft(job, parts))
    .then(results => ({ results, review }), error => ({ error: error.message || 'unavailable' }))
    .then(reply => {
      clearInterval(heartbeat);
      tasks.delete(id);
      scheduleIdle();
      respond(reply);
      return job.settled;
    });
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.tab) return false;
  if (message?.type === 'manageModel') {
    manage(message).then(respond, () => respond({ error: 'storage' }));
    return true;
  }
  if (!message?.id) return false;
  if (message.type === 'modelCancel') {
    tasks.get(message.id)?.abort();
    respond({ cancelled: true });
    return false;
  }
  if (message.type !== 'modelTranslate') return false;
  if (!state && message.previous?.id === modelInfo.id && message.previous.phase === 'ready') {
    state = { ...message.previous, heat: '' };
  }
  if (state?.phase !== 'ready' || state.heat === 'failed') {
    respond({ error: 'unavailable' });
    return false;
  }
  // warm() appends initialization to the shared queue synchronously. A cancelled
  // request leaves the warm-up running but can never modify the draft later.
  if (!model?.isModelLoaded()) warm();
  enqueue(message.id, message.parts, message.context, respond, message.start);
  return true;
});

