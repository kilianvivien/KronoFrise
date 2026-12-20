import { defineConfig, devices } from '@playwright/test';

/**
 * Tests de fumée de l'éditeur (PLAN-v2.md, phase 0.3).
 *
 * Ils parcourent les gestes qu'un enseignant fait chaque jour — créer,
 * déplacer, annuler, enregistrer, rouvrir, exporter, présenter — dans un vrai
 * navigateur. C'est le filet de sécurité des refontes de la couche plateforme :
 * Vitest couvre le cœur, ces tests couvrent le chemin de l'utilisateur.
 */
const PORT = 5199;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'fr-FR',
    viewport: { width: 1400, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1400, height: 900 } } }],
  webServer: {
    command: `pnpm exec vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
