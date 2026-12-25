'use strict';

(() => {
  const boxes = 'ytd-commentbox, yt-commentbox-view-model, ytd-comment-simplebox-renderer';
  const editable = '#contenteditable-root, [contenteditable="true"], [contenteditable="plaintext-only"], textarea';
  const active = new Map();
  const commentSelector = 'ytd-comment-view-model, ytd-comment-renderer, yt-comment-view-model';
  const replyTargets = new WeakMap();
  // Some YouTube variants mount the editor next to the comment rather than in it.
  document.addEventListener('click', event => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const replyButton = event.target.closest('#reply-button-end, #reply-button, button[aria-label="Ответить"], button[aria-label="Reply"]');
    if (!replyButton || replyButton.closest(boxes)) return;
    const comment = replyButton.closest(commentSelector);
    const thread = comment?.closest('ytd-comment-thread-renderer');
    if (thread) replyTargets.set(thread, comment);
  }, true);
  let language = 'en';
  let storageFailed = false;
  let aiMode = 'base';
  let aiState = { phase: 'absent', saved: 0 };
  let lastWarm = 0;
  let modelRequest = '';
  let aiError = '';

  function renderMode() {
    for (const controller of active.values()) controller.updateMode();
  }
  async function manageAI(command) {
    if (modelRequest && command !== 'sync') return;
    if (command !== 'sync' && command !== 'warm') modelRequest = command;
    aiError = '';
    renderMode();
    try {
      const result = await chrome.runtime.sendMessage({ type: 'manageAI', command });
      if (!result?.ok) throw Error('unavailable');
    } catch {
      aiError = !chrome.runtime?.id ? messages.context :
        'Не удалось изменить режим. Обновите страницу и повторите попытку.';
    } finally {
      if (modelRequest === command) modelRequest = '';
      renderMode();
    }
  }
  function prepareModel() {
    if (language !== 'en' || aiMode !== 'ai' || aiState.phase !== 'ready' ||
        aiState.heat === 'failed' || Date.now() - lastWarm < 15000) return;
    lastWarm = Date.now();
    manageAI('warm');
  }

  // Use only visible text belonging to this video and this specific reply.
  // Never include the rest of the thread or another editable draft.
  function localContext(box) {
    const shorts = location.pathname.startsWith('/shorts/');
    const current = shorts ? document.querySelector('ytd-reel-video-renderer[is-active]') :
      document.querySelector('ytd-watch-flexy:not([hidden]) ytd-watch-metadata');
    const heading = current?.querySelector('#title h1, h1, #title, yt-shorts-video-title-view-model');
    const title = heading?.innerText || document.title.replace(/^(\(\d+\)\s*)?/, '').replace(/\s*-\s*YouTube\s*$/, '');
    const thread = box.closest('ytd-comment-thread-renderer');
    const selected = thread && replyTargets.get(thread);
    const comment = box.closest(commentSelector) ||
      (selected?.isConnected && thread.contains(selected) ? selected : null) ||
      (box.closest('#reply-dialog, [is-reply]') && thread?.querySelector(commentSelector));
    let source = comment?.querySelector('#content-text, yt-attributed-string#content-text, .yt-core-attributed-string--white-space-pre-wrap');
    if (source && (!source.getClientRects().length || source.closest(commentSelector) !== comment ||
        source.closest('[contenteditable], textarea, ytd-commentbox'))) source = null;
    const clean = (s, limit) => (s || '').replace(/https?:\/\/\S+|@\S+/gu, '')
      .replace(/\s+/g, ' ').trim().slice(0, limit);
    return { title: clean(title, 120), reply: clean(source?.innerText, 220) };
  }
  const messages = {
    empty: 'Добавьте текст для перевода. Ссылки, упоминания и эмодзи останутся без изменений.',
    same: 'Похоже, текст уже на выбранном языке. Можно выбрать другой язык.',
    identical: 'Перевод совпал с оригиналом. Попробуйте выбрать другой язык.',
    network: 'Нет связи с переводчиком. Проверьте интернет и повторите попытку.',
    timeout: 'Переводчик не ответил вовремя. Попробуйте ещё раз.',
    deadline: 'За 5 секунд перевод не успел завершиться. Текст сохранён. Попробуйте ещё раз.',
    quota: 'Лимит MyMemory исчерпан. Повторите попытку позже.',
    tooLong: 'Для онлайн-перевода текст слишком длинный. Сократите комментарий и попробуйте снова.',
    tooBig: 'Перевод не помещается в поле YouTube. Сократите комментарий и попробуйте снова.',
    unsupported: 'Для этой пары языков перевод недоступен. Выберите другой язык.',
    badResult: 'Переводчик не вернул текст. Попробуйте ещё раз.',
    service: 'Сервис перевода недоступен. Попробуйте позже.',
    changed: 'Черновик изменился. Нажмите «Перевести» ещё раз.',
    context: 'Расширение обновилось. Сохраните черновик и обновите страницу.',
    storage: 'Chrome не сохранил выбор языка. В этой вкладке он продолжит работать.'
  };

  function notifyLanguage() {
    for (const controller of active.values()) controller.refresh();
  }
  async function selectLanguage(code) {
    language = code;
    notifyLanguage();
    prepareModel();
    try {
      await chrome.storage.local.set({ target: code });
      storageFailed = false;
    } catch {
      storageFailed = true;
      for (const controller of active.values()) controller.note(messages.storage);
    }
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.aiMode || changes.aiState)) {
      if (changes.aiMode) aiMode = changes.aiMode.newValue || 'base';
      if (changes.aiState) aiState = changes.aiState.newValue || { phase: 'absent', saved: 0 };
      renderMode();
    }
    const code = changes.target?.newValue;
    if (area === 'local' && Object.hasOwn(languages, code) && code !== language) {
      language = code;
      notifyLanguage();
    }
  });
  chrome.storage.local.get(['target','aiState','aiMode']).then(({ target, aiState: state, aiMode: mode }) => {
    if (Object.hasOwn(languages, target)) language = target;
    if (state?.id === modelInfo.id) {
      aiState = state;
      aiMode = mode || 'base';
      if (state.heat || ['checking','downloading','retrying','removing'].includes(state.phase)) manageAI('sync');
    }
    notifyLanguage();
    if (document.activeElement?.matches(editable)) prepareModel();
  }).catch(() => {
    storageFailed = true;
    for (const controller of active.values()) controller.note(messages.storage);
  });

  // Keep YouTube's non-editable mention chips, links, line breaks and custom emoji in place.
  function fields(editor) {
    if (editor instanceof HTMLTextAreaElement) return [editor];
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    const result = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement.closest('a, [contenteditable="false"], [aria-hidden="true"], yt-emoji, yt-img-shadow')) {
        result.push(node);
      }
    }
    return result;
  }
  const read = node => node instanceof HTMLTextAreaElement ? node.value : node.data;
  const fingerprint = editor => editor instanceof HTMLTextAreaElement ? editor.value : editor.innerText;

  function mount(box, editor) {
    let history = null, job = null, writing = false, statusTimer;
    let progress = '', isEmpty, footer, buttons;
    const controls = buildControls(act, restore, selectLanguage, manageAI);
    const { host, close } = controls;
    const notice = document.createElement('div');
    notice.lang = 'ru';
    notice.setAttribute('role', 'status');
    notice.dataset.ytTranslateMessage = '';
    notice.style.cssText = 'font:400 13px/18px Roboto,Arial,sans-serif;overflow-wrap:anywhere;margin:4px 0 6px;direction:ltr;text-align:left;';
    notice.hidden = true;
    const lifecycle = new AbortController();
    const options = { signal: lifecycle.signal };

    function note(text = '', temporary = false) {
      clearTimeout(statusTimer);
      statusTimer = null;
      if (!text && notice.hidden) return;
      notice.textContent = text;
      notice.hidden = !text;
      notice.style.color = document.documentElement.hasAttribute('dark') ? '#ddd' : '#454545';
      if (temporary) statusTimer = setTimeout(() => note(), 4500);
    }

    function layout() {
      const next = box.querySelector('#footer') || box.querySelector('#buttons');
      const fallback = box.querySelector('#creation-box') || editor;
      if (next !== footer) {
        sizes.disconnect();
        footer = next;
        buttons = footer?.querySelector('#buttons') || null;
        sizes.observe(footer || fallback);
        if (buttons) sizes.observe(buttons);
      }
      const width = (footer || fallback).clientWidth;
      let room = width;
      if (footer) {
        for (const child of footer.children) {
          if (child !== host && child.id !== 'footer-text') room -= child.offsetWidth;
        }
      }
      // YouTube keeps Cancel and Submit together in #buttons. Let that group
      // wrap when necessary, preserving the position of the editor tools.
      const toolsRoom = room + (buttons?.offsetWidth || 0);
      const en = (job?.target || language) === 'en';
      const wrap = buttons?.parentElement === footer && toolsRoom >= 186 && room < (en ? 338 : 250);
      const ownRow = !footer || (!wrap && room < (en ? 305 : 220)) || (footer.id === 'buttons' && width < 520);
      const space = ownRow ? width : wrap ? toolsRoom - 24 : room - 24;
      host.toggleAttribute('data-wrap', wrap);
      host.toggleAttribute('data-tight', en ? space < 286 : wrap && toolsRoom < 220);
      host.toggleAttribute('data-small', en ? space < 248 : ownRow && width < 205);
      host.toggleAttribute('data-own-row', ownRow);
      if (!footer) {
        if (fallback.nextElementSibling !== host) fallback.after(host);
        if (host.nextElementSibling !== notice) host.after(notice);
        return;
      }
      if (ownRow) {
        if (footer.previousElementSibling !== host) footer.before(host);
      } else {
        const ref = footer.querySelector(':scope > #footer-text, :scope > #buttons, :scope > #cancel-button');
        if (host.parentElement !== footer || host.nextElementSibling !== ref) footer.insertBefore(host, ref);
      }
      const anchor = ownRow ? host : footer;
      if (anchor.previousElementSibling !== notice) anchor.before(notice);
    }

    const sizes = new ResizeObserver(layout);
    function updateMode() {
      controls.mode({ state: aiState, aiMode, pending: modelRequest, error: aiError,
        hidden: (job?.target || language) !== 'en', busy: !!job });
    }
    function render() {
      updateMode();
      controls.render({
        code: job?.target || language, busy: !!job, translatedTo: history?.target,
        progress, empty: isEmpty
      });
    }
    function refresh() {
      if (!job) note();
      layout();
      render();
    }
    function stop() {
      job?.controller.abort();
      job = null;
      progress = '';
    }
    function changed() {
      if (writing) return;
      const interrupted = !!job;
      const reset = !!history;
      stop();
      history = null;
      const empty = !fields(editor).some(node => /[^\s\u200b\ufeff]/.test(read(node)));
      if (isEmpty !== empty || reset || interrupted) {
        isEmpty = empty;
        render();
      }
      if (interrupted) note(messages.changed, true);
      else if (!statusTimer) note();
    }
    function write(nodes, values) {
      if (nodes.some(node => !editor.contains(node)) || !editor.isConnected) throw Error('changed');
      const maximum = editor.closest('[maxlength]')?.getAttribute('maxlength') || 10000;
      const delta = nodes.reduce((sum, node, i) => sum + values[i].length - read(node).length, 0);
      const length = editor instanceof HTMLTextAreaElement ? editor.value.length : editor.textContent.length;
      if (length + delta > Number(maximum) && delta > 0) throw Error('tooBig');
      writing = true;
      try {
        const focused = document.activeElement === editor || document.activeElement === host;
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          if (node instanceof HTMLTextAreaElement) node.value = values[i];
          else if (node.data !== values[i]) node.data = values[i];
        }
        if (focused) {
          editor.focus({ preventScroll: true });
          if (editor instanceof HTMLTextAreaElement) editor.setSelectionRange(editor.value.length, editor.value.length);
          else getSelection()?.collapse(editor, editor.childNodes.length);
        }
        // Let the site update its internal draft, character count and submit button.
        editor.dispatchEvent(new InputEvent('input', {
          bubbles: true, composed: true, inputType: 'insertReplacementText', data: null
        }));
        mutations.takeRecords();
      } finally {
        writing = false;
      }
    }

    function matches(record) {
      return record.after === fingerprint(editor) && record.nodes.every(node => editor.contains(node));
    }
    function restore() {
      if (!history || job) return;
      try {
        if (!matches(history)) throw Error('changed');
        write(history.nodes, history.originals);
        history = null;
        note();
        controls.announce('Оригинал восстановлен');
      } catch (error) {
        if (error.message === 'changed') history = null;
        note(messages[error.message] || messages.service);
      }
      render();
    }

    async function act() {
      if (job) {
        stop();
        note('Перевод остановлен. Текст сохранён.', true);
        render();
        return;
      }
      if (history?.target === language) return restore();
      if (isEmpty) return note(messages.empty);
      if (!chrome.runtime?.id) return note(messages.context);
      if (history && !matches(history)) history = null;
      const nodes = history?.nodes || fields(editor);
      const originals = history?.originals || nodes.map(read);
      const before = fingerprint(editor);
      const url = location.href;
      const request = { target: language, controller: new AbortController() };
      const useAI = language === 'en' && aiMode === 'ai' && aiState.phase === 'ready';
      const ends = performance.now() + 4800;
      job = request;
      progress = 'Перевод…';
      note();
      render();
      let timer;
      try {
        const translation = translateDraft(originals, request.target, request.controller.signal, label => {
          if (request !== job) return;
          progress = label;
          render();
          controls.announce(label);
          if (host.hasAttribute('data-small')) note(label + ' Нажмите ещё раз для остановки.');
        }, reason => {
          if (request !== job) return;
          request.fallback = reason === 'slow' ? 'ИИ не успел за 3 секунды.' :
            reason === 'invalid' ? 'Ответ ИИ не прошёл проверку.' : 'ИИ пока недоступен.';
          note(request.fallback + ' Перехожу на базовый перевод.');
        }, { ai: useAI, aiDeadline: ends - 1800, context: useAI ? localContext(box) : undefined });
        const translated = request.target !== 'en' ? await translation :
          await Promise.race([translation, new Promise((_, reject) => {
            timer = setTimeout(() => {
              const error = Error('deadline');
              request.controller.abort(error);
              reject(error);
            }, Math.max(0, ends - performance.now()));
          })]);
        if (request !== job) return;
        if (request.target === 'en' && performance.now() > ends) throw Error('deadline');
        if (before !== fingerprint(editor) || url !== location.href || !editor.getClientRects().length ||
            editor.matches(':disabled, [contenteditable="false"]')) throw Error('changed');
        if (translated.every((s, i) => s === originals[i])) throw Error('identical');
        write(nodes, translated);
        history = { nodes, originals, translated, target: request.target, after: fingerprint(editor) };
        if (request.fallback) {
          note(request.fallback + ' Использован базовый перевод.', true);
        } else if (request.target === 'en' && translated.some((text, index) =>
            (text.match(/\d{1,3}:\d\d(?::\d\d)?/g) || []).some(time => !originals[index].includes(time)))) {
          note('Проверьте время перед отправкой. Переводчик записал его цифрами и мог ошибиться.');
        } else note();
        controls.announce('Переведено. Можно вернуть оригинал до следующей правки.');
      } catch (error) {
        if (request !== job) return;
        const reason = !chrome.runtime?.id ? 'context' :
          request.target === 'en' && performance.now() >= ends ? 'deadline' : error.message;
        note(messages[reason] || messages.service);
      } finally {
        clearTimeout(timer);
        if (request === job) {
          job = null;
          render();
        }
      }
    }

    const mutations = new MutationObserver(() => {
      if (history && !job && history.after === fingerprint(editor)) {
        // YouTube can rebuild text nodes while updating a mention or the caret.
        const current = fields(editor);
        if (current.length === history.translated.length &&
            current.every((node, i) => read(node) === history.translated[i])) {
          history.nodes = current;
          return;
        }
      }
      changed();
    });
    mutations.observe(editor, { childList: true, subtree: true, characterData: true });
    editor.addEventListener('input', changed, options);
    editor.addEventListener('focus', prepareModel, options);
    editor.addEventListener('input', prepareModel, options);
    box.addEventListener('click', e => {
      if (e.target.closest?.('#submit-button, #cancel-button')) {
        stop();
        close();
        if (e.target.closest('#cancel-button')) history = null;
        note();
        render();
      }
    }, options);
    layout();
    changed();
    if (storageFailed) note(messages.storage);
    return {
      box, host, layout, refresh, note, updateMode,
      destroy() {
        stop();
        close();
        clearTimeout(statusTimer);
        lifecycle.abort();
        mutations.disconnect();
        sizes.disconnect();
        notice.remove();
        host.remove();
      }
    };
  }

  function register(editor) {
    if (!editor.isConnected || active.has(editor) ||
        editor.matches('[contenteditable="false"], :disabled')) return;
    const box = editor.closest(boxes);
    if (!box || box.closest('[is-backstage-post], ytd-backstage-post-dialog-renderer') ||
        box.querySelector(editable) !== editor) return;
    active.set(editor, mount(box, editor));
  }
  function scan(root) {
    if (root.matches(editable)) register(root);
    for (const editor of root.querySelectorAll(editable)) register(editor);
  }
  function cleanup(all = false) {
    for (const [editor, controller] of active) {
      if (all || !editor.isConnected || editor.closest(boxes) !== controller.box) {
        controller.destroy();
        active.delete(editor);
      }
    }
  }
  const page = new MutationObserver(records => {
    if (active.size) cleanup();
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1 && node.isConnected && !node.hasAttribute('data-yt-translate')) scan(node);
      }
    }
    for (const controller of active.values()) {
      if (!controller.host.isConnected) controller.layout();
    }
  });
  page.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('focusin', e => {
    if (e.target.matches?.(editable)) register(e.target);
  }, true);
  document.addEventListener('yt-navigate-start', () => cleanup(true));
  document.addEventListener('yt-navigate-finish', () => scan(document.body));
  scan(document.body);
})();
