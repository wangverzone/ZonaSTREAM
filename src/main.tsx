import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';
import 'swiper/css/thumbs';
import 'swiper/css/free-mode';
import './i18n';
import './styles/themes.css';
import './styles/nprogress.css';
import './index.css';
import { ThemeProvider } from '@/src/context/ThemeProvider';
import { AppErrorBoundary } from '@/src/components/elements/AppErrorBoundary';
import App from './App';

if (typeof window !== 'undefined') {
  window.addEventListener(
    'error',
    (event) => {
      const msg = event.message || '';
      const isOpaqueCrossOriginScriptError =
        msg === 'Script error.' && !event.filename && event.lineno === 0 && event.colno === 0;
      if (
        msg.includes('ResizeObserver loop completed with undelivered notifications') ||
        msg.includes('ResizeObserver loop limit exceeded') ||
        isOpaqueCrossOriginScriptError
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );

  window.addEventListener('unhandledrejection', (event) => {
    const reason = String(event.reason || '');
    if (
      reason.includes('Failed to fetch') ||
      reason.includes('Load failed') ||
      reason.includes('NetworkError') ||
      reason.includes('AbortError')
    ) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <App />
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
);
