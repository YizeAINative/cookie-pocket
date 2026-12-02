(() => {
  if (window.top !== window || !/^https?:$/.test(location.protocol)) return;
  if (globalThis.__cookiePocketFloat) { globalThis.__cookiePocketFloat.show(); return; }

  const SIZE = 52;
  const GAP = 12;
  let edge = 'right';
  let ratio = .78;
  let frame = null;
  let drag = null;
  let suppressClick = false;
  let positionChanged = false;
  const host = document.createElement('div');
  host.id = 'cookie-pocket-floating';
  // Keep page styles out; the Cookie UI itself lives in a separate origin.
  host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;width:0!important;height:0!important;z-index:2147483647!important;pointer-events:none!important;';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    :host { color-scheme: light; }
    * { box-sizing: border-box; }
    button { font-family: system-ui, "Microsoft YaHei", sans-serif; }
    .ball { position:fixed; width:52px; height:52px; border:1px solid #ffffff70; border-radius:50%; background:#284e40; color:#fff8dd; box-shadow:0 5px 22px #17372d40; display:grid; place-items:center; padding:0; cursor:grab; touch-action:none; user-select:none; pointer-events:auto; transition:box-shadow .15s, background .15s; }
    .ball:hover { background:#365f4c; box-shadow:0 6px 25px #17372d65; }
    .ball:active { cursor:grabbing; }
    .ball:focus-visible { outline:3px solid #c8a66b; outline-offset:4px; }
    .ball svg { width:29px; height:29px; pointer-events:none; }
    .panel { position:fixed; border:1px solid #d9e1d5; border-radius:17px; background:#f5f7f3; box-shadow:0 18px 65px #17372d38; overflow:hidden; pointer-events:auto; }
    .panel iframe { display:block; width:100%; height:100%; border:0; color-scheme:light; }
  `;
  const ball = document.createElement('button');
  ball.className = 'ball';
  ball.type = 'button';
  ball.title = 'Cookie Pocket · 点击打开，拖动调整位置';
  ball.setAttribute('aria-label', '打开 Cookie 悬浮面板');
  ball.setAttribute('aria-expanded', 'false');
  // Static extension-owned artwork; no page or Cookie data is interpolated.
  ball.innerHTML = '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="12" stroke="currentColor" stroke-width="2"/><path d="M23 8a5 5 0 0 0 4 8" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="21" r="1.7" fill="currentColor"/><circle cx="21" cy="20" r="1.7" fill="currentColor"/><circle cx="18" cy="15" r="1.4" fill="currentColor"/></svg>';
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.hidden = true;
  shadow.append(style, ball, panel);

  function clamp(value, min, max) { return Math.min(Math.max(value, min), Math.max(min, max)); }
  function bounds() { return { width: document.documentElement.clientWidth || innerWidth, height: innerHeight }; }
  function position(left, top) {
    const { width, height } = bounds();
    ball.style.left = `${clamp(left ?? (edge === 'left' ? GAP : width - SIZE - GAP), GAP, width - SIZE - GAP)}px`;
    ball.style.top = `${clamp(top ?? GAP + ratio * Math.max(0, height - SIZE - GAP * 2), GAP, height - SIZE - GAP)}px`;
    const panelWidth = Math.min(460, Math.max(1, width - GAP * 2));
    const ballLeft = Number.parseFloat(ball.style.left);
    const ballTop = Number.parseFloat(ball.style.top);
    const fitsBeside = width >= panelWidth + SIZE + GAP * 3;
    const above = Math.max(1, ballTop - GAP * 2);
    const below = Math.max(1, height - ballTop - SIZE - GAP * 2);
    const panelHeight = Math.min(650, fitsBeside ? height - GAP * 2 : Math.max(above, below));
    panel.style.width = `${panelWidth}px`;
    panel.style.height = `${panelHeight}px`;
    const panelLeft = fitsBeside
      ? (edge === 'left' ? ballLeft + SIZE + GAP : ballLeft - panelWidth - GAP)
      : (edge === 'left' ? ballLeft : ballLeft + SIZE - panelWidth);
    const panelTop = fitsBeside ? ballTop + SIZE - panelHeight : (above >= below ? ballTop - panelHeight - GAP : ballTop + SIZE + GAP);
    panel.style.left = `${clamp(panelLeft, GAP, width - panelWidth - GAP)}px`;
    panel.style.top = `${clamp(panelTop, GAP, height - panelHeight - GAP)}px`;
  }
  function collapse() {
    if (!frame) return;
    frame.remove();
    frame = null;
    panel.hidden = true;
    ball.setAttribute('aria-expanded', 'false');
    ball.setAttribute('aria-label', '打开 Cookie 悬浮面板');
    ball.focus({ preventScroll: true });
  }
  function hide() { collapse(); host.remove(); }
  function show() { if (!host.isConnected) document.documentElement.append(host); position(); }
  function open() {
    if (frame) { collapse(); return; }
    frame = document.createElement('iframe');
    frame.title = 'Cookie Pocket 悬浮面板';
    frame.src = chrome.runtime.getURL('popup.html?floating=1');
    frame.allow = 'clipboard-write';
    panel.append(frame);
    panel.hidden = false;
    ball.setAttribute('aria-expanded', 'true');
    ball.setAttribute('aria-label', '收起 Cookie 悬浮面板');
    position();
  }
  ball.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) { suppressClick = false; return; }
    suppressClick = false;
    open();
  });
  ball.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    suppressClick = false;
    const rect = ball.getBoundingClientRect();
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, left: rect.left, top: rect.top, moved: false };
    ball.setPointerCapture(event.pointerId);
  });
  ball.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved) { positionChanged = true; position(drag.left + dx, drag.top + dy); }
  });
  function finishDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    if (!moved) return;
    suppressClick = true;
    const rect = ball.getBoundingClientRect();
    const { width, height } = bounds();
    edge = rect.left + SIZE / 2 < width / 2 ? 'left' : 'right';
    ratio = clamp((rect.top - GAP) / Math.max(1, height - SIZE - GAP * 2), 0, 1);
    position();
    void chrome.storage.local.set({ floatingPosition: { edge, ratio } }).catch(() => {});
  }
  ball.addEventListener('pointerup', finishDrag);
  ball.addEventListener('pointercancel', finishDrag);
  window.addEventListener('resize', () => position());
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && frame) collapse(); });
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type === 'FLOAT_TOGGLE') { if (host.isConnected) hide(); else show(); }
    else if (message?.type === 'FLOAT_HIDE') hide();
    else if (message?.type === 'FLOAT_COLLAPSE') collapse();
    else return;
    respond({ ok: true });
  });
  globalThis.__cookiePocketFloat = { show };
  show();
  void chrome.storage.local.get('floatingPosition').then(({ floatingPosition: saved }) => {
    if (positionChanged || !saved || !['left', 'right'].includes(saved.edge) || !Number.isFinite(saved.ratio)) return;
    edge = saved.edge;
    ratio = clamp(saved.ratio, 0, 1);
    position();
  }).catch(() => {});
})();
