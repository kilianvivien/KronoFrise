/** L'image d'un élément — choix, taille, forme, cadrage, crédit — et celle qui passe derrière la frise. */
import { useRef, type JSX } from 'react';
import { Marks } from '../renderer/Marks';
import { themeColors } from '../renderer/themeColors';
import { framed } from '../shared/marks';
import { documentTheme } from '../themes/style';
import { IMAGE_FRAMES, IMAGE_SHAPES, IMAGE_TINTS, type DocumentBackground, type Item, type ItemImage, type KronoDocument } from '../core/types';
import { editorStore } from '../store/editor';
import { Choices, Field, PanelButton, Tiles, commit, reportError } from './fields';
import { IMAGE_TYPES, importBackground, setItemImage } from './images';
import { morph } from './morph';
import { IMAGES, M2 } from './strings';
import { resolveToken } from './tokenValues';

type Look = Omit<ItemImage, 'src'>;
const TINTS = (['original', ...IMAGE_TINTS] as const).map((value) => ({ value, label: IMAGES[value] }));
/** Retire les réglages laissés à leur valeur d'origine : le fichier ne dit que ce qui change. */
function dressed<T extends object>(value: { [K in keyof T]: T[K] | undefined }): T {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined && entry !== '')) as T;
}

function FileButton({ label, onFile }: { label: string; onFile: (file: File) => void }): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  return <>
    <input hidden type="file" ref={input} accept={IMAGE_TYPES.join(',')} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onFile(file); }} />
    <PanelButton icon="image" label={label} onClick={() => input.current?.click()} />
  </>;
}

export function ImagePanel({ item, doc }: { item: Item; doc: KronoDocument }): JSX.Element {
  const { image } = item;
  const patch = (next: ItemImage | null): void => commit({ name: 'updateItems', label: 'setImage', patches: [{ itemId: item.id, patch: { image: next } }] });
  const look = (change: { [K in keyof Look]?: Look[K] | undefined }): void => { if (image) patch(dressed<ItemImage>({ ...image, ...change })); };
  const others = doc.items.filter((entry) => entry.image !== undefined && entry.id !== item.id);
  const applyAll = (): void => {
    if (!image) return;
    const { src: _src, credit: _credit, ...shared } = image;
    void _src; void _credit;
    commit({ name: 'updateItems', label: 'setImage', patches: others.map((entry) => ({ itemId: entry.id, patch: { image: dressed<ItemImage>({ src: entry.image!.src, credit: entry.image!.credit, ...shared }) } })) });
  };
  const theme = documentTheme(doc), colors = themeColors(item.color, theme), paper = resolveToken(theme.paper);
  /** l'image elle-même avec ce réglage : on choisit sur pièce */
  const sample = (change: { [K in keyof Look]?: Look[K] | undefined }): JSX.Element => <svg viewBox="0 0 44 44" aria-hidden="true">
    <rect width={44} height={44} rx={4} fill={colors.fill} />
    <Marks marks={[framed(dressed<ItemImage>({ ...image!, ...change }), 5, 5, 34, 34, { color: colors.base, radius: 5, inks: [colors.base, paper] })]} />
  </svg>;
  return <section className="panelSection imageField">
    <h3>{M2.image}</h3>
    {image ? <img src={image.src} alt={item.label} /> : <p>{M2.imageHint}</p>}
    <div className="row">
      <FileButton label={image ? M2.replaceImage : M2.addImage} onFile={(file) => { void setItemImage(item.id, file); }} />
      {image && <PanelButton icon="trash" danger label={M2.removeImage} onClick={() => patch(null)} />}
    </div>
    {image && <>
      {item.kind === 'period' && <p>{item.shape === 'bracket' ? IMAGES.bracket : IMAGES.period}</p>}
      <Choices label={IMAGES.size} value={image.size ?? 'small'} options={(['small', 'medium', 'large'] as const).map((value) => ({ value, label: IMAGES[value] }))} onChange={(size) => look({ size: size === 'small' ? undefined : size })} />
      {item.kind === 'event' && <Choices label={IMAGES.position} value={image.position ?? 'side'} options={(['side', 'top'] as const).map((value) => ({ value, label: IMAGES[value] }))} onChange={(position) => look({ position: position === 'side' ? undefined : position })} />}
      <Tiles label={IMAGES.shape} columns={6} value={image.shape ?? 'rounded'} options={(['rounded', ...IMAGE_SHAPES] as const).map((value) => ({ value, label: IMAGES[value] }))} onChange={(shape) => look({ shape: shape === 'rounded' ? undefined : shape })}
        render={(shape) => sample({ shape: shape === 'rounded' ? undefined : shape, frame: undefined })} />
      <Tiles label={IMAGES.frame} value={image.frame ?? 'noFrame'} options={(['noFrame', ...IMAGE_FRAMES] as const).map((value) => ({ value, label: IMAGES[value] }))} onChange={(frame) => look({ frame: frame === 'noFrame' ? undefined : frame })}
        render={(frame) => sample({ frame: frame === 'noFrame' ? undefined : frame })} />
      <Tiles label={IMAGES.tint} value={image.tint ?? 'original'} options={TINTS} onChange={(tint) => look({ tint: tint === 'original' ? undefined : tint })}
        render={(tint) => sample({ tint: tint === 'original' ? undefined : tint })} />
      <Choices label={IMAGES.fit} value={image.fit ?? 'cover'} options={(['cover', 'contain'] as const).map((value) => ({ value, label: IMAGES[value] }))} onChange={(fit) => look({ fit: fit === 'cover' ? undefined : fit })} />
      {image.fit !== 'contain' && <label className="field"><span>{IMAGES.focus}</span>
        <select value={image.focus ?? 'centre'} onChange={(event) => look({ focus: event.target.value === 'centre' ? undefined : event.target.value as NonNullable<ItemImage['focus']> })}>
          {([['centre', IMAGES.centre], ['top', IMAGES.up], ['bottom', IMAGES.down], ['left', IMAGES.left], ['right', IMAGES.right]] as const).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>}
      <Field label={IMAGES.credit} value={image.credit ?? ''} onCommit={(credit) => look({ credit: credit.trim() })} />
      <p>{IMAGES.creditHint}</p>
      {others.length > 0 && <PanelButton icon="cards" label={IMAGES.applyAll} onClick={applyAll} />}
    </>}
  </section>;
}

export function BackgroundPanel({ doc }: { doc: KronoDocument }): JSX.Element {
  const { background } = doc;
  const theme = documentTheme(doc), inks = [resolveToken(theme.ornament ?? theme.axisInk), resolveToken(theme.paper)] as const;
  const set = (next: DocumentBackground | null): void => morph(() => commit({ name: 'setBackground', background: next }));
  const load = (file: File): void => void importBackground(file).then(({ src }) => {
    const { document } = editorStore.getState();
    if (document.id === doc.id) set({ ...document.background, src });
  }).catch(reportError);
  return <section className="panelSection imageField">
    <h3>{IMAGES.background}</h3>
    {background ? <img src={background.src} alt="" /> : <p>{IMAGES.backgroundHint}</p>}
    <div className="row">
      <FileButton label={background ? M2.replaceImage : M2.addImage} onFile={load} />
      {background && <PanelButton icon="trash" danger label={M2.removeImage} onClick={() => set(null)} />}
    </div>
    {background && <>
      <Choices label={IMAGES.strength} value={background.strength ?? 'soft'} options={(['soft', 'medium', 'strong'] as const).map((value) => ({ value, label: IMAGES[value] }))} onChange={(strength) => set(dressed<DocumentBackground>({ ...background, strength: strength === 'soft' ? undefined : strength }))} />
      <Tiles label={IMAGES.tint} value={background.tint ?? 'original'} options={TINTS} onChange={(tint) => set(dressed<DocumentBackground>({ ...background, tint: tint === 'original' ? undefined : tint }))}
        render={(tint) => <svg viewBox="0 0 60 34" aria-hidden="true"><Marks marks={[{ kind: 'image', src: background.src, x: 0, y: 0, width: 60, height: 34, radius: 4, ...(tint === 'original' ? {} : { tint, inks }) }]} /></svg>} />
    </>}
  </section>;
}
