import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { isDragging, setDragging } from '../lib/dragState';
import { lift, tick } from '../lib/haptics';

/**
 * Arrastrar comidas y alimentos en la vista del día.
 *
 * 1. Mantener pulsado: la tarjeta se va llenando de luz desde el dedo (--t-hold).
 * 2. Llena del todo: háptico, se despega y sigue al dedo.
 * 3. Soltar: la comida cambia de posición o el alimento pasa a otra comida.
 *
 * Mover el dedo antes de que se llene (scroll o swipe de la fila) lo cancela,
 * así que el scroll y los gestos de siempre siguen funcionando igual.
 *
 * Marcado que espera: tarjetas con `data-meal-card={i}` y filas de alimento
 * con `data-food data-meal={i} data-item={j}` dentro de `root`.
 */

export type DragSource = { kind: 'meal'; meal: number } | { kind: 'food'; meal: number; item: number };
/** Comida: nueva posición. Alimento: comida destino y posición contando sin el alimento arrastrado. */
export type DropTarget = { kind: 'meal'; index: number } | { kind: 'food'; meal: number; index: number };

export interface DragView {
  phase: 'charging' | 'dragging';
  source: DragSource;
  target?: DropTarget;
  /** px que se apartan las demás tarjetas al reordenar comidas */
  shift?: number;
}

interface Box {
  top: number;
  bottom: number;
}
interface Gesture {
  source: DragSource;
  el: HTMLElement;
  pointerId: number;
  phase: 'charging' | 'dragging';
  startX: number;
  startPageY: number;
  lastX: number;
  lastY: number;
  timer: number;
  raf: number;
  cards: Box[];
  rows: (Box & { item: number })[][];
  bottomEdge: number;
  target?: DropTarget;
}

const SLOP = 10;
const EDGE = 96;
const MAX_SPEED = 18;

function token(name: string, fallback: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}
const ms = (v: string) => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000);

const center = (b: Box) => (b.top + b.bottom) / 2;
const sameTarget = (a?: DropTarget, b?: DropTarget) =>
  !!a && !!b && a.kind === b.kind && a.index === b.index && (a.kind === 'meal' || (b.kind === 'food' && a.meal === b.meal));

function blockScroll(e: TouchEvent) {
  if (isDragging() && e.cancelable) e.preventDefault();
}

/** Tras arrastrar, el dedo al levantarse no debe abrir nada. */
function swallowNextClick() {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', stop, true);
  window.setTimeout(() => window.removeEventListener('click', stop, true), 400);
}

interface Handlers {
  onDropMeal: (from: number, to: number) => void;
  onDropFood: (from: { meal: number; item: number }, toMeal: number, toIndex: number) => void;
}
interface Flip {
  selector: string;
  left: number;
  top: number;
  scale: number;
}

/** Toda la lógica del gesto, fuera de React: solo publica el estado visible con `setView`. */
function createController(
  root: RefObject<HTMLElement | null>,
  handlers: RefObject<Handlers>,
  setView: (u: (v: DragView | null) => DragView | null) => void,
) {
  let g: Gesture | null = null;
  let flip: Flip | null = null;

  const update = () => {
    const s = g;
    if (!s || s.phase !== 'dragging') return;
    const pageY = s.lastY + window.scrollY;
    const dy = pageY - s.startPageY;
    let target: DropTarget;
    if (s.source.kind === 'meal') {
      s.el.style.translate = `0 ${dy}px`;
      const from = s.source.meal;
      let to = from;
      for (let j = from + 1; j < s.cards.length; j++) if (pageY > center(s.cards[j])) to = j;
      for (let j = from - 1; j >= 0; j--) if (pageY < center(s.cards[j])) to = j;
      target = { kind: 'meal', index: to };
    } else {
      s.el.style.translate = `${s.lastX - s.startX}px ${dy}px`;
      let meal = s.cards.findIndex((b) => pageY >= b.top && pageY <= b.bottom);
      if (meal < 0) {
        let best = Infinity;
        s.cards.forEach((b, i) => {
          const d = Math.min(Math.abs(pageY - b.top), Math.abs(pageY - b.bottom));
          if (d < best) {
            best = d;
            meal = i;
          }
        });
      }
      const src = s.source;
      const rows = s.rows[meal].filter((r) => !(meal === src.meal && r.item === src.item));
      target = { kind: 'food', meal, index: rows.filter((r) => center(r) < pageY).length };
    }
    if (!sameTarget(target, s.target)) {
      if (s.target) tick();
      s.target = target;
      setView((v) => (v ? { ...v, target } : v));
    }
  };

  const finish = (commit: boolean) => {
    const s = g;
    if (!s) return;
    g = null;
    window.clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('scroll', onScroll);
    setDragging(false);
    document.documentElement.classList.remove('is-dragging');
    if (s.phase !== 'dragging') {
      setView(() => null);
      return;
    }
    swallowNextClick();
    const r = s.el.getBoundingClientRect();
    const scale = s.source.kind === 'meal' ? 1.02 : 1.03;
    // posición visual sin la escala, para volar desde ahí
    const left = r.left + (r.width - r.width / scale) / 2;
    const top = r.top + (r.height - r.height / scale) / 2;
    s.el.style.translate = '';
    const t = s.target;
    const src = s.source;
    let selector = src.kind === 'meal' ? `[data-meal-card="${src.meal}"]` : `[data-food][data-meal="${src.meal}"][data-item="${src.item}"]`;
    if (commit && t) {
      if (src.kind === 'meal' && t.kind === 'meal' && t.index !== src.meal) {
        selector = `[data-meal-card="${t.index}"]`;
        handlers.current.onDropMeal(src.meal, t.index);
      } else if (src.kind === 'food' && t.kind === 'food' && !(t.meal === src.meal && t.index === src.item)) {
        selector = `[data-food][data-meal="${t.meal}"][data-item="${t.index}"]`;
        handlers.current.onDropFood({ meal: src.meal, item: src.item }, t.meal, t.index);
      }
    }
    flip = { selector, left, top, scale };
    setView(() => null);
  };

  function onMove(e: PointerEvent) {
    const s = g;
    if (!s || e.pointerId !== s.pointerId) return;
    if (s.phase === 'charging') {
      if (Math.hypot(e.clientX - s.startX, e.clientY + window.scrollY - s.startPageY) > SLOP) finish(false);
      return;
    }
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    update();
  }
  function onUp(e: PointerEvent) {
    if (g?.pointerId === e.pointerId) finish(true);
  }
  function onCancel(e: PointerEvent) {
    if (g?.pointerId === e.pointerId) finish(false);
  }
  function onScroll() {
    if (g?.phase === 'charging') finish(false);
  }

  const startDrag = () => {
    const s = g;
    const host = root.current;
    if (!s || !host) return;
    s.phase = 'dragging';
    setDragging(true);
    document.documentElement.classList.add('is-dragging');
    lift();
    const sy = window.scrollY;
    const box = (el: Element): Box => {
      const r = el.getBoundingClientRect();
      return { top: r.top + sy, bottom: r.bottom + sy };
    };
    const cardEls = [...host.querySelectorAll<HTMLElement>('[data-meal-card]')];
    s.cards = cardEls.map(box);
    s.rows = cardEls.map((c) => [...c.querySelectorAll<HTMLElement>('[data-food]')].map((li) => ({ ...box(li), item: Number(li.dataset.item) })));
    const dock = document.querySelector('.day-strip-dock');
    s.bottomEdge = (dock?.getBoundingClientRect().top ?? window.innerHeight) - EDGE / 2;
    const gap = s.cards.length > 1 ? s.cards[1].top - s.cards[0].bottom : 16;
    const shift = s.el.getBoundingClientRect().height + gap;
    setView(() => ({ phase: 'dragging', source: s.source, shift }));
    update();

    // Auto-scroll cerca de los bordes, para llegar a comidas que no se ven
    const loop = () => {
      const st = g;
      if (!st || st.phase !== 'dragging') return;
      let v = 0;
      if (st.lastY < EDGE) v = -Math.min(MAX_SPEED, Math.ceil((EDGE - st.lastY) / 5));
      else if (st.lastY > st.bottomEdge) v = Math.min(MAX_SPEED, Math.ceil((st.lastY - st.bottomEdge) / 5));
      if (v) {
        const before = window.scrollY;
        window.scrollBy(0, v);
        if (window.scrollY !== before) update();
      }
      st.raf = requestAnimationFrame(loop);
    };
    s.raf = requestAnimationFrame(loop);
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    if (g || (e.pointerType === 'mouse' && e.button !== 0) || !e.isPrimary) return;
    const t = e.target as HTMLElement;
    if (t.closest('button, a, input, textarea, select')) return;
    const card = t.closest<HTMLElement>('[data-meal-card]');
    if (!card) return;
    const food = t.closest<HTMLElement>('[data-food]');
    const el = food ?? card;
    const source: DragSource = food
      ? { kind: 'food', meal: Number(food.dataset.meal), item: Number(food.dataset.item) }
      : { kind: 'meal', meal: Number(card.dataset.mealCard) };

    // La luz nace bajo el dedo y crece hasta cubrir la tarjeta entera
    const r = el.getBoundingClientRect();
    const fx = e.clientX - r.left;
    const fy = e.clientY - r.top;
    el.style.setProperty('--fx', `${fx}px`);
    el.style.setProperty('--fy', `${fy}px`);
    el.style.setProperty('--fr', `${Math.ceil(Math.hypot(Math.max(fx, r.width - fx), Math.max(fy, r.height - fy))) + 2}px`);

    g = {
      source,
      el,
      pointerId: e.pointerId,
      phase: 'charging',
      startX: e.clientX,
      startPageY: e.clientY + window.scrollY,
      lastX: e.clientX,
      lastY: e.clientY,
      timer: window.setTimeout(startDrag, ms(token('--t-hold', '550ms'))),
      raf: 0,
      cards: [],
      rows: [],
      bottomEdge: window.innerHeight,
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('scroll', onScroll, { passive: true });
    setView(() => ({ phase: 'charging', source }));
  };

  /** Al soltar, la tarjeta vuela de donde estaba a su nuevo sitio (FLIP con muelle). */
  const playFlip = () => {
    const f = flip;
    if (!f || g) return;
    flip = null;
    const el = root.current?.querySelector<HTMLElement>(f.selector);
    if (!el?.animate) return;
    const r = el.getBoundingClientRect();
    const dx = f.left - r.left;
    const dy = f.top - r.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && f.scale === 1) return;
    el.animate([{ translate: `${dx}px ${dy}px`, scale: String(f.scale) }, { translate: '0 0', scale: '1' }], {
      duration: ms(token('--t-sheet', '320ms')),
      easing: token('--ease-spring', 'ease-out'),
    });
  };

  return { onPointerDown, playFlip, cancel: () => finish(false) };
}

export function useDayDrag(root: RefObject<HTMLElement | null>, handlers: Handlers) {
  const [view, setView] = useState<DragView | null>(null);
  const handlersRef = useRef(handlers);
  useLayoutEffect(() => {
    handlersRef.current = handlers;
  });
  const [ctl] = useState(() => createController(root, handlersRef, setView));

  // Tras soltar: animar la tarjeta hasta su sitio nuevo
  useLayoutEffect(() => ctl.playFlip());

  // Mientras se arrastra, el dedo no hace scroll: listener no pasivo puesto antes de que empiece
  // el gesto (si se añadiera al despegar, el navegador ya habría decidido hacer scroll).
  const blocked = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = root.current;
    if (el === blocked.current) return;
    blocked.current?.removeEventListener('touchmove', blockScroll);
    el?.addEventListener('touchmove', blockScroll, { passive: false });
    blocked.current = el;
  });
  useEffect(
    () => () => {
      blocked.current?.removeEventListener('touchmove', blockScroll);
      blocked.current = null;
      ctl.cancel();
    },
    [ctl],
  );

  return { view, onPointerDown: ctl.onPointerDown };
}
