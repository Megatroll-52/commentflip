'use strict';

const translateDraft = (() => {
  const protectedText = /(?:https?:\/\/|www\.)[^\s]+|[\p{L}\d._%+\-]+@[\p{L}\d.\-]+\.[\p{L}]{2,}|[@#][\p{L}\p{M}\p{N}_.\-]+|\d{1,3}:\d\d(?::\d\d)?|\p{RGI_Emoji}|[\r\n\u200b\ufeff]+/gv;

  async function detect(text) {
    const { languages: guesses, isReliable } = await chrome.i18n.detectLanguage(text);
    const guess = guesses[0]?.language.split('-')[0];
    if (isReliable && /^[a-z]{2,3}$/.test(guess) && guess !== 'und') return guess;
    // Chrome often returns "und" for short comments such as "Круто!".
    if (/[іїєґ]/i.test(text)) return 'uk';
    if (/ў/i.test(text)) return 'be';
    if (/[әғқңөұүһ]/i.test(text)) return 'kk';
    if (/\p{Script=Cyrillic}/u.test(text)) return 'ru';
    if (/[ぁ-ヿ]/.test(text)) return 'ja';
    if (/\p{Script=Han}/u.test(text)) return 'zh';
    if (/\p{Script=Hangul}/u.test(text)) return 'ko';
    if (/\p{Script=Arabic}/u.test(text)) return 'ar';
    if (/^[a-z]{2,3}$/.test(guess) && guess !== 'und') return guess;
    return 'en';
  }

  // MyMemory accepts up to 500 UTF-8 bytes. Keep all separators outside requests.
  const encoder = new TextEncoder();
  function chunks(text) {
    const pieces = [];
    let size = 0, start = 0, lastSpace = -1, index = 0;
    for (const char of text) {
      const weight = encoder.encode(char).length;
      if (size + weight > 500) {
        start = lastSpace > start ? lastSpace : index;
        pieces.push(start);
        size = encoder.encode(text.slice(start, index)).length;
      }
      if (/\s/.test(char)) lastSpace = index;
      size += weight;
      index += char.length;
    }
    pieces.push(text.length);
    return pieces.map((end, i) => text.slice(pieces[i - 1] ?? 0, end));
  }

  function decodeEntities(text) {
    const known = { amp: '&', quot: '"', apos: "'", gt: '>', lt: '<', nbsp: '\u00a0' };
    return text.replace(/&(amp|quot|apos|gt|lt|nbsp|#\d{1,7}|#x[\da-fA-F]{1,6});/g,
      (whole, code) => {
        if (Object.hasOwn(known, code)) return known[code];
        const n = code[1] === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
        return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff)
          ? String.fromCodePoint(n) : whole;
      });
  }

  async function online(parts, from, to, signal, progress) {
    const unique = [...new Set(parts.flatMap(chunks).map(s => s.trim()).filter(s => /\p{L}/u.test(s)))];
    if (unique.length > 40 || unique.join('').length > 5000) throw Error('tooLong');
    const results = new Map();
    for (const text of unique) {
      signal.throwIfAborted();
      progress('MyMemory' + (unique.length > 1 ? ' · ' + (results.size + 1) + '/' + unique.length : '…'));
      const reply = await chrome.runtime.sendMessage({ type: 'translate', text, from, to });
      if (!reply?.result) throw Error(reply?.error || 'badResult');
      const value = decodeEntities(reply.result).trim();
      if (!value) throw Error('badResult');
      results.set(text, value);
    }
    return parts.map(text => chunks(text).map(piece => {
      const key = piece.trim();
      return results.has(key) ? piece.replace(key, () => results.get(key)) : piece;
    }).join(''));
  }

  async function local(parts, from, to, signal, progress) {
    if (!globalThis.Translator) throw Error('unavailable');
    const options = { sourceLanguage: from, targetLanguage: to };
    const state = await Translator.availability(options);
    if (state === 'unavailable') throw Error('unavailable');
    signal.throwIfAborted();
    if (state !== 'available') progress('Подготовка языка…');
    const timeout = AbortSignal.timeout(to === 'en' ? (state === 'available' ? 1500 : 750) : 45000);
    const scoped = AbortSignal.any([signal, timeout]);
    const translator = await Translator.create({
      ...options, signal: scoped,
      monitor(monitor) {
        monitor.addEventListener('downloadprogress', e => {
          if (!scoped.aborted) progress('Загрузка языка · ' + Math.round(e.loaded * 100) + '%');
        });
      }
    });
    try {
      const results = [];
      for (const text of parts) {
        scoped.throwIfAborted();
        progress(parts.length > 1 ? 'Перевод · ' + (results.length + 1) + '/' + parts.length : 'Перевод…');
        const result = (await translator.translate(text, { signal: scoped })).trim();
        if (!result) throw Error('badResult');
        results.push(result);
      }
      return results;
    } finally {
      translator.destroy();
    }
  }

  return async (originals, target, signal, progress, fallback, options = {}) => {
    const aiDeadline = options.ai ? (options.aiDeadline ?? performance.now() + 3000) : 0;
    const parts = [];
    const templates = originals.map(line => {
      const runs = [];
      let offset = 0;
      function addText(s) {
        const text = s.trim();
        if (!/\p{L}/u.test(text)) {
          runs.push(s);
          return;
        }
        const start = s.indexOf(text);
        runs.push(s.slice(0, start), parts.length, s.slice(start + text.length));
        parts.push(text);
      }
      for (const match of line.matchAll(protectedText)) {
        addText(line.slice(offset, match.index));
        runs.push(match[0]);
        offset = match.index + match[0].length;
      }
      addText(line.slice(offset));
      return runs;
    });
    if (!parts.length) throw Error('empty');
    const from = await detect(parts.join(' '));
    signal.throwIfAborted();
    if (from === target) throw Error('same');
    async function runEngine(texts) {
      try {
        return await local(texts, from, target, signal, progress);
      } catch {
        signal.throwIfAborted();
        return online(texts, from, target, signal, progress);
      }
    }
    let results;
    // Chrome can label short Russian comments as another Cyrillic language
    // even at 100% confidence. Let the multilingual model read the source
    // directly in ambiguous cases. Keep the original code for the basic route.
    const ambiguous = options.ai && ['be','uk','ky','kk','bg','mk','sr'].includes(from) &&
      parts.join(' ').length < 240 && /[а-яё]/iu.test(parts.join(' ')) &&
      !/[\p{Script=Cyrillic}--[а-яё]]/iv.test(parts.join(' '));
    if ((from === 'ru' || ambiguous) && target === 'en' && options.ai) {
      try {
        const remaining = Math.floor(aiDeadline - performance.now());
        if (remaining <= 0) throw Error('aiTimeout');
        const budget = AbortSignal.timeout(remaining);
        const scoped = AbortSignal.any([signal, budget]);
        const output = await conversationalEnglish(parts, templates, protectedText, scoped, progress, options.context);
        scoped.throwIfAborted();
        if (performance.now() > aiDeadline) throw Error('aiTimeout');
        return output;
      } catch (error) {
        signal.throwIfAborted();
        if (!chrome.runtime?.id) throw Error('context');
        const late = error.name === 'TimeoutError' || error.message === 'aiTimeout' || performance.now() >= aiDeadline;
        fallback?.(late ? 'slow' : error.message === 'badResult' ? 'invalid' : 'unavailable');
        progress('Базовый…');
        results = await runEngine(parts);
      }
    } else {
      results = await runEngine(parts);
    }
    signal.throwIfAborted();
    return templates.map(runs => runs.map(run => typeof run === 'number' ? results[run] : run).join(''));
  };
})();
