'use strict';

// Keep the sentence around inline timestamps, emoji and tags together. If any
// protected token changes, retry with those tokens outside the local model.
async function conversationalEnglish(parts, templates, protectedText, signal, progress, context) {
  const render = (runs, values) => runs.map(r => typeof r === 'number' ? values[r] : r).join('');
  const units = [];
  function add(text) {
    units.push(text);
    return units.length - 1;
  }
  const isPart = r => typeof r === 'number';
  const grouped = templates.map(runs => {
    const start = runs.findIndex(isPart);
    const end = runs.findLastIndex(isPart);
    if (end > start) {
      const whole = render(runs.slice(start, end + 1), parts);
      if (whole.length <= 900 && !/(?:https?:\/\/|www\.|[\n\r\ufeff\u200b]|\S@)/iu.test(whole)) {
        return [...runs.slice(0, start), add(whole), ...runs.slice(end + 1)];
      }
    }
    return runs.map(r => isPart(r) ? add(parts[r]) : r);
  });
  const exact = (source, translated) => {
    const before = source.match(protectedText) || [];
    // The model can spell out a time in digits. Only require an exact match
    // for timestamps when the draft already contained a numeric timestamp.
    const time = /^\d{1,3}:\d\d(?::\d\d)?$/;
    const hasTime = before.some(s => time.test(s));
    const after = (translated.match(protectedText) || []).filter(s => hasTime || !time.test(s));
    return before.length === after.length && before.every((s, i) => s === after[i]);
  };
  const results = await requestEnglish(units, signal, progress, context);
  if (results.every((s, i) => exact(units[i], s))) return grouped.map(r => render(r, results));
  if (units.length === parts.length) throw Error('badResult');
  const separate = await requestEnglish(parts, signal, progress, context);
  if (!separate.every((s, i) => exact(parts[i], s))) throw Error('badResult');
  return templates.map(r => render(r, separate));
}

function requestEnglish(parts, signal, progress, context) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const port = chrome.runtime.connect({ name: 'english' });
    let finished = false;
    const abort = () => finish(null, signal.reason);
    function finish(result, error) {
      if (finished) return;
      finished = true;
      signal.removeEventListener('abort', abort);
      port.disconnect();
      if (error) reject(error);
      else resolve(result);
    }
    signal.addEventListener('abort', abort, { once: true });
    port.onDisconnect.addListener(() => {
      const detail = chrome.runtime.lastError?.message;
      finish(null, Error(detail || 'unavailable'));
    });
    port.onMessage.addListener(message => {
      if (finished) return;
      if (message.progress) {
        progress(message.progress);
        return;
      }
      if (message.error) {
        finish(null, Error(message.error));
        return;
      }
      const { results } = message;
      if (!Array.isArray(results) || results.length !== parts.length ||
          results.some(t => typeof t !== 'string' || !t.trim())) {
        finish(null, Error('badResult'));
      } else {
        finish(results);
      }
    });
    progress('Перевод…');
    port.postMessage({ parts, context, started });
  });
}
