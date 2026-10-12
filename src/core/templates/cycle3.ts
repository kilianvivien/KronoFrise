/**
 * Modèles du cycle 3 (CM1, CM2, 6ᵉ) — les repères suivent les thèmes du
 * programme d'histoire. Chaque frise est un point de départ : l'enseignant
 * retire, ajoute et masque ce qu'il veut.
 */
import { bc, circa, type TemplateSeed } from './build';

/** Les régimes en cours s'arrêtent à l'année où la frise est ouverte. */
const TODAY = Math.max(new Date().getUTCFullYear(), 2026);

export const avantLaFrance: TemplateSeed = {
  id: 'avant-la-france',
  title: 'Et avant la France ?',
  levels: ['cm1'],
  from: -100,
  to: 1000,
  lanes: [
    {
      name: 'Périodes',
      periods: [
        { label: 'Gaule celtique', from: -100, to: bc(51), color: 'olive', fuzzyStart: true },
        { label: 'Gaule romaine', from: bc(51), to: 476, color: 'ocre' },
        { label: 'Mérovingiens', from: 481, to: 751, color: 'canard' },
        { label: 'Carolingiens', from: 751, to: 987, color: 'ardoise' },
      ],
    },
    {
      name: 'Repères',
      periods: [
        { label: 'Conquête de la Gaule par César', from: bc(58), to: bc(51), color: 'brique', shape: 'bracket' },
      ],
      events: [
        ['Siège d’Alésia', bc(52), 'brique'],
        ['Fin de l’Empire romain d’Occident', 476, 'ocre'],
        ['Baptême de Clovis', circa(496), 'canard'],
        ['Couronnement de Charlemagne', { year: 800, month: 12, day: 25 }, 'ardoise'],
        ['Traité de Verdun', 843, 'ardoise'],
        ['Hugues Capet devient roi', 987, 'encre'],
      ],
    },
  ],
};

export const tempsDesRois: TemplateSeed = {
  id: 'temps-des-rois',
  title: 'Le temps des rois',
  levels: ['cm1', '5e'],
  themeId: 'parchemin',
  from: 1150,
  to: 1750,
  lanes: [
    {
      name: 'Règnes',
      periods: [
        { label: 'Philippe Auguste', from: 1180, to: 1223, color: 'ardoise' },
        { label: 'Louis IX', from: 1226, to: 1270, color: 'encre' },
        { label: 'François Iᵉʳ', from: 1515, to: 1547, color: 'foret' },
        { label: 'Henri IV', from: 1589, to: 1610, color: 'ocre' },
        { label: 'Louis XIV', from: 1643, to: 1715, color: 'brique' },
      ],
    },
    {
      name: 'Repères',
      periods: [
        { label: 'Guerre de Cent Ans', from: 1337, to: 1453, color: 'lie-de-vin', fillStyle: 'hatch' },
        { label: 'Guerres de Religion', from: 1562, to: 1598, color: 'prune', fillStyle: 'hatch' },
      ],
      events: [
        ['Bataille de Bouvines', { year: 1214, month: 7, day: 27 }, 'ardoise'],
        ['Jeanne d’Arc délivre Orléans', { year: 1429, month: 5, day: 8 }, 'lie-de-vin'],
        ['Bataille de Marignan', { year: 1515, month: 9 }, 'foret'],
        ['Ordonnance de Villers-Cotterêts', { year: 1539, month: 8 }, 'foret'],
        ['Édit de Nantes', { year: 1598, month: 4 }, 'ocre'],
        ['La cour s’installe à Versailles', 1682, 'brique'],
        ['Révocation de l’édit de Nantes', { year: 1685, month: 10 }, 'brique'],
      ],
    },
  ],
};

export const regimesPolitiques: TemplateSeed = {
  id: 'regimes-politiques',
  title: 'Les régimes politiques de la France depuis 1789',
  levels: ['cm2', '4e', '3e'],
  from: 1780,
  to: TODAY,
  lanes: [
    {
      name: 'Régimes',
      periods: [
        { label: 'Monarchie constitutionnelle', from: { year: 1789, month: 7 }, to: { year: 1792, month: 9 }, color: 'ocre' },
        { label: 'Iʳᵉ République', from: { year: 1792, month: 9 }, to: { year: 1804, month: 5 }, color: 'brique' },
        { label: 'Premier Empire', from: { year: 1804, month: 5 }, to: { year: 1814, month: 4 }, color: 'encre' },
        { label: 'Restauration', from: { year: 1814, month: 4 }, to: { year: 1830, month: 7 }, color: 'ble' },
        { label: 'Monarchie de Juillet', from: { year: 1830, month: 7 }, to: { year: 1848, month: 2 }, color: 'ocre' },
        { label: 'IIᵉ République', from: { year: 1848, month: 2 }, to: { year: 1852, month: 12 }, color: 'brique' },
        { label: 'Second Empire', from: { year: 1852, month: 12 }, to: { year: 1870, month: 9 }, color: 'encre' },
        { label: 'IIIᵉ République', from: { year: 1870, month: 9 }, to: { year: 1940, month: 7 }, color: 'brique' },
        { label: 'Régime de Vichy', from: { year: 1940, month: 7 }, to: { year: 1944, month: 8 }, color: 'pierre' },
        { label: 'Gouvernement provisoire', from: { year: 1944, month: 8 }, to: { year: 1946, month: 10 }, color: 'terre' },
        { label: 'IVᵉ République', from: { year: 1946, month: 10 }, to: { year: 1958, month: 10 }, color: 'brique' },
        { label: 'Vᵉ République', from: { year: 1958, month: 10 }, to: TODAY, color: 'brique' },
      ],
    },
    {
      name: 'Conquêtes de la République',
      events: [
        ['Déclaration des droits de l’homme et du citoyen', { year: 1789, month: 8, day: 26 }, 'ocre'],
        ['Suffrage universel masculin', { year: 1848, month: 3, day: 5 }, 'foret'],
        ['Abolition de l’esclavage', { year: 1848, month: 4, day: 27 }, 'foret'],
        ['École gratuite, laïque et obligatoire', { year: 1882, month: 3, day: 28 }, 'canard'],
        ['Séparation des Églises et de l’État', { year: 1905, month: 12, day: 9 }, 'canard'],
        ['Droit de vote des femmes', { year: 1944, month: 4, day: 21 }, 'prune'],
        ['Président élu au suffrage universel direct', { year: 1962, month: 10, day: 28 }, 'ardoise'],
      ],
    },
  ],
};

export const guerresEtEurope: TemplateSeed = {
  id: 'guerres-et-europe',
  title: 'La France, des guerres mondiales à l’Union européenne',
  levels: ['cm2', '3e'],
  from: 1910,
  to: 2010,
  lanes: [
    {
      name: 'Deux guerres mondiales',
      periods: [
        { label: 'Première Guerre mondiale', from: { year: 1914, month: 7, day: 28 }, to: { year: 1918, month: 11, day: 11 }, color: 'brique' },
        { label: 'Seconde Guerre mondiale', from: { year: 1939, month: 9, day: 1 }, to: { year: 1945, month: 9, day: 2 }, color: 'lie-de-vin' },
      ],
      events: [
        ['Bataille de Verdun', { year: 1916, month: 2, day: 21 }, 'brique'],
        ['Armistice', { year: 1918, month: 11, day: 11 }, 'brique'],
        ['Appel du général de Gaulle', { year: 1940, month: 6, day: 18 }, 'lie-de-vin'],
        ['Débarquement en Normandie', { year: 1944, month: 6, day: 6 }, 'lie-de-vin'],
        ['Capitulation de l’Allemagne', { year: 1945, month: 5, day: 8 }, 'lie-de-vin'],
      ],
    },
    {
      name: 'Construction européenne',
      events: [
        ['Déclaration Schuman', { year: 1950, month: 5, day: 9 }, 'ardoise'],
        ['Traité de Rome', { year: 1957, month: 3, day: 25 }, 'ardoise'],
        ['Chute du mur de Berlin', { year: 1989, month: 11, day: 9 }, 'canard'],
        ['Traité de Maastricht', { year: 1992, month: 2, day: 7 }, 'encre'],
        ['L’euro entre en circulation', { year: 2002, month: 1, day: 1 }, 'encre'],
      ],
    },
  ],
};
