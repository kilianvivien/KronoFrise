import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import { DevApp } from './ui/DevApp';
import { App } from './ui/App';
import { startAppearance, syncColorScheme } from './store/appearance';
import { registerServiceWorker } from './pwa/register';
import { startInstallPrompt } from './pwa/prompts';
import { initPlatform } from './platform';

const stopAppearance = startAppearance();
const stopInstallPrompt = __DESKTOP__ === false ? startInstallPrompt() : () => {};
if (__DESKTOP__ === false) registerServiceWorker();
if (import.meta.hot) import.meta.hot.dispose(() => { stopAppearance(); stopInstallPrompt(); });

const container = document.getElementById('root');
if (container === null) throw new Error('Élément racine introuvable.');

// La plateforme est choisie avant le premier rendu (PLAN-v2.md §3.1) :
// aucun composant ne voit jamais l'application sans elle.
void initPlatform().then(() => {
  // Les dialogues du système suivent l'apparence choisie, une fois la plateforme connue.
  syncColorScheme();
  createRoot(container).render(
    <StrictMode>
      {new URLSearchParams(window.location.search).has('fixtures') ? <DevApp /> : <App />}
    </StrictMode>,
  );
});
