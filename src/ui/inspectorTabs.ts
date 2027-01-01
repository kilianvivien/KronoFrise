/**
 * Les volets de l'inspecteur — DESIGN.md §3.3. Le volet choisi tient d'une
 * sélection à l'autre : on règle souvent la même chose sur plusieurs éléments.
 */
import { createStore } from 'zustand/vanilla';
import type { Spot } from './guides';

export const DOCUMENT_TABS = ['frise', 'look', 'axis'] as const;
export const ITEM_TABS = ['content', 'style', 'image'] as const;
export type DocumentTab = typeof DOCUMENT_TABS[number];
export type ItemTab = typeof ITEM_TABS[number];
export type InspectorTab = DocumentTab | ItemTab;

export const inspectorTabs = createStore<{ document: DocumentTab; item: ItemTab }>(() => ({ document: 'frise', item: 'content' }));

export const isDocumentTab = (tab: InspectorTab): tab is DocumentTab => (DOCUMENT_TABS as readonly string[]).includes(tab);

export function showTab(tab: InspectorTab): void {
  inspectorTabs.setState(isDocumentTab(tab) ? { document: tab } : { item: tab });
}

/** Le volet où se trouve un réglage que l'aide veut montrer. */
export const TAB_OF: Readonly<Record<Exclude<Spot, 'lanes'>, DocumentTab>> = { figure: 'frise', titleBlock: 'frise', theme: 'look', axis: 'axis' };
