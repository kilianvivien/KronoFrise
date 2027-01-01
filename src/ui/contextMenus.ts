/**
 * Ce que propose un clic droit, selon ce qu'on a visé — DESIGN.md §28.
 *
 * Des données et rien d'autre : chaque article finit par une commande
 * annulable, ou par une fonction que l'éditeur fournit (`MenuHost`). Tout
 * existe aussi ailleurs dans l'interface ; le menu est un raccourci, jamais le
 * seul chemin (un écran tactile n'a pas de clic droit).
 */
import { axisCovering, removeAxisBreak, setAxisBounds, splitAxis } from '../core/axis';
import { deleteLane, dressDocument, setColor, setLane, type Command, type ItemPatch } from '../core/commands';
import { compareDates, formatDate, fromFractionalYear, precisionOf, toFractionalYear } from '../core/dates';
import { itemEnd, itemSpan, itemStart } from '../core/document';
import { newId } from '../core/ids';
import { clearMasks, setMask } from '../core/pedagogy';
import { FIGURE_IDS, FILL_STYLES, type Item, type ItemImage, type KDate, type KronoDocument, type Lane } from '../core/types';
import { morph } from './morph';
import { LOOKS } from '../themes/looks';
import { shortcutLabel, spec, isEnabled, type CommandHandlers, type CommandId } from './commands';
import type { MenuEntry } from './ContextMenu';
import { commit, reportError } from './fields';
import { chooseImages, createFromImages, setItemImage } from './images';
import type { InspectorTab } from './inspectorTabs';
import { surprise } from './StylePanel';
import { CONTEXT as T, EDITOR, FIGURES, FILLS, M2, STYLE } from './strings';

/** Où l'on a cliqué sur la feuille. */
export interface CanvasSpot { x: number; y: number; itemId: string | null; laneId: string | null; date: KDate; axis: boolean }

export interface MenuHost {
  doc: KronoDocument;
  handlers: CommandHandlers;
  select(ids: string[]): void;
  /** saisie du nom sur la feuille ; `created` n'est ajouté qu'une fois nommé */
  rename(id: string, created?: Item): void;
  focus(id: string): void;
  /** ouvre l'inspecteur sur la sélection, ou sur la frise */
  inspect(tab: InspectorTab): void;
  showLane(id: string): void;
  /** durée visible à l'écran, en années : la taille d'une période posée au clic */
  visibleYears: number;
}

const separator: MenuEntry = { kind: 'separator' };
const action = (label: string, run: () => void, more: Partial<Extract<MenuEntry, { kind: 'action' }>> = {}): MenuEntry => ({ kind: 'action', label, run, ...more });
function command({ handlers }: MenuHost, id: CommandId): MenuEntry {
  const { icon, label } = spec(id), { checked } = handlers[id];
  return action(label, () => handlers[id].run(), { ...(icon ? { icon } : {}), hint: shortcutLabel(id), disabled: !isEnabled(handlers, id), ...(checked === undefined ? {} : { checked }) });
}
const attempt = (run: () => void) => (): void => { try { run(); } catch (error) { reportError(error); } };
const shared = <T,>(items: readonly Item[], read: (item: Item) => T): T | null => items.every((item) => read(item) === read(items[0]!)) ? read(items[0]!) : null;
const laneName = (lane: Lane): string => lane.name || M2.unnamedLane;

/** L'apparence gardée par « Copier le style », pour cette session. */
let copied: { color: string; fillStyle: Item['fillStyle']; shape: 'bar' | 'bracket' | 'arrow' | null } | null = null;

/** Un événement devient une période, ou l'inverse, sans perdre ni sa place ni ses blancs. */
export function convertItem(doc: KronoDocument, id: string): Command | null {
  const index = doc.items.findIndex((item) => item.id === id), item = doc.items[index];
  if (!item) return null;
  let next: Item;
  if (item.kind === 'event') {
    const { date, ...rest } = item, { from, to } = { from: toFractionalYear(doc.axis.start), to: toFractionalYear(doc.axis.end) };
    let end: KDate = { ...fromFractionalYear(toFractionalYear(date) + Math.max((to - from) / 12, 1 / 365), precisionOf(date)) };
    if (compareDates(date, end) >= 0) end = { ...date, year: date.year + 1 };
    next = { ...rest, kind: 'period', start: date, end, shape: 'bar' };
  } else {
    const { id, laneId, label, color, description, fillStyle, image, pinnedRow, start } = item;
    next = { id, laneId, label, color, ...(description === undefined ? {} : { description }), ...(fillStyle === undefined ? {} : { fillStyle }), ...(image === undefined ? {} : { image }), ...(pinnedRow === undefined ? {} : { pinnedRow }), kind: 'event', date: start };
  }
  const axis = axisCovering(doc.axis, [next]);
  return { name: 'batch', label: 'convertItem', commands: [
    { name: 'removeItems', entries: [{ item, index }] }, { name: 'insertItems', entries: [{ item: next, index }] },
    { name: 'restoreMasks', masks: doc.pedagogy.maskedItems }, ...(axis ? [{ name: 'setAxis', axis } as const] : []),
  ] };
}

export function itemMenu(host: MenuHost, ids: readonly string[]): MenuEntry[] {
  const { doc } = host, items = doc.items.filter((item) => ids.includes(item.id)), first = items[0];
  if (!first) return [];
  const one = items.length === 1, patch = (change: ItemPatch): void => { commit({ name: 'updateItems', label: 'inspectItems', patches: items.map(({ id }) => ({ itemId: id, patch: change })) }); };
  const periods = items.filter((item) => item.kind === 'period'), pictured = items.filter((item) => item.image);
  const look = (change: Partial<ItemImage>, drop?: keyof ItemImage): void => {
    commit({ name: 'updateItems', label: 'setImage', patches: pictured.map(({ id, image }) => { const next = { ...image!, ...change }; if (drop) delete next[drop]; return { itemId: id, patch: { image: next } }; }) });
  };
  const masks = new Map(doc.pedagogy.maskedItems.map(({ itemId, hide }) => [itemId, hide])), hidden = shared(items, ({ id }) => masks.get(id) ?? 'none');
  const mask = (hide: 'label' | 'date' | 'both' | null): void => { commit({ name: 'batch', label: 'setMask', commands: items.map(({ id }) => setMask(id, hide)) }); };
  const span = items.map(itemSpan), from = Math.min(...span.map((entry) => entry.from)), to = Math.max(...span.map((entry) => entry.to));
  const pick = (keep: (item: Item) => boolean) => (): void => host.select(doc.items.filter(keep).map(({ id }) => id));
  const shape = periods.length > 0 ? shared(periods, (item) => item.kind === 'period' ? item.shape : null) : null, fill = shared(items, (item) => item.fillStyle ?? 'tint');
  const size = pictured.length > 0 ? shared(pictured, (item) => item.image!.size ?? 'small') : null, tint = pictured.length > 0 ? shared(pictured, (item) => item.image!.tint ?? 'none') : null;

  return [
    { kind: 'title', label: one ? first.label || M2.item : M2.selectionCount(items.length) },
    { kind: 'colors', value: shared(items, (item) => item.color), run: (color) => commit(setColor(items.map(({ id }) => id), color)) },
    separator,
    ...(one ? [action(T.rename, () => host.rename(first.id), { icon: 'edit', hint: 'F2' })] : []),
    action(T.details, () => host.inspect('content'), { icon: 'inspector' }),
    command(host, 'edit.duplicate'),
    { kind: 'menu', label: T.image, icon: 'image', entries: [
      ...(one ? [action(first.image ? M2.replaceImage : M2.addImage, () => { void chooseImages().then(([file]) => { if (file) return setItemImage(first.id, file); }); }, { icon: 'image' })] : []),
      ...(pictured.length > 0 ? [
        { kind: 'title', label: T.imageSize } as const, ...(['small', 'medium', 'large'] as const).map((value) => action(T.sizes[value], () => value === 'small' ? look({}, 'size') : look({ size: value }), { checked: size === value })),
        { kind: 'title', label: T.imageTint } as const, ...(['none', 'gray', 'sepia', 'duo'] as const).map((value) => action(T.tints[value], () => value === 'none' ? look({}, 'tint') : look({ tint: value }), { checked: tint === value })),
        separator, ...(one ? [action(T.imageMore, () => host.inspect('image'), { icon: 'theme' })] : []),
        action(M2.removeImage, () => patch({ image: null }), { icon: 'trash', danger: true }),
      ] : []),
      ...(!one && pictured.length === 0 ? [action(T.noImage, () => {}, { disabled: true })] : []),
    ] },
    separator,
    { kind: 'menu', label: FILLS.title, icon: 'theme', entries: FILL_STYLES.map((style) => action(FILLS[style], () => patch({ fillStyle: style === 'tint' ? null : style }), { checked: fill === style })) },
    ...(periods.length > 0 ? [{ kind: 'menu', label: M2.shape, icon: 'bar', entries: [
      ...(['bar', 'bracket', 'arrow'] as const).map((value) => action(M2[value], () => commit({ name: 'updateItems', label: 'inspectItems', patches: periods.map(({ id }) => ({ itemId: id, patch: { shape: value } })) }), { icon: value, checked: shape === value })),
      separator,
      ...(['fuzzyStart', 'fuzzyEnd'] as const).map((edge) => { const on = periods.every((item) => item.kind === 'period' && item[edge] === true); return action(M2[edge], () => commit({ name: 'updateItems', label: 'inspectItems', patches: periods.map(({ id }) => ({ itemId: id, patch: { [edge]: on ? null : true } })) }), { checked: on }); }),
    ] } as const] : []),
    ...(one ? [action(T.copyStyle, () => { copied = { color: first.color, fillStyle: first.fillStyle, shape: first.kind === 'period' ? first.shape : null }; }, { icon: 'duplicate' })] : []),
    action(T.pasteStyle, () => {
      const style = copied!;
      commit({ name: 'updateItems', label: 'pasteStyle', patches: items.map((item) => ({ itemId: item.id, patch: { color: style.color, fillStyle: style.fillStyle ?? null, ...(item.kind === 'period' && style.shape ? { shape: style.shape } : {}) } })) });
    }, { disabled: copied === null }),
    separator,
    { kind: 'menu', label: T.moveTo, icon: 'lane', entries: [
      ...doc.lanes.map((lane) => action(laneName(lane), () => commit(setLane(items.map(({ id }) => id), lane.id)), { checked: items.every((item) => item.laneId === lane.id) })),
      separator, action(M2.newLane, () => { const lane = { id: newId(), name: M2.newLane }; commit({ name: 'batch', label: 'setLane', commands: [{ name: 'insertLane', lane, at: doc.lanes.length }, setLane(items.map(({ id }) => id), lane.id)] }); host.showLane(lane.id); }, { icon: 'plus' }),
    ] },
    ...(one ? [action(first.kind === 'event' ? T.toPeriod : T.toEvent, () => { const change = convertItem(doc, first.id); if (change) commit(change); }, { icon: first.kind === 'event' ? 'period' : 'event' })] : []),
    { kind: 'menu', label: T.mask, icon: 'mask', entries: ([['none', T.masks.none], ['label', T.masks.label], ['date', T.masks.date], ['both', T.masks.both]] as const).map(([value, label]) => action(label, () => mask(value === 'none' ? null : value), { checked: hidden === value })) },
    { kind: 'menu', label: T.select, icon: 'navigate', entries: [
      action(T.sameColor, pick((item) => items.some(({ color }) => color === item.color))),
      action(T.sameLane, pick((item) => items.some(({ laneId }) => laneId === item.laneId))),
      action(T.sameKind, pick((item) => items.some(({ kind }) => kind === item.kind))),
      separator,
      action(T.before, pick((item) => itemSpan(item).from <= from)), action(T.after, pick((item) => itemSpan(item).from >= from)),
      action(T.during, pick((item) => { const { from: start, to: end } = itemSpan(item); return start <= to && end >= from; })),
    ] },
    ...(one ? [action(T.focus, () => host.focus(first.id), { icon: 'fit' })] : [action(T.fitAxis, () => fitAxis(items), { icon: 'fit' })]),
    separator,
    { ...command(host, 'edit.delete'), danger: true } as MenuEntry,
  ];
}

export function laneMenu(host: MenuHost, laneId: string): MenuEntry[] {
  const { doc } = host, index = doc.lanes.findIndex(({ id }) => id === laneId), lane = doc.lanes[index];
  if (!lane) return [];
  const inside = doc.items.filter((item) => item.laneId === laneId), update = (patch: { collapsed?: boolean; color?: string }): void => { commit({ name: 'updateLane', laneId, patch }); };
  const move = (step: -1 | 1): void => { const ids = doc.lanes.map(({ id }) => id); ids.splice(index + step, 0, ...ids.splice(index, 1)); commit({ name: 'reorderLanes', ids }); };
  const insert = (at: number): void => { const fresh = { id: newId(), name: M2.newLane }; commit({ name: 'insertLane', lane: fresh, at }); host.showLane(fresh.id); };
  return [
    { kind: 'title', label: laneName(lane) },
    { kind: 'colors', value: lane.color ?? 'pierre', run: (color) => update({ color }) },
    separator,
    action(T.laneSettings, () => host.showLane(laneId), { icon: 'edit' }),
    action(lane.collapsed ? M2.expand : M2.collapse, () => update({ collapsed: !lane.collapsed }), { icon: lane.collapsed ? 'chevronDown' : 'chevronRight' }),
    action(T.selectLaneItems, () => host.select(inside.map(({ id }) => id)), { icon: 'navigate', disabled: inside.length === 0 }),
    action(T.colorLaneItems, () => commit(setColor(inside.map(({ id }) => id), lane.color ?? 'pierre')), { icon: 'theme', disabled: inside.length === 0 }),
    separator,
    action(M2.moveUp, () => move(-1), { icon: 'arrowUp', disabled: index === 0 }), action(M2.moveDown, () => move(1), { icon: 'arrowDown', disabled: index === doc.lanes.length - 1 }),
    action(T.laneAbove, () => insert(index), { icon: 'plus' }), action(T.laneBelow, () => insert(index + 1), { icon: 'plus' }),
    separator,
    action(M2.deleteLane, () => { const change = deleteLane(doc, laneId); if (change) commit(change); }, { icon: 'trash', danger: true, disabled: doc.lanes.length < 2 }),
  ];
}

/** L'axe s'ajuste à ces éléments, avec un peu d'air. */
function fitAxis(items: readonly Item[]): void {
  const starts = items.map(itemStart), ends = items.map(itemEnd);
  const from = Math.min(...starts.map(toFractionalYear)), to = Math.max(...ends.map(toFractionalYear)), margin = Math.max((to - from) * 0.06, 1);
  attempt(() => commit({ name: 'setAxis', axis: { start: { year: Math.floor(from - margin) }, end: { year: Math.ceil(to + margin) }, segments: [{ until: { year: Math.ceil(to + margin) }, weight: 1 }] } }))();
}

function axisEntries({ doc }: MenuHost, date: KDate): MenuEntry[] {
  const day = formatDate(date), { axis } = doc, set = (make: () => KronoDocument['axis']) => attempt(() => commit({ name: 'setAxis', axis: make() }));
  return [
    action(T.startHere(day), set(() => setAxisBounds(axis, date, axis.end)), { icon: 'first' }), action(T.endHere(day), set(() => setAxisBounds(axis, axis.start, date)), { icon: 'last' }),
    action(T.fitAxisAll, () => fitAxis(doc.items), { icon: 'fit', disabled: doc.items.length === 0 }),
    separator,
    action(T.breakHere(day), set(() => splitAxis(axis, date)), { icon: 'scissors', disabled: axis.segments.length >= 8 }),
    ...axis.segments.slice(0, -1).map((segment, index) => action(T.removeBreak(formatDate(segment.until)), set(() => removeAxisBreak(axis, index)), { icon: 'trash' as const })),
  ];
}

export function axisMenu(host: MenuHost, date: KDate): MenuEntry[] {
  return [{ kind: 'title', label: M2.axis }, ...axisEntries(host, date), separator, action(T.axisSettings, () => host.inspect('axis'), { icon: 'inspector' })];
}

export function canvasMenu(host: MenuHost, { date, laneId }: CanvasSpot): MenuEntry[] {
  const { doc } = host, day = formatDate(date), target = laneId ?? doc.lanes[0]!.id, lane = doc.lanes.find(({ id }) => id === target);
  const base = () => ({ id: newId(), laneId: target, color: doc.items.at(-1)?.color ?? 'brique' });
  const addPeriod = (): void => {
    const end = fromFractionalYear(toFractionalYear(date) + host.visibleYears / 7, precisionOf(date));
    const created: Item = { ...base(), kind: 'period', label: EDITOR.period, start: date, end: compareDates(date, end) < 0 ? end : { ...date, year: date.year + 1 }, shape: 'bar' };
    host.rename(created.id, created);
  };
  const figure = doc.figure ?? null;
  return [
    action(T.eventHere(day), () => { const created: Item = { ...base(), kind: 'event', label: EDITOR.event, date }; host.rename(created.id, created); }, { icon: 'event' }),
    action(T.periodHere(day), addPeriod, { icon: 'period' }),
    action(T.imagesHere, () => { void chooseImages(true).then((files) => { if (files.length > 0) return createFromImages(files, date, target); }); }, { icon: 'image' }),
    separator,
    command(host, 'edit.undo'), command(host, 'edit.redo'), command(host, 'edit.selectAll'),
    separator,
    ...(lane && figure === null ? [{ kind: 'menu', label: T.lane(laneName(lane)), icon: 'lane', entries: laneMenu(host, lane.id).slice(1) } as const] : []),
    { kind: 'menu', label: M2.axis, icon: 'scissors', entries: axisEntries(host, date) },
    { kind: 'menu', label: STYLE.looks, icon: 'theme', entries: [
      action(STYLE.surprise, surprise, { icon: 'theme' }), action(T.styleSettings, () => host.inspect('look'), { icon: 'inspector' }), separator,
      ...LOOKS.map((look) => action(look.name, () => morph(() => commit(dressDocument(look.themeId, look.style))))),
    ] },
    { kind: 'menu', label: FIGURES.title, icon: 'figure', entries: [null, ...FIGURE_IDS].map((id) => action(FIGURES.names[id ?? 'bands'], () => { morph(() => commit({ name: 'setFigure', figure: id })); host.handlers['view.zoomFit'].run(); }, { checked: figure === id })) },
    ...(doc.pedagogy.maskedItems.length > 0 ? [action(T.clearMasks, () => commit(clearMasks()), { icon: 'mask' })] : []),
    separator,
    command(host, 'view.zoomFit'), command(host, 'mode.present'), command(host, 'file.export'),
  ];
}
