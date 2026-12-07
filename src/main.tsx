import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConvexProvider } from 'convex/react';
import './index.css';
import App from './App';
import { convexClient } from './lib/convexApi';

const rootEl = document.getElementById('root')!;

createRoot(rootEl).render(
  <StrictMode>
    {convexClient ? (
      <ConvexProvider client={convexClient}>
        <App />
      </ConvexProvider>
    ) : (
      <App />
    )}
  </StrictMode>
);
