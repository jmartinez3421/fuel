import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface ToastMsg {
  id: number;
  text: string;
  undo?: () => void;
}

const Ctx = createContext<(text: string, undo?: () => void) => void>(() => {});

export function useToast() {
  return useContext(Ctx);
}

/** Toasts flotantes breves, con "Deshacer" opcional. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setMsg({ id: Date.now(), text, undo });
    timer.current = setTimeout(() => setMsg(null), undo ? 4500 : 2600);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      {msg && (
        <div className="toast" key={msg.id} role="status">
          <span>{msg.text}</span>
          {msg.undo && (
            <button
              className="toast-undo"
              onClick={() => {
                msg.undo?.();
                setMsg(null);
              }}
            >
              Deshacer
            </button>
          )}
        </div>
      )}
    </Ctx.Provider>
  );
}
