/**
 * Modèles du cycle 4 (5ᵉ, 4ᵉ, 3ᵉ) — mêmes règles que le cycle 3 : des repères
 * du programme, à compléter plutôt qu'à suivre.
 */
import type { TemplateSeed } from './build';

export const chretientesEtIslam: TemplateSeed = {
  id: 'chretientes-et-islam',
  title: 'Chrétientés et islam, des mondes en contact',
  levels: ['5e'],
  themeId: 'parchemin',
  from: 500,
  to: 1300,
  lanes: [
    {
      name: 'Empire byzantin',
      periods: [
        { label: 'Empire byzantin', from: 500, to: 1300, color: 'prune', fuzzyStart: true, fuzzyEnd: true },
        { label: 'Règne de Justinien', from: 527, to: 565, color: 'lie-de-vin', shape: 'bracket' },
      ],
      events: [
        ['Schisme entre Rome et Constantinople', 1054, 'prune'],
        ['Les croisés pillent Constantinople', { year: 1204, month: 4 }, 'lie-de-vin'],
      ],
    },
    {
      name: 'Monde musulman',
      periods: [
        { label: 'Califat omeyyade', from: 661, to: 750, color: 'foret' },
        { label: 'Califat abbasside', from: 750, to: 1258, color: 'olive' },
      ],
      events: [
        ['Hégire', 622, 'foret'],
        ['Mort de Mahomet', 632, 'foret'],
        ['Les Mongols prennent Bagdad', { year: 1258, month: 2 }, 'olive'],
      ],
    },
    {
      name: 'Occident chrétien',
      periods: [
        { label: 'Empire carolingien', from: 800, to: 843, color: 'ardoise' },
        { label: 'Première croisade', from: 1095, to: 1099, color: 'brique', shape: 'bracket' },
      ],
      events: [
        ['Bataille de Poitiers', 732, 'ardoise'],
        ['Couronnement de Charlemagne', { year: 800, month: 12, day: 25 }, 'ardoise'],
        ['Prise de Jérusalem par les croisés', { year: 1099, month: 7, day: 15 }, 'brique'],
      ],
    },
  ],
};

export const renaissance: TemplateSeed = {
  id: 'renaissance',
  title: 'Humanisme, réformes et grandes découvertes',
  levels: ['5e'],
  from: 1440,
  to: 1720,
  lanes: [
    {
      name: 'Pouvoirs',
      periods: [
        { label: 'François Iᵉʳ', from: 1515, to: 1547, color: 'foret' },
        { label: 'Charles Quint, empereur', from: 1519, to: 1556, color: 'ocre', shape: 'bracket' },
        { label: 'Guerres de Religion', from: 1562, to: 1598, color: 'prune', fillStyle: 'hatch' },
        { label: 'Louis XIV', from: 1643, to: 1715, color: 'brique' },
      ],
      events: [
        ['Massacre de la Saint-Barthélemy', { year: 1572, month: 8, day: 24 }, 'prune'],
        ['Édit de Nantes', { year: 1598, month: 4 }, 'ocre'],
      ],
    },
    {
      name: 'Idées et découvertes',
      periods: [
        { label: 'Tour du monde de Magellan', from: 1519, to: 1522, color: 'canard', shape: 'arrow' },
      ],
      events: [
        ['Gutenberg imprime la Bible', { year: 1455, circa: true }, 'encre'],
        ['Prise de Constantinople par les Ottomans', { year: 1453, month: 5, day: 29 }, 'lie-de-vin'],
        ['Christophe Colomb atteint l’Amérique', { year: 1492, month: 10, day: 12 }, 'canard'],
        ['Vasco de Gama atteint l’Inde', 1498, 'canard'],
        ['Les 95 thèses de Luther', { year: 1517, month: 10, day: 31 }, 'ardoise'],
        ['Copernic : la Terre tourne autour du Soleil', 1543, 'encre'],
      ],
    },
  ],
};

export const guerresTotales: TemplateSeed = {
  id: 'guerres-totales',
  title: 'L’Europe, théâtre des guerres totales (1914-1945)',
  levels: ['3e'],
  from: 1912,
  to: 1947,
  lanes: [
    {
      name: 'Guerres',
      periods: [
        { label: 'Première Guerre mondiale', from: { year: 1914, month: 7, day: 28 }, to: { year: 1918, month: 11, day: 11 }, color: 'brique' },
        { label: 'Seconde Guerre mondiale', from: { year: 1939, month: 9, day: 1 }, to: { year: 1945, month: 9, day: 2 }, color: 'lie-de-vin' },
      ],
      events: [
        ['Génocide des Arméniens', { year: 1915, month: 4 }, 'brique'],
        ['Bataille de Verdun', { year: 1916, month: 2, day: 21 }, 'brique'],
        ['Armistice', { year: 1918, month: 11, day: 11 }, 'brique'],
        ['Traité de Versailles', { year: 1919, month: 6, day: 28 }, 'terre'],
        ['Débarquement en Normandie', { year: 1944, month: 6, day: 6 }, 'lie-de-vin'],
        ['Capitulation de l’Allemagne', { year: 1945, month: 5, day: 8 }, 'lie-de-vin'],
        ['Bombe atomique sur Hiroshima', { year: 1945, month: 8, day: 6 }, 'lie-de-vin'],
      ],
    },
    {
      name: 'Régimes et sociétés',
      periods: [
        { label: 'Allemagne nazie', from: { year: 1933, month: 1 }, to: { year: 1945, month: 5 }, color: 'pierre' },
        { label: 'Régime de Vichy', from: { year: 1940, month: 7 }, to: { year: 1944, month: 8 }, color: 'terre', shape: 'bracket' },
      ],
      events: [
        ['Révolution d’Octobre en Russie', { year: 1917, month: 11, day: 7 }, 'ocre'],
        ['Naissance de l’URSS', { year: 1922, month: 12, day: 30 }, 'ocre'],
        ['Krach de Wall Street', { year: 1929, month: 10, day: 24 }, 'ardoise'],
        ['Hitler devient chancelier', { year: 1933, month: 1, day: 30 }, 'pierre'],
        ['Victoire du Front populaire', { year: 1936, month: 5 }, 'foret'],
        ['Appel du général de Gaulle', { year: 1940, month: 6, day: 18 }, 'encre'],
      ],
    },
  ],
};

export const mondeDepuis1945: TemplateSeed = {
  id: 'monde-depuis-1945',
  title: 'Le monde depuis 1945',
  levels: ['3e'],
  from: 1944,
  to: 2010,
  lanes: [
    {
      name: 'Monde',
      periods: [
        { label: 'Guerre froide', from: 1947, to: { year: 1991, month: 12 }, color: 'ardoise' },
        { label: 'Mur de Berlin', from: { year: 1961, month: 8, day: 13 }, to: { year: 1989, month: 11, day: 9 }, color: 'pierre', shape: 'bracket' },
      ],
      events: [
        ['Création de l’ONU', { year: 1945, month: 6, day: 26 }, 'canard'],
        ['Indépendance de l’Inde', { year: 1947, month: 8, day: 15 }, 'ocre'],
        ['Crise de Cuba', { year: 1962, month: 10 }, 'ardoise'],
        ['Chute du mur de Berlin', { year: 1989, month: 11, day: 9 }, 'canard'],
        ['Fin de l’URSS', { year: 1991, month: 12, day: 25 }, 'ardoise'],
        ['Attentats du 11 septembre', { year: 2001, month: 9, day: 11 }, 'lie-de-vin'],
      ],
    },
    {
      name: 'France et Europe',
      periods: [
        { label: 'Guerre d’Algérie', from: { year: 1954, month: 11, day: 1 }, to: { year: 1962, month: 3, day: 18 }, color: 'terre', fillStyle: 'hatch' },
      ],
      events: [
        ['Traité de Rome', { year: 1957, month: 3, day: 25 }, 'encre'],
        ['Naissance de la Vᵉ République', { year: 1958, month: 10, day: 4 }, 'brique'],
        ['Indépendance de l’Algérie', { year: 1962, month: 7, day: 5 }, 'terre'],
        ['Mai 68', { year: 1968, month: 5 }, 'foret'],
        ['Traité de Maastricht', { year: 1992, month: 2, day: 7 }, 'encre'],
        ['L’euro entre en circulation', { year: 2002, month: 1, day: 1 }, 'encre'],
      ],
    },
  ],
};
