import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ToastHost } from './ui';
import './styles.css';

// Ana ekrana eklenebilir uygulama (PWA): yalnız üretim derlemesinde servis çalışanı kaydedilir
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* desteklenmiyorsa sessizce geç */ }); });
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); (window as any).__mgeInstall = e; });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastHost>
      <App />
    </ToastHost>
  </StrictMode>,
);
