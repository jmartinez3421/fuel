import { useRef, useState, type ReactNode } from 'react';
import { isDragging } from '../../lib/dragState';
import { tap } from '../../lib/haptics';

const THRESHOLD = 72;

/** Pull-to-refresh: tirar hacia abajo cuando la página está arriba del todo. */
export function PullToRefresh({ onRefresh, label, children }: { onRefresh: () => void; label: string; children: ReactNode }) {
  const [pull, setPull] = useState(0);
  const start = useRef<number | null>(null);
  const armed = useRef(false);

  return (
    <div
      onTouchStart={(e) => {
        start.current = window.scrollY <= 0 ? e.touches[0].clientY : null;
        armed.current = false;
      }}
      onTouchMove={(e) => {
        if (start.current === null) return;
        if (isDragging()) {
          start.current = null;
          setPull(0);
          return;
        }
        const dy = e.touches[0].clientY - start.current;
        if (dy <= 0) return setPull(0);
        const eased = Math.min(110, dy * 0.45);
        setPull(eased);
        if (eased >= THRESHOLD && !armed.current) {
          armed.current = true;
          tap();
        } else if (eased < THRESHOLD) armed.current = false;
      }}
      onTouchEnd={() => {
        if (pull >= THRESHOLD) onRefresh();
        start.current = null;
        setPull(0);
      }}
    >
      <div className={`ptr ${pull ? 'pulling' : ''}`} style={{ height: pull }}>
        <span className={`ptr-icon ${pull >= THRESHOLD ? 'ready' : ''}`} style={{ transform: `rotate(${pull * 3}deg)` }}>
          ↻
        </span>
        <span className="ptr-label">{pull >= THRESHOLD ? 'Suelta para ' + label : 'Tira para ' + label}</span>
      </div>
      {children}
    </div>
  );
}
