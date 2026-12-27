/**
 * Relecture de la frise — PLAN-v2.md §5.12, DESIGN.md §17.
 *
 * Elle prend la place de la structure, pas celle de la frise : on corrige en
 * gardant la liste sous les yeux, et un point réglé en disparaît aussitôt.
 */
import { useMemo, type JSX } from 'react';
import { useStore } from 'zustand';
import { axisCovering } from '../core/axis';
import { setAxis } from '../core/commands';
import { reviewDocument } from '../core/review';
import { itemDatesText } from '../core/search';
import type { Item } from '../core/types';
import { editorStore } from '../store/editor';
import { commit, PanelButton } from './fields';
import { Icon } from './icons';
import { resolveBase } from './palette';
import { M2, REVIEW } from './strings';

export function Review({ editable, onItem, onTitle, onClose }: {
  editable: boolean; onItem: (item: Item) => void; onTitle: () => void; onClose: () => void;
}): JSX.Element {
  const doc = useStore(editorStore, (state) => state.document);
  const selection = useStore(editorStore, (state) => state.selection);
  const findings = useMemo(() => reviewDocument(doc), [doc]);
  // Deux éléments du même nom ne se distinguent que par leur bande.
  const laneName = (item: Item): string => doc.lanes.length < 2 ? '' : doc.lanes.find((lane) => lane.id === item.laneId)?.name || M2.unnamedLane;

  return <section className="outline review" aria-label={REVIEW.title}>
    <button className="panelBack" onClick={onClose}><Icon name="back" />{REVIEW.back}</button>
    <div className="sectionHeading"><h3>{REVIEW.title}</h3></div>
    <p role="status" className="reviewStatus">{findings.length === 0 ? <><Icon name="check" />{REVIEW.nothing}</> : REVIEW.count(findings)}</p>
    {findings.map(({ kind, items }) => <section key={kind} className="reviewGroup" aria-label={REVIEW.kinds[kind].title}>
      <h4>{REVIEW.kinds[kind].title}{items.length > 0 && <small>{items.length}</small>}</h4>
      <p>{REVIEW.kinds[kind].help}</p>
      {items.map((item) => <button className="outlineItem" key={item.id} aria-pressed={selection.includes(item.id)} onClick={() => onItem(item)}>
        <i data-kind={item.kind} style={{ background: resolveBase(item.color) }} />
        <span>{item.label === '' ? REVIEW.noLabel : item.label}{(kind === 'duplicate' || kind === 'conflict') && laneName(item) !== '' && <em>{laneName(item)}</em>}</span>
        <small>{itemDatesText(item)}</small>
      </button>)}
      {editable && kind === 'untitled' && <PanelButton icon="edit" label={REVIEW.rename} onClick={onTitle} />}
      {editable && kind === 'outside' && <PanelButton icon="fit" label={REVIEW.extend} onClick={() => {
        const axis = axisCovering(doc.axis, items);
        if (axis !== null) commit(setAxis(axis));
      }} />}
    </section>)}
    <p className="reviewLimits">{REVIEW.limits}</p>
  </section>;
}
