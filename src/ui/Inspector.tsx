/**
 * Inspecteur — DESIGN.md §3 : rangées en grille, titres de section en
 * capitales discrètes, contrôles alignés. Il édite le document sélectionné,
 * une bande, ou les éléments sélectionnés ; il ne décide de rien lui-même :
 * chaque modification est une commande annulable.
 */
import { type JSX } from 'react';
import { useStore } from 'zustand';
import { deleteLane, dressDocument, type ItemPatch } from '../core/commands';
import { greatPeriodsPreset } from '../core/presets';
import { editorStore } from '../store/editor';
import { documentTheme } from '../themes/style';
import { FigurePicker } from './FigurePicker';
import { morph } from './morph';
import { FIGURES } from './strings';
import { AxisEditor } from './AxisEditor';
import { DateField } from './DateField';
import { Check, Choices, Colors, Field, PanelButton, commit, patchTitleBlock } from './fields';
import { Icon } from './icons';
import { BackgroundPanel, ImagePanel } from './ImagePanel';
import { SavedStyles, StylePanel, surprise } from './StylePanel';
import { FillPicker } from './FillPicker';
import { LookPicker, ThemePicker } from './ThemePicker';
import { Worksheet } from './Worksheet';
import { FILLS, INSPECTOR, M2, STYLE, TOOLBAR } from './strings';
import { Segments } from './Segments';
import { DOCUMENT_TABS, inspectorTabs, ITEM_TABS, showTab, type InspectorTab } from './inspectorTabs';
import type { Mode } from './mode';

const SHAPES = [
  { value: 'bar' as const, label: M2.bar, icon: 'bar' as const },
  { value: 'bracket' as const, label: M2.bracket, icon: 'bracket' as const },
  { value: 'arrow' as const, label: M2.arrow, icon: 'arrow' as const },
];

export function Inspector({ laneId, onLane, fit, mode = 'edit', answerKey = false, onAnswerKey = () => {} }: {
  laneId: string | null; onLane: (id: string | null) => void; fit: () => void;
  mode?: Mode; answerKey?: boolean; onAnswerKey?: (value: boolean) => void;
}): JSX.Element {
  const state = useStore(editorStore), doc = state.document, tabs = useStore(inspectorTabs);
  const items = doc.items.filter((item) => state.selection.includes(item.id));
  const lane = !items.length ? doc.lanes.find((lane) => lane.id === laneId) : undefined;
  const item = items.length === 1 ? items[0] : undefined;
  const patch = (patch: ItemPatch) => commit({ name: 'updateItems', label: 'inspectItems', patches: items.map((item) => ({ itemId: item.id, patch })) });
  const back = () => { state.select([]); onLane(null); };

  if (mode === 'worksheet') return <div className="inspectorContent">
    <header className="panelHeader"><h2>{TOOLBAR.modeWorksheet}</h2></header>
    <Worksheet answerKey={answerKey} onAnswerKey={onAnswerKey} />
  </div>;

  if (lane) return <div className="inspectorContent" key={lane.id}>
    <Header title={lane.name || M2.unnamedLane} badge={M2.lane} onBack={back} />
    <section className="panelSection">
      <Field label={M2.laneName} value={lane.name} onCommit={(name) => commit({ name: 'updateLane', laneId: lane.id, patch: { name } })} />
      <Colors label={M2.laneColor} value={lane.color ?? 'pierre'} onChange={(color) => commit({ name: 'updateLane', laneId: lane.id, patch: { color } })} />
      <Check label={M2.collapse} value={!!lane.collapsed} onChange={(collapsed) => commit({ name: 'updateLane', laneId: lane.id, patch: { collapsed } })} />
      <PanelButton icon="trash" danger label={M2.deleteLane} disabled={doc.lanes.length <= 1}
        onClick={() => { const command = deleteLane(doc, lane.id); if (command) { commit(command); onLane(null); } }} />
    </section>
  </div>;

  if (items.length) {
  const lanes = <label className="field"><span>{M2.lane}</span>
    <select value={items.every((i) => i.laneId === items[0]!.laneId) ? items[0]!.laneId : ''} onChange={(e) => patch({ laneId: e.target.value })}>
      <option value="" disabled>—</option>
      {doc.lanes.map((l) => <option key={l.id} value={l.id}>{l.name || M2.unnamedLane}</option>)}
    </select>
  </label>;
  return <div className="inspectorContent" key={items.map((i) => i.id).join(',')}>
    <Header
      title={item ? item.label || M2.item : M2.selectionCount(items.length)}
      badge={item ? (item.kind === 'event' ? M2.event : M2.period) : M2.item}
      onBack={back}
    />
    {item && <Tabs label={INSPECTOR.itemTabs} tabs={ITEM_TABS} value={tabs.item} />}
    {item && tabs.item === 'content' && <section className="panelSection">
      <Field label={M2.label} value={item.label} onCommit={(label) => patch({ label })} />
      <Field label={M2.description} value={item.description ?? ''} multiline onCommit={(description) => patch({ description: description || null })} />
      {item.kind === 'event' ? <>
        <DateField label={M2.date} value={item.date} hint onChange={(date) => patch({ date })} />
        <Check label={M2.circa} value={!!item.date.circa} onChange={(circa) => patch({ date: { ...item.date, circa } })} />
      </> : <>
        <DateField label={M2.start} value={item.start} onChange={(start) => patch({ start })} />
        <DateField label={M2.end} value={item.end} hint onChange={(end) => patch({ end })} />
      </>}
      {lanes}
    </section>}

    {(!item || tabs.item === 'style') && <section className="panelSection">
      {!item && <h3>{M2.appearance}</h3>}
      <Colors value={items[0]!.color} onChange={(color) => patch({ color })} />
      <FillPicker value={items.every((i) => (i.fillStyle ?? 'tint') === (items[0]!.fillStyle ?? 'tint')) ? (items[0]!.fillStyle ?? 'tint') : null}
        color={items[0]!.color} theme={documentTheme(doc)} disabled={items.every((i) => i.kind === 'period' && i.shape === 'bracket')}
        onChange={(fillStyle) => patch({ fillStyle: fillStyle === 'tint' ? null : fillStyle })} />
      {items.some((i) => i.kind === 'period' && i.shape === 'bracket') && <p>{FILLS.bracketHint}</p>}
    </section>}
    {item && tabs.item === 'style' && <section className="panelSection">
      {item.kind === 'period' && <>
        <Choices label={M2.shape} value={item.shape} options={SHAPES} onChange={(shape) => patch({ shape })} />
        <Check label={M2.fuzzyStart} value={!!item.fuzzyStart} onChange={(fuzzyStart) => patch({ fuzzyStart })} />
        <Check label={M2.fuzzyEnd} value={!!item.fuzzyEnd} onChange={(fuzzyEnd) => patch({ fuzzyEnd })} />
      </>}
      <Check label={M2.pinned} value={item.pinnedRow !== undefined} onChange={(pinned) => patch({ pinnedRow: pinned ? 0 : null })} />
      {item.pinnedRow !== undefined && <Field label={M2.row} type="number" value={String(item.pinnedRow + 1)} onCommit={(value) => patch({ pinnedRow: Number(value) - 1 })} />}
    </section>}
    {item && tabs.item === 'image' && <ImagePanel item={item} doc={doc} />}

    {!item && <section className="panelSection">
      <h3>{M2.placement}</h3>
      {lanes}
      <p>{M2.multiHint}</p>
    </section>}
  </div>;
  }

  return <div className="inspectorContent">
    <header className="panelHeader"><h2>{M2.document}</h2></header>
    <Tabs label={INSPECTOR.documentTabs} tabs={DOCUMENT_TABS} value={tabs.document} />
    {tabs.document === 'frise' && <>
    <section className="panelSection">
      <Field label={M2.title} value={doc.meta.title} onCommit={(title) => commit({ name: 'setTitle', title })} />
      <Field label={M2.author} value={doc.meta.author ?? ''} onCommit={(author) => commit({ name: 'setAuthor', author: author || null })} />
    </section>
    {/* PLAN.md M4 (ajout 4) : le bloc fait partie de la scène, donc de l'image
        exportée — c'est ce qui transforme un PNG en document fini. */}
    <section className="panelSection" data-guide="titleBlock">
      <h3>{M2.titleBlock}</h3>
      <Check wide label={M2.showTitleBlock} value={doc.titleBlock !== undefined}
        onChange={(on) => commit({ name: 'setTitleBlock', block: on ? { align: 'left' } : null })} />
      {doc.titleBlock === undefined ? <p>{M2.titleBlockHint}</p> : <>
        <Field label={M2.subtitle} value={doc.titleBlock.subtitle ?? ''}
          onCommit={(subtitle) => patchTitleBlock(subtitle.trim() ? { subtitle } : { subtitle: undefined })} />
        <Choices label={M2.align} value={doc.titleBlock.align}
          options={[{ value: 'left' as const, label: M2.alignLeft, text: M2.alignLeft }, { value: 'center' as const, label: M2.alignCenter, text: M2.alignCenter }]}
          onChange={(align) => patchTitleBlock({ align })} />
        <Check wide label={M2.showAuthor} value={doc.titleBlock.author === true}
          onChange={(author) => patchTitleBlock({ author })} />
        <Check wide label={M2.showDate} value={doc.titleBlock.date === true}
          onChange={(date) => patchTitleBlock({ date })} />
      </>}
    </section>
    <section className="panelSection" data-guide="figure">
      <h3>{FIGURES.title}</h3>
      <FigurePicker value={doc.figure} theme={documentTheme(doc)} onChange={(figure) => morph(() => { commit({ name: 'setFigure', figure }); fit(); })} />
    </section>
    </>}
    {tabs.document === 'look' && <>
    <section className="panelSection" data-guide="looks">
      <h3>{STYLE.looks}</h3>
      <p>{STYLE.looksHint}</p>
      <LookPicker doc={doc} onChange={(look) => morph(() => commit(dressDocument(look.themeId, look.style)))} />
      <PanelButton icon="theme" label={STYLE.surprise} onClick={surprise} />
      <StylePanel doc={doc} />
      <SavedStyles doc={doc} />
    </section>
    <section className="panelSection" data-guide="theme">
      <h3>{M2.theme}</h3>
      <ThemePicker value={doc.themeId} onChange={(themeId) => morph(() => commit(dressDocument(themeId)))} />
      {doc.style !== undefined && <p>{STYLE.themeHint}</p>}
    </section>
    <BackgroundPanel doc={doc} />
    </>}
    {tabs.document === 'axis' && <>
      <AxisEditor axis={doc.axis} />
    <section className="panelSection">
      <h3>{M2.preset}</h3>
      <p>{M2.presetHint}</p>
      <PanelButton icon="preset" label={M2.presetAction} onClick={() => { commit(greatPeriodsPreset(doc)); fit(); }} />
    </section>
    </>}
  </div>;
}

function Tabs({ label, tabs, value }: { label: string; tabs: readonly InspectorTab[]; value: InspectorTab }): JSX.Element {
  return <Segments className="tabs" label={label}>
    {tabs.map((tab) => <button key={tab} type="button" aria-pressed={tab === value} onClick={() => showTab(tab)}>{INSPECTOR[tab]}</button>)}
  </Segments>;
}

function Header({ title, badge, onBack }: { title: string; badge: string; onBack: () => void }): JSX.Element {
  return <header className="panelHeader">
    <button className="panelBack" aria-label={M2.backToDocument} title={M2.backToDocument} onClick={onBack}><Icon name="back" /></button>
    <h2>{title}</h2>
    <span className="badge">{badge}</span>
  </header>;
}
