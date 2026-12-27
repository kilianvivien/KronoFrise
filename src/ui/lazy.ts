/**
 * Ce que l'ouverture de l'éditeur n'a pas à payer : le quiz, le partage (et son
 * encodeur de QR), Wikidata et la réunion de frises se chargent à leur première ouverture. Le service
 * worker les garde avec le reste : hors connexion, ils répondent aussi.
 */
import { lazy } from 'react';

export const Quiz = lazy(() => import('./Quiz').then((module) => ({ default: module.Quiz })));
export const ShareDialog = lazy(() => import('./ShareDialog').then((module) => ({ default: module.ShareDialog })));
export const WikidataDialog = lazy(() => import('./WikidataDialog').then((module) => ({ default: module.WikidataDialog })));
export const FilmDialog = lazy(() => import('./FilmDialog').then((module) => ({ default: module.FilmDialog })));
export const GuideDialog = lazy(() => import('./GuideDialog').then((module) => ({ default: module.GuideDialog })));
export const MergeDialog = lazy(() => import('./MergeDialog').then((module) => ({ default: module.MergeDialog })));
export const Onboarding = lazy(() => import('./Onboarding').then((module) => ({ default: module.Onboarding })));
