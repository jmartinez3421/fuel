import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import './styles/tokens.css';
import './index.css';
import App from './App.tsx';
import { ToastProvider } from './components/ui/Toast';

if (Capacitor.isNativePlatform()) {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
}

// Altura visible real (teclado abierto incluido) para hojas y botones fijos
const vv = window.visualViewport;
const syncViewport = () => {
  const h = vv ? vv.height : window.innerHeight;
  document.documentElement.style.setProperty('--vvh', `${h}px`);
  const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
  document.documentElement.style.setProperty('--kb', `${kb}px`);
};
syncViewport();
vv?.addEventListener('resize', syncViewport);
vv?.addEventListener('scroll', syncViewport);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
