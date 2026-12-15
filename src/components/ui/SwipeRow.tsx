import { useRef, useState, type ReactNode } from 'react';
import { isDragging } from '../../lib/dragState';
import { tap } from '../../lib/haptics';

export interface SwipeAction {
  label: string;
  tone?: 'danger' | 'neutral' | 'accent';
  onAction: () => void;
}

const ACTION_W = 76;

/**
 * Fila con swipe horizontal hacia la izquierda para mostrar acciones rápidas.
 * Deslizar del todo ejecuta la última acción (eliminar).
 */
export function SwipeRow({ children, actions, onTap }: { children: ReactNode; actions: SwipeAction[]; onTap?: () => void }) {
  const [x, setX] = useState(0);
  const [anim, setAnim] = useState(true);
  const s = useRef<{ x: number; y: number; base: number; locked: 'h' | 'v' | null } | null>(null);
  const moved = useRef(false);
  const max = actions.length * ACTION_W;

  const settle = (to: number) => {
    setAnim(true);
    setX(to);
  };

  return (
    <div className="swipe-row">
      <div className="swipe-actions" style={{ width: max, visibility: x < 0 ? 'visible' : 'hidden' }}>
        {actions.map((a) => (
          <button
            key={a.label}
            className={`swipe-action ${a.tone ?? 'neutral'}`}
            onClick={() => {
              tap();
              settle(0);
              a.onAction();
            }}
          >
            {a.label}
          </button>
        ))}
      </div>
      <div
        className="swipe-content"
        style={{ transform: `translateX(${x}px)`, transition: anim ? undefined : 'none' }}
        onPointerDown={(e) => {
          s.current = { x: e.clientX, y: e.clientY, base: x, locked: null };
          moved.current = false;
        }}
        onPointerMove={(e) => {
          const st = s.current;
          if (!st) return;
          if (isDragging()) {
            // la fila se está arrastrando a otra comida: nada de swipe
            s.current = null;
            if (x !== 0) settle(0);
            return;
          }
          const dx = e.clientX - st.x;
          const dy = e.clientY - st.y;
          if (!st.locked && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
            st.locked = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
            if (st.locked === 'h') (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          }
          if (st.locked !== 'h') return;
          moved.current = true;
          setAnim(false);
          const next = Math.min(0, st.base + dx);
          setX(next < -max ? -max + (next + max) * 0.35 : next);
        }}
        onPointerUp={() => {
          const st = s.current;
          s.current = null;
          if (!st || st.locked !== 'h') return;
          if (x < -max - 60) {
            tap();
            settle(0);
            actions[actions.length - 1].onAction();
          } else settle(x < -max / 2 ? -max : 0);
        }}
        onPointerCancel={() => {
          s.current = null;
          settle(0);
        }}
        onClick={() => {
          if (moved.current) return;
          if (x !== 0) settle(0);
          else onTap?.();
        }}
      >
        {children}
      </div>
    </div>
  );
}
