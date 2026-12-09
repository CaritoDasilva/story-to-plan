import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createApi } from './api';
import './styles.css';

const api = createApi((input, init) => fetch(input, init));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App api={api} createEventSource={(url) => new EventSource(url)} />
  </StrictMode>,
);
