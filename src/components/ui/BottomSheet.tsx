import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBackHandler } from '../../lib/backButton';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
  dismissible?: boolean;
}

/**
 * Bottom sheet arrastrable: se cierra deslizando hacia abajo o tocando el
 * fondo difuminado; también con el botón/gesto atrás de Android. Apertura/cierre en 320 ms con curva spring suave.
 */
export function BottomSheet({ open, onClose, title, children, footer, tall, dismissible = true }: Props) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ y: number; t: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // El botón/gesto atrás de Android cierra el sheet antes que nada
  useBackHandler(open, 'sheet', onClose);

  useEffect(() => {
    if (open) {
      setMounted(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
    } else if (mounted) {
      setVisible(false);
      const t = setTimeout(() => setMounted(false), 320);
      return () => clearTimeout(t);
    }
  }, [open, mounted]);

  if (!mounted) return null;

  const onDown = (e: React.PointerEvent) => {
    if (!dismissible) return;
    // solo arrastrar desde el asa/cabecera o si el contenido está arriba del todo
    const body = bodyRef.current;
    const fromBody = body?.contains(e.target as Node);
    if (fromBody && body && body.scrollTop > 0) return;
    start.current = { y: e.clientY, t: performance.now() };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dy = e.clientY - start.current.y;
    if (dy > 4) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setDrag(Math.max(0, dy));
  };
  const onUp = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dy = e.clientY - start.current.y;
    const v = dy / Math.max(1, performance.now() - start.current.t);
    start.current = null;
    if (dy > 120 || v > 0.6) onClose();
    setDrag(0);
  };

  return createPortal(
    <div className={`sheet-root ${visible ? 'open' : ''}`}>
      <div className="sheet-backdrop" onClick={() => dismissible && onClose()} />
      <div
        className={`sheet ${tall ? 'tall' : ''} ${drag ? 'dragging' : ''}`}
        style={drag ? { transform: `translateY(${drag}px)` } : undefined}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="dialog"
        aria-modal="true"
      >
        <div className="sheet-handle" />
        {title && <h2 className="sheet-title">{title}</h2>}
        <div className="sheet-body" ref={bodyRef}>
          {children}
        </div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
