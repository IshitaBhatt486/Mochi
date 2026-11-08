import type { Bounds, ExtensionMessage, ExtensionResponse } from '../../types/extension';

/*
 * Injected on demand with scripting.executeScript. It can be injected more than once into the same page,
 * so all state lives in one guarded global and the message listener is registered only once.
 * The overlay is rendered inside a closed shadow root so page CSS can't restyle it and its CSS can't leak out.
 */
const captureConfig = {
  extensionName: 'Mochi',
  // Page fonts are not available inside the shadow root, so use the best rounded system font.
  fontFamily: 'ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI", system-ui, sans-serif',
  colors: { ink: '#3b2a40', accent: '#ff9ccd', accentDeep: '#ea6faf', accentInk: '#5b1d48', captureBorder: '#ffc2e0', captureSurface: '#fffafc', focus: '#ff6fb5', mutedInk: '#8b7490', danger: '#e0566f' },
  minSelection: 4,
};

/** Same "Mochi" mascot as the extension pages, inlined so the overlay needs no extension assets. */
const mascot = (mood: 'happy' | 'wow' = 'happy') => `<svg class="mascot" width="26" height="26" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#5b1d48" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 13c0-4 1-6.5 4.5-8.5M32 11c-2.5-3-5.5-3.5-8-2.5 1.5 3 4.5 4 8 2.5z" fill="#b9eccf"/><path d="M32 12c15 0 26 9.5 26 25.5C58 51 47 58 32 58S6 51 6 37.5C6 21.5 17 12 32 12z" fill="#ffd3e8"/><ellipse cx="18.5" cy="40" rx="4.2" ry="2.6" fill="#ff8cc2" stroke="none"/><ellipse cx="45.5" cy="40" rx="4.2" ry="2.6" fill="#ff8cc2" stroke="none"/><ellipse cx="24" cy="33" rx="3" ry="3.6" fill="#5b1d48" stroke="none"/><ellipse cx="40" cy="33" rx="3" ry="3.6" fill="#5b1d48" stroke="none"/>${mood === 'wow' ? '<ellipse cx="32" cy="40.5" rx="2.2" ry="2.6" fill="#5b1d48" stroke="none"/>' : '<path d="M28.6 39.2q1.7 2.2 3.4 0q1.7 2.2 3.4 0"/>'}</svg>`;

type CaptureState = { cleanup?: () => void };
const globalScope = globalThis as typeof globalThis & { __mochiCapture?: CaptureState };

if (!globalScope.__mochiCapture) {
  const state: CaptureState = {};
  globalScope.__mochiCapture = state;
  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    const typedMessage = message as ExtensionMessage;
    if (typedMessage.type !== 'START_CAPTURE') return;
    state.cleanup?.();
    state.cleanup = createOverlay(typedMessage.collectionId, typedMessage.mode, () => { state.cleanup = undefined; });
    reply({ ok: true });
  });
}

const styles = (c = captureConfig.colors) => `
:host{all:initial}
.root{position:fixed;inset:0;z-index:2147483647;cursor:crosshair;font-family:${captureConfig.fontFamily};color:${c.accentInk};-webkit-font-smoothing:antialiased;user-select:none}
.veil{position:absolute;inset:0;background:rgba(91,29,72,.32);transition:opacity .18s}
.root.has-area .veil{opacity:0}
.box{position:absolute;display:none;border:3px dashed ${c.focus};border-radius:14px;box-shadow:0 0 0 100vmax rgba(91,29,72,.32);pointer-events:none;animation:march 1s linear infinite}
.root.has-area .box{display:block}
.box i{position:absolute;width:12px;height:12px;background:#fff;border:3px solid ${c.focus};border-radius:50%}
.box i:nth-child(1){left:-8px;top:-8px}.box i:nth-child(2){right:-8px;top:-8px}.box i:nth-child(3){left:-8px;bottom:-8px}.box i:nth-child(4){right:-8px;bottom:-8px}
.size{position:absolute;top:-34px;left:-3px;padding:4px 10px;background:${c.accent};color:${c.accentInk};border-radius:999px;font:800 11px ${captureConfig.fontFamily};white-space:nowrap;box-shadow:0 3px 0 ${c.accentDeep}}
.panel{position:absolute;left:50%;transform:translateX(-50%);background:${c.captureSurface};border:2px solid ${c.captureBorder};border-radius:999px;box-shadow:0 18px 40px -10px rgba(214,100,160,.45);cursor:default;animation:pop .32s cubic-bezier(.34,1.56,.64,1)}
.hint{top:24px;padding:7px 18px 7px 8px;font-size:13px;font-weight:600;display:flex;gap:10px;align-items:center;color:${c.ink}}
.hint b{font-weight:900;color:${c.accentInk}}
.hint .mascot{flex:none;animation:bob 1.6s ease-in-out infinite}
.hint.error{background:#fff;border-color:${c.danger};color:${c.danger}}
.hint.error b{color:${c.danger}}
.hint.done{background:${c.accent};border-color:${c.accent};color:${c.accentInk}}
.bar{bottom:24px;display:flex;align-items:center;gap:8px;padding:8px}
button{all:unset;box-sizing:border-box;border-radius:999px;padding:9px 16px;font:800 13px ${captureConfig.fontFamily};color:${c.accentInk};background:#fff;border:2px solid ${c.captureBorder};cursor:pointer;transition:transform .16s cubic-bezier(.34,1.56,.64,1),background .12s}
button:hover{background:#fff0f7;transform:translateY(-2px) scale(1.03)}
button:active{transform:translateY(2px)}
button:focus-visible{outline:3px solid ${c.focus};outline-offset:2px}
button[data-capture]{background:linear-gradient(180deg,#ffc4e1,${c.accent});border-color:transparent;box-shadow:0 4px 0 ${c.accentDeep}}
button[disabled]{opacity:.45;cursor:not-allowed;transform:none}
kbd{font:800 10px ${captureConfig.fontFamily};padding:1px 6px;border-radius:7px;background:#fff;border:1.5px solid ${c.captureBorder};border-bottom-width:3px;color:${c.mutedInk}}
.keys{display:flex;gap:6px;align-items:center;padding:0 6px;font-size:11px;font-weight:700;color:${c.mutedInk}}
@keyframes pop{from{opacity:0;transform:translateX(-50%) translateY(8px) scale(.9)}}
@keyframes bob{50%{transform:translateY(-2px) rotate(-6deg)}}
@keyframes march{to{border-color:${c.accentDeep}}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

function createOverlay(collectionId: string | undefined, mode: 'region' | 'visible' = 'region', onRemoved: () => void): () => void {
  const host = document.createElement('mochi-capture');
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `<style>${styles()}</style>
    <div class="root" role="dialog" aria-label="${captureConfig.extensionName} capture">
      <div class="veil"></div>
      <div class="box"><i></i><i></i><i></i><i></i><span class="size"></span></div>
      <div class="panel hint" role="status">${mascot()}<b>${captureConfig.extensionName}</b><span>Drag over anything you love ✦</span></div>
      <div class="panel bar">
        <button data-full type="button">Capture visible page</button>
        <span class="keys"><kbd>Esc</kbd> cancel <kbd>Enter</kbd> capture</span>
        <button data-cancel type="button">Cancel</button>
        <button data-capture type="button" disabled>Capture selection</button>
      </div>
    </div>`;
  const root = shadow.querySelector<HTMLElement>('.root')!;
  const box = shadow.querySelector<HTMLElement>('.box')!;
  const size = shadow.querySelector<HTMLElement>('.size')!;
  const hint = shadow.querySelector<HTMLElement>('.hint')!;
  const captureButton = shadow.querySelector<HTMLButtonElement>('[data-capture]')!;
  let area: Bounds = { x: 0, y: 0, width: 0, height: 0 };
  let origin = { x: 0, y: 0 };
  let dragging = false;
  let busy = false;

  const hasArea = () => area.width >= captureConfig.minSelection && area.height >= captureConfig.minSelection;
  const draw = () => {
    Object.assign(box.style, { left: `${area.x}px`, top: `${area.y}px`, width: `${area.width}px`, height: `${area.height}px` });
    size.textContent = `${Math.round(area.width)} × ${Math.round(area.height)}`;
    size.style.top = area.y < 40 ? `${area.height + 8}px` : '-34px';
    root.classList.toggle('has-area', hasArea());
    captureButton.disabled = !hasArea();
  };
  const setHint = (text: string, kind: '' | 'error' | 'done' = '') => {
    hint.className = `panel hint ${kind}`;
    hint.innerHTML = mascot(kind === 'error' ? 'wow' : 'happy');
    const title = document.createElement('b');
    title.textContent = kind === 'error' ? 'Couldn’t capture' : captureConfig.extensionName;
    const body = document.createElement('span');
    body.textContent = text;
    hint.append(title, body);
  };

  const remove = () => {
    host.remove();
    document.removeEventListener('keydown', onKey, true);
    onRemoved();
  };

  const save = async (bounds: Bounds) => {
    if (busy) return;
    busy = true;
    // Hide the overlay and wait two frames so it is not part of the screenshot.
    host.style.visibility = 'hidden';
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    let response: ExtensionResponse | undefined;
    try {
      response = await chrome.runtime.sendMessage<ExtensionResponse>({
        type: 'CAPTURE_REGION', bounds, viewport: { width: innerWidth, height: innerHeight }, collectionId,
        sourceUrl: location.href, pageTitle: document.title, domain: location.hostname,
      } satisfies ExtensionMessage);
    } catch (error) {
      response = { ok: false, error: error instanceof Error ? error.message : 'The extension did not respond.' };
    }
    host.style.visibility = '';
    if (response?.ok) {
      root.classList.remove('has-area');
      shadow.querySelector<HTMLElement>('.bar')!.style.display = 'none';
      setHint(`Saved to ${captureConfig.extensionName} ♡`, 'done');
      window.setTimeout(remove, 900);
    } else {
      busy = false;
      setHint(response?.error ?? 'Unable to capture this page.', 'error');
    }
  };

  const fullViewport = (): Bounds => ({ x: 0, y: 0, width: innerWidth, height: innerHeight });
  function onKey(event: KeyboardEvent) {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); remove(); }
    if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); void save(hasArea() ? area : fullViewport()); }
  }

  root.addEventListener('pointerdown', event => {
    if ((event.target as HTMLElement).closest('.panel') || busy || event.button !== 0) return;
    event.preventDefault();
    dragging = true;
    root.setPointerCapture(event.pointerId);
    origin = { x: event.clientX, y: event.clientY };
    area = { x: origin.x, y: origin.y, width: 0, height: 0 };
    draw();
  });
  root.addEventListener('pointermove', event => {
    if (!dragging) return;
    const x = Math.max(0, Math.min(innerWidth, event.clientX));
    const y = Math.max(0, Math.min(innerHeight, event.clientY));
    area = { x: Math.min(origin.x, x), y: Math.min(origin.y, y), width: Math.abs(x - origin.x), height: Math.abs(y - origin.y) };
    draw();
  });
  root.addEventListener('pointerup', () => { dragging = false; if (hasArea()) setHint('Press Enter or “Capture selection” to save'); });
  shadow.querySelector('[data-cancel]')!.addEventListener('click', remove);
  captureButton.addEventListener('click', () => { if (hasArea()) void save(area); });
  shadow.querySelector('[data-full]')!.addEventListener('click', () => void save(fullViewport()));
  document.addEventListener('keydown', onKey, true);
  document.documentElement.append(host);
  if (mode === 'visible') void save(fullViewport());
  return remove;
}
