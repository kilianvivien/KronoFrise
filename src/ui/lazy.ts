/**
 * Ce que l'ouverture de l'éditeur n'a pas à payer : le quiz, le partage (et son
 * encodeur de QR) et Wikidata se chargent à leur première ouverture. Le service
 * worker les garde avec le reste : hors connexion, ils répondent aussi.
 */
import { lazy } from 'react';

export const Quiz = lazy(() => import('./Quiz').then((module) => ({ default: module.Quiz })));
export const ShareDialog = lazy(() => import('./ShareDialog').then((module) => ({ default: module.ShareDialog })));
export const WikidataDialog = lazy(() => import('./WikidataDialog').then((module) => ({ default: module.WikidataDialog })));
