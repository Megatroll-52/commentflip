'use strict';

const buildControls = (() => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :host {
      --ink: #0f0f0f;
      --muted: #606060;
      --surface: #fff;
      --wash: rgba(0,0,0,.055);
      --hover: rgba(0,0,0,.085);
      --line: rgba(0,0,0,.14);
      --blue: #065fd4;
      color-scheme: light;
      display: inline-flex;
      align-items: center;
      flex: none;
      /* Match the visible gap between the emoji and GIF icons. YouTube's
         empty #attachments container still has a negative start margin. */
      margin-inline: 17px 6px;
      direction: ltr;
      vertical-align: middle;
    }
    :host([data-own-row]) {
      display: flex;
      margin: 4px 0;
      width: fit-content;
    }
    :host-context(html[dark]) {
      --ink: #f1f1f1;
      --muted: #aaa;
      --surface: #282828;
      --wash: rgba(255,255,255,.10);
      --hover: rgba(255,255,255,.12);
      --line: rgba(255,255,255,.19);
      --blue: #3ea6ff;
      color-scheme: dark;
    }
    :host, button, input, .popup, .message {
      color: var(--ink);
      font: 500 14px/20px Roboto, Arial, sans-serif;
      letter-spacing: normal;
      text-transform: none;
    }
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }
    button {
      border: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      background: transparent;
      padding: 0 16px;
      height: 36px;
      white-space: nowrap;
      cursor: pointer;
      user-select: none;
      transition: background-color 100ms;
    }
    button:focus-visible, input:focus-visible { outline: 2px solid var(--blue); outline-offset: -2px; }
    button:enabled:hover, button[aria-expanded=true] { background-color: var(--hover); }
    button:enabled:active { background-color: var(--line); }
    button:disabled { color: var(--muted); cursor: default; }
    .pill {
      display: inline-flex;
      align-items: center;
      border-radius: 14px;
      background: color-mix(in srgb, var(--wash) 65%, transparent);
    }
    .pill button, .undo {
      position: relative;
      height: 28px;
      font-size: 12px;
      line-height: 16px;
      color: color-mix(in srgb, var(--ink) 76%, var(--muted));
    }
    /* Keep the same vertical click target as YouTube's adjacent controls. */
    .pill button::after, .undo::after {
      content: '';
      position: absolute;
      inset: -4px 0;
    }
    .pill button:enabled:hover, .undo:hover { color: var(--ink); }
    .action { border-radius: 14px 0 0 14px; padding: 0 9px; gap: 5px; }
    .action:disabled { opacity: .72; }
    .pill .language { font-size: 11px; gap: 2px; padding: 0 8px; border-radius: 0 14px 14px 0; }
    .action svg, .undo svg { width: 16px; height: 16px; }
    .language svg { width: 13px; height: 13px; }
    .rule { height: 14px; width: 1px; background: var(--line); }
    .undo { border-radius: 14px; width: 28px; padding: 0; margin-left: 4px; }
    :host([data-wrap]) { min-width: 190px; min-height: 36px; }
    :host([data-tight]) { min-width: 0; margin-inline-end: 0; }
    :host([data-tight]) .action svg { display: none; }
    :host([data-tight]) .action { padding-inline: 7px; }
    :host([data-small]) .action span { display: none; }
    svg { display: block; width: 20px; height: 20px; flex: none; }
    .spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--line);
            border-top-color: var(--ink); animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .popup {
      position: fixed; inset: auto; z-index: 2147483647; margin: 0; padding: 0;
      border: none; width: min(262px, 96vw); border-radius: 12px;
      background: var(--surface); box-shadow: 0 4px 28px rgba(0,0,0,.22);
      overflow: hidden;
    }
    .popup:popover-open { display: flex; flex-direction: column; }
    .heading { margin: 0; padding: 14px 16px 10px; font-size: 16px; line-height: 22px; font-weight: 500; }
    input {
      background: var(--wash); color: var(--ink); border: none; margin: 0 12px 10px;
      border-radius: 18px; height: 34px; flex: none; padding: 0 13px; font-weight: 400;
    }
    input::placeholder { color: var(--muted); }
    .list { overflow: auto; scrollbar-width: thin; overscroll-behavior: contain; padding: 4px 0 8px; border-top: 1px solid var(--line); }
    .item { display: flex; width: 100%; justify-content: flex-start; height: 39px; font-weight: 400; gap: 12px; }
    .item[aria-checked=true] { font-weight: 500; background-color: var(--wash); }
    .item .code { font-size: 12px; color: var(--muted); width: 22px; text-align: left; }
    .item svg { margin-left: auto; }
    .empty { margin: 10px 16px 14px; color: var(--muted); font-weight: 400; }
    .sr { width: 1px; height: 1px; overflow: hidden; position: absolute; clip-path: inset(50%); }
    .mode {
      position: relative; height: 28px; padding: 0 7px 0 9px; margin-left: 6px; gap: 4px;
      border-radius: 14px; font-size: 12px; line-height: 16px; font-variant-numeric: tabular-nums;
      color: color-mix(in srgb, var(--ink) 76%, var(--muted));
      background: color-mix(in srgb, var(--wash) 65%, transparent);
    }
    .mode::after { content: ''; position: absolute; inset: -4px 0; }
    .mode svg { width: 15px; height: 15px; }
    .mode svg:last-child { width: 13px; height: 13px; }
    .mode .spin { width: 12px; height: 12px; border-top-color: var(--blue); }
    .mode[data-ai] { color: var(--blue); background: color-mix(in srgb, var(--blue) 11%, transparent); }
    .mode[data-error]::before {
      content: ''; position: absolute; right: 1px; top: 1px; border-radius: 50%;
      width: 6px; height: 6px; background: #f59135;
    }
    :host([data-tight]) .mode { margin-left: 4px; gap: 2px; padding-inline: 6px; }
    :host([data-small]) .mode svg:first-child { display: none; }
    :host([data-small]) .action svg { display: block; }
    :host([data-small]) .pill .language { padding-inline: 5px; }
    :host([data-small]) .action { padding-inline: 6px; }
    .modes { width: min(312px, calc(100vw - 16px)); overflow-y: auto; overscroll-behavior: contain; }
    .modes .heading { border-bottom: 1px solid var(--line); padding: 13px 16px; }
    .modeChoice {
      width: 100%; height: auto; padding: 12px 16px; gap: 12px; flex: none;
      white-space: normal; text-align: left; justify-content: flex-start;
    }
    .modeChoice:disabled { color: var(--ink); }
    .modeChoice[aria-checked=true] > svg { color: var(--blue); }
    .copy { flex: 1; display: grid; gap: 2px; }
    .copy small, .explain, .notice { color: var(--muted); font: 400 12px/16px Roboto, Arial, sans-serif; }
    .explain { margin: 0; padding: 10px 16px 12px; border-top: 1px solid var(--line); }
    .notice { color: var(--ink); margin: 0 16px 10px; }
    .commands { display: flex; gap: 6px; align-items: center; margin: 0 16px 12px 48px; }
    .commands button { height: 30px; border-radius: 16px; padding: 0 12px; font-size: 13px; gap: 6px; }
    .commands .primary { color: var(--blue); background-color: color-mix(in srgb, var(--blue) 12%, transparent); }
    .commands .primary:hover { background-color: color-mix(in srgb, var(--blue) 21%, transparent); }
    .commands .secondary { color: var(--muted); }
    .commands svg { width: 16px; height: 16px; }
    .meter { margin: 0 16px 12px 48px; flex: none; height: 4px; background: var(--line); border-radius: 4px; overflow: hidden; }
    .meter i { display: block; height: 100%; background: var(--blue); transition: width .25s; }
    .modeChoice .spin { margin-right: 3px; }
    .modeChoice small { font-variant-numeric: tabular-nums; }
    @media (prefers-reduced-motion: reduce) {
      button, .meter i { transition: none; }
      .spin { animation: none; border-color: var(--muted); }
    }
  `);

  function make(tag, cls, label) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label) node.textContent = label;
    if (tag === 'button') node.type = 'button';
    return node;
  }

  const paths = {
    ai: 'M10 3C9 10 8 11 2 12c6 1 7 2 8 9 1-7 2-8 8-9-6-1-7-2-8-9ZM19 2v6m-3-3h6',
    bolt: 'M14 2 4.5 14h6L10 22l9.5-12h-6L14 2Z',
    get: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    translate: 'M2 5h12M8 2v3M4.5 8c1.3 3.1 3.8 5.7 6.7 7.6M12 5c-.8 5.1-4.9 10.1-9.1 12.5M12 22l4.7-12 4.7 12M13.6 18h6.2',
    undo: 'M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2',
    down: 'm5 9 7 7 7-7',
    check: 'm4 12 5 5L20 6'
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', paths[name]);
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('fill', 'none');
    svg.append(path);
    return svg;
  }

  return function controls(onAction, onUndo, onLanguage, onMode) {
    const host = make('span');
    host.dataset.ytTranslate = '';
    host.lang = 'ru';
    host.translate = false;
    const root = host.attachShadow({ mode: 'open' });
    root.adoptedStyleSheets = [sheet];
    const pill = make('div', 'pill');
    const action = make('button', 'action');
    const language = make('button', 'language');
    const undo = make('button', 'undo');
    undo.append(icon('undo'));
    undo.title = 'Вернуть оригинал';
    undo.setAttribute('aria-label', undo.title);
    language.setAttribute('aria-haspopup', 'dialog');
    language.setAttribute('aria-expanded', 'false');
    pill.append(action, make('span', 'rule'), language);
    const live = make('span', 'sr');
    live.setAttribute('role', 'status');
    const menu = make('div', 'popup');
    menu.popover = 'auto';
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', 'Язык перевода');
    const search = make('input');
    search.type = 'search';
    search.placeholder = 'Найти язык';
    search.autocomplete = 'off';
    search.setAttribute('aria-label', search.placeholder);
    const list = make('div', 'list');
    list.setAttribute('role', 'radiogroup');
    list.setAttribute('aria-label', 'Язык перевода');
    menu.append(make('h2', 'heading', 'Язык перевода'), search, list);
    const trigger = make('button','mode');
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    const modes = make('div','popup modes');
    modes.popover = 'auto';
    modes.setAttribute('role', 'dialog');
    modes.setAttribute('aria-label', 'Режим перевода');
    const choices = make('div');
    choices.setAttribute('role', 'radiogroup');
    choices.setAttribute('aria-label', 'Режим перевода');
    function choice(symbol, label, command) {
      const btn = make('button','modeChoice ' + command);
      btn.setAttribute('role','radio');
      const copy = make('span','copy');
      const description = make('small');
      copy.append(make('span','',label),description);
      const mark = icon('check');
      btn.append(icon(symbol), copy, mark);
      btn.onclick = e => {
        if (!e.isTrusted) return;
        onMode(command);
      };
      choices.append(btn);
      return { btn, description, mark };
    }
    const base = choice('bolt', 'Базовый', 'base');
    base.description.textContent = 'Переводчик Chrome или MyMemory';
    const local = choice('ai', 'Локальный ИИ', 'ai');
    const commands = make('div','commands');
    const meter = make('div','meter');
    const fill = make('i');
    meter.append(fill);
    meter.setAttribute('role', 'progressbar');
    meter.setAttribute('aria-label', 'Загрузка модели');
    const notice = make('p','notice');
    notice.setAttribute('role', 'status');
    const explain = make('p','explain');
    modes.append(make('h2','heading','Режим перевода'), choices, meter, commands, notice, explain);
    root.append(pill, trigger, undo, live, menu, modes);

    let target;
    const close = () => {
      for (const layer of [menu, modes]) if (layer.matches(':popover-open')) layer.hidePopover();
    };
    const position = () => {
      const ai = modes.matches(':popover-open');
      const layer = ai ? modes : menu;
      if (!layer.matches(':popover-open')) return;
      const rect = (ai ? trigger : language).getBoundingClientRect();
      if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) return close();
      const up = innerHeight - rect.bottom < 365 && rect.top > innerHeight - rect.bottom;
      const space = (up ? rect.top : innerHeight - rect.bottom) - 16;
      layer.style.maxHeight = Math.min(370, Math.max(140, space)) + 'px';
      layer.style.left = Math.max(6, Math.min(innerWidth - layer.offsetWidth - 8, rect.right - layer.offsetWidth)) + 'px';
      layer.style.top = up ? 'auto' : (rect.bottom + 6) + 'px';
      layer.style.bottom = up ? (innerHeight - rect.top + 6) + 'px' : 'auto';
    };

    const size = (modelInfo.bytes / 1e9).toFixed(2).replace('.', ',') + ' ГБ';
    const modelName = modelInfo.name + ' · ' + size;
    let lastMode, confirming = false, lastKey = '', face = '';
    function mode(info) {
      lastMode = info;
      const { state, aiMode, pending, error, hidden, busy } = info;
      const { phase, saved, heat } = state;
      const installed = phase === 'ready';
      const running = ['checking','downloading','retrying'].includes(phase);
      const ai = installed && aiMode === 'ai';
      const spinning = running || !!pending || phase === 'removing' || (ai && heat === 'warming');
      const percent = Math.min(99, Math.floor(100 * saved / modelInfo.bytes));
      const errors = {
        limit: 'Сервер ограничил загрузку. Повторите позже.',
        source: 'Сервер не отдал файл модели. Повторите позже.',
        invalid: 'Не удалось проверить файл. Загрузите повреждённые части заново.',
        disk: 'Не удалось записать данные. Проверьте свободное место.',
        storage: 'Chrome не сохранил настройки. Обновите страницу.',
        network: 'Загрузка прервалась. Проверьте соединение и продолжите.',
        timeout: 'Сервер долго не отвечает. Продолжите загрузку позже.',
        missingModel: 'Не хватает файлов модели. Докачайте их.',
        device: 'Не удалось запустить ИИ. Работает базовый перевод.'
      };
      const warning = error || errors[state.error] || '';
      trigger.hidden = hidden;
      if (hidden && modes.matches(':popover-open')) modes.hidePopover();
      trigger.disabled = busy;
      trigger.toggleAttribute('data-ai', ai);
      trigger.toggleAttribute('data-error', !!warning);
      const badge = running ? percent + '%' : 'AI';
      if (face !== badge + spinning) {
        if (face.endsWith('true') && spinning) trigger.querySelector('span').textContent = badge;
        else trigger.replaceChildren(spinning ? make('i','spin') : icon('ai'), make('span','',badge), icon('down'));
        face = badge + spinning;
      }
      const detail = ({ checking: 'Проверка файлов', retrying: 'Повтор загрузки', downloading: 'Загрузка',
        paused: 'На паузе', removing: 'Удаление модели…', ready: heat === 'warming' ? 'Подготовка…' :
          heat === 'hot' ? 'Готов к переводу' : 'На устройстве' })[phase];
      const summary = running || phase === 'paused' ? detail + ' · ' + percent + '%' :
        installed ? modelInfo.name + ' · ' + detail : detail || modelName;
      local.description.textContent = summary;
      trigger.title = warning || (spinning ? summary : 'Режим перевода · ' + (ai ? 'Локальный ИИ' : 'Базовый'));
      trigger.setAttribute('aria-label', trigger.title);
      for (const entry of [base,local]) {
        const selected = (entry === local) === ai;
        entry.btn.setAttribute('aria-checked', String(selected));
        entry.mark.style.visibility = selected ? 'visible' : 'hidden';
        entry.btn.disabled = !!pending || busy || (entry === local && !installed);
      }
      meter.hidden = !running && phase !== 'paused' && !(phase === 'error' && saved);
      fill.style.width = percent + '%';
      meter.setAttribute('aria-valuenow', String(percent));
      notice.textContent = confirming ? 'Удалить модель с устройства?' : warning;
      notice.hidden = !notice.textContent;
      explain.textContent = installed ? 'ИИ учитывает название видео и комментарий, на который вы отвечаете. Если ИИ недоступен, работает базовый режим.' :
        'ИИ переводит с русского на английский на устройстве. После скачивания он включится автоматически.';
      const key = [installed, running, phase === 'paused', phase === 'error', phase === 'removing', heat === 'failed', confirming, !!saved].join();
      if (lastKey !== key) {
        lastKey = key;
        commands.replaceChildren();
        const add = (label, cmd, primary = true, symbol) => {
          const btn = make('button', primary ? 'primary' : 'secondary', label);
          if (symbol) btn.prepend(icon(symbol));
          btn.dataset.cmd = cmd;
          btn.onclick = e => {
            if (!e.isTrusted) return;
            confirming = cmd === 'ask';
            if (cmd === 'ask' || cmd === 'back') {
              mode(lastMode);
              commands.querySelector('button')?.focus();
            } else onMode(cmd);
          };
          commands.append(btn);
        };
        if (confirming) { add('Удалить','remove'); add('Отмена','back',false); }
        else if (running) add('Пауза','pause');
        else if (phase !== 'removing') {
          if (!installed) add(saved || phase === 'paused' ? 'Продолжить' : phase === 'error' ? 'Повторить' : 'Скачать','start',true,'get');
          if (heat === 'failed') add('Запустить','ai');
          if (installed || saved) add('Удалить','ask',false);
        }
        commands.hidden = !commands.childElementCount;
      }
      for (const b of commands.children) b.disabled = !!pending || busy;
      if (modes.matches(':popover-open')) position();
    }

    trigger.onclick = e => {
      if (!e.isTrusted) return;
      e.preventDefault();
      if (modes.matches(':popover-open')) return close();
      modes.showPopover();
      position();
      modes.querySelector('[aria-checked=true]')?.focus({ preventScroll:true });
    };
    trigger.popoverTargetElement = modes;
    modes.ontoggle = () => {
      const open = modes.matches(':popover-open');
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        window.addEventListener('resize', position);
        document.addEventListener('scroll', position, true);
      } else {
        window.removeEventListener('resize', position);
        document.removeEventListener('scroll', position, true);
        if (confirming) { confirming = false; mode(lastMode); }
      }
    };

    function populate() {
      list.replaceChildren();
      const query = search.value.trim().toLowerCase();
      const codes = [target, ...Object.keys(languages).filter(code => code !== target)
        .sort((a, b) => languages[a].localeCompare(languages[b], 'ru'))];
      for (const code of codes) {
        if (!languages[code].toLowerCase().includes(query) && !code.startsWith(query)) continue;
        const item = make('button', 'item');
        item.setAttribute('role', 'radio');
        item.setAttribute('aria-checked', String(code === target));
        item.append(make('span', 'code', code.toUpperCase()), languages[code]);
        if (code === target) item.append(icon('check'));
        item.onclick = e => {
          if (!e.isTrusted) return;
          close();
          language.focus({ preventScroll: true });
          if (code !== target) onLanguage(code);
        };
        list.append(item);
      }
      if (!list.childElementCount) {
        const empty = make('p', 'empty', 'Язык не найден. Попробуйте другое название.');
        empty.setAttribute('role', 'status');
        list.append(empty);
      }
      list.scrollTop = 0;
    }

    search.oninput = populate;
    menu.ontoggle = () => {
      const open = menu.matches(':popover-open');
      language.setAttribute('aria-expanded', String(open));
      if (open) {
        window.addEventListener('resize', position);
        document.addEventListener('scroll', position, true);
      } else {
        window.removeEventListener('resize', position);
        document.removeEventListener('scroll', position, true);
      }
    };
    language.onclick = event => {
      if (!event.isTrusted) return;
      if (menu.matches(':popover-open')) return close();
      search.value = '';
      populate();
      menu.showPopover();
      position();
      search.focus({ preventScroll: true });
    };
    language.popoverTargetElement = menu;
    language.popoverTargetAction = 'show';
    language.addEventListener('click', event => event.preventDefault());
    root.addEventListener('keydown', event => {
      event.stopPropagation();
      if (modes.matches(':popover-open') && event.isTrusted) {
        if (event.key === 'Escape') { event.preventDefault(); close(); trigger.focus(); }
        if (['ArrowDown','ArrowUp'].includes(event.key)) {
          event.preventDefault();
          const opts = [...modes.querySelectorAll('button:enabled')];
          const i = opts.indexOf(root.activeElement);
          opts[(i + (event.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length]?.focus();
        }
        return;
      }
      if (!menu.matches(':popover-open') || !event.isTrusted) return;
      const items = [search, ...list.querySelectorAll('button')];
      const current = items.indexOf(root.activeElement);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const inc = event.key === 'ArrowDown' ? 1 : -1;
        items[(current + inc + items.length) % items.length].focus();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close();
        language.focus({ preventScroll: true });
      } else if (event.key === 'Enter' && current === 0 && items.length > 1) {
        event.preventDefault();
        const code = items[1].querySelector('.code').textContent.toLowerCase();
        close();
        language.focus({ preventScroll: true });
        if (code !== target) onLanguage(code);
      }
    });
    root.addEventListener('click', e => e.stopPropagation());
    root.addEventListener('input', e => e.stopPropagation());
    action.onmousedown = undo.onmousedown = e => e.preventDefault();
    action.onclick = e => { if (e.isTrusted) onAction(); };
    undo.onclick = e => { if (e.isTrusted) onUndo(); };

    function render({ code, empty, busy, translatedTo, progress }) {
      const restore = !busy && translatedTo === code;
      const label = busy ? progress : restore ? undo.title : 'Перевести';
      const tip = busy ? 'Остановить перевод' : restore ? undo.title : empty
        ? 'Сначала напишите комментарий' : 'Перевести · ' + languages[code];
      action.replaceChildren(busy ? make('i', 'spin') : icon(restore ? 'undo' : 'translate'), make('span', '', label));
      action.setAttribute('aria-label', tip);
      action.title = tip;
      action.disabled = !busy && !restore && empty;
      language.disabled = busy;
      undo.hidden = !translatedTo || restore || busy;
      if (code !== target) {
        target = code;
        language.replaceChildren(code.toUpperCase(), icon('down'));
        language.title = 'Язык перевода · ' + languages[code];
        language.setAttribute('aria-label', language.title);
        if (menu.matches(':popover-open')) populate();
      }
    }
    return { host, close, render, mode, announce(text) { live.textContent = text; } };
  };
})();
