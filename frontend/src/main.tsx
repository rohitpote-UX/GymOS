import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { initI18n } from './i18n';
import App from './App.tsx';
import FeedbackHost from './components/feedback/FeedbackHost';

initI18n().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <FeedbackHost />
    </StrictMode>
  );
});
