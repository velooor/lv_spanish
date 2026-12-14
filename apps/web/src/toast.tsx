/** One toast at a time, bottom of the screen (DESIGN.md § Components). */
import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from 'react';

type Show = (text: string, tone?: 'ok' | 'bad') => void;
const ToastContext = createContext<Show>(() => undefined);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'bad'; key: number } | null>(
    null,
  );
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback<Show>((text, tone = 'ok') => {
    clearTimeout(timer.current);
    setToast({ text, tone, key: Date.now() });
    timer.current = setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);
  return (
    <ToastContext value={show}>
      {children}
      {toast && (
        <div key={toast.key} className={`toast ${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}
    </ToastContext>
  );
};

export const useToast = (): Show => useContext(ToastContext);
