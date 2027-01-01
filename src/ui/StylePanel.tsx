/**
 * Réglages personnels d'une frise — DESIGN.md §25.
 *
 * Chaque choix se montre par un dessin, dans les couleurs de la frise : on
 * compare des résultats, pas des noms. « Comme le thème » est toujours là, et
 * retire le réglage du fichier au lieu d'y écrire la valeur du thème.
 */
import { useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { dressDocument } from '../core/commands';
import { BACKDROP_IDS, COLORWAYS, CORNERS, INTENSITIES, MARKERS, STROKES, type DocumentStyle, type KronoDocument } from '../core/types';
import { Marks } from '../renderer/Marks';
import { themeColors } from '../renderer/themeColors';
import { FACE_IDS, faceById, type FaceId } from '../shared/faces';
import { markerPath, rectPath } from '../shared/marks';
import { contrastRatio } from '../shared/palette';
import { deleteStyle, saveStyle, stylesStore } from '../store/styles';
import { themeById, type Theme } from '../themes';
import { backdrop } from '../themes/backdrop';
import { sameStyle, shuffleLook } from '../themes/looks';
import { documentTheme, styledTheme } from '../themes/style';
import { Check, Choices, ColorField, PanelButton, Tiles, commit, patchStyle } from './fields';
import { morph } from './morph';
import { STYLE } from './strings';
import { ThemePreview } from './ThemePicker';
import { resolveToken } from './tokenValues';

const THEME = 'theme';
type OrTheme<T extends string> = T | typeof THEME;
const names = <T extends string>(ids: readonly T[], labels: Readonly<Record<T, string>>, first: string = STYLE.asTheme): { value: OrTheme<T>; label: string }[] =>
  [{ value: THEME, label: first }, ...ids.map((id) => ({ value: id, label: labels[id] }))];
/** « Comme le thème » n'est pas une valeur : c'est l'absence de réglage. */
const own = <T extends string>(value: OrTheme<T>): T | undefined => (value === THEME ? undefined : value);

const dress = (themeId: string, style: DocumentStyle | undefined): void => morph(() => commit(dressDocument(themeId, style ?? null)));

export function StylePanel({ doc }: { doc: KronoDocument }): JSX.Element {
  const style = doc.style ?? {}, base = themeById(doc.themeId), theme = documentTheme(doc);
  const paper = resolveToken(theme.paper), ink = resolveToken(theme.axisInk), plain = base.monochrome === true;
  /** le thème avec ce seul réglage changé : ce que la vignette doit montrer */
  const trial = (patch: DocumentStyle, without?: keyof DocumentStyle): Theme => {
    const next = { ...style, ...patch };
    if (without) delete next[without];
    return styledTheme(base, next);
  };
  const sheet = (content: JSX.Element, of: Theme = theme, width = 48, height = 28): JSX.Element => <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
    <rect width={width} height={height} rx={4} fill={resolveToken(of.paper)} />{content}</svg>;
  const letters = (face: FaceId | undefined, fallback: FaceId): JSX.Element => <span className="faceSample" style={{ fontFamily: faceById(face ?? fallback).family }}>{STYLE.faces[face ?? fallback]}</span>;

  return <details className="stylePanel">
    <summary>{STYLE.customize}</summary>
    <PanelButton icon="replay" label={STYLE.reset} disabled={doc.style === undefined} onClick={() => dress(doc.themeId, undefined)} />

    <h4>{STYLE.colors}</h4>
    <ColorField label={STYLE.paper} value={paper} onChange={(value) => patchStyle({ paper: value })} onClear={style.paper === undefined ? undefined : () => patchStyle({ paper: undefined })} />
    <ColorField label={STYLE.ink} value={ink} onChange={(value) => patchStyle({ ink: value })} onClear={style.ink === undefined ? undefined : () => patchStyle({ ink: undefined })} />
    {contrastRatio(ink, paper) < 4.5 && <div className="styleWarning" role="alert">
      <p>{STYLE.lowContrast}</p>
      {/* Retirer l'encre suffit quand le papier est choisi : elle s'en déduit. Sinon, on fixe aussi le papier. */}
      <PanelButton icon="check" label={STYLE.autoInk} onClick={() => patchStyle({ ink: undefined, paper })} />
    </div>}
    {plain && <p>{STYLE.monochrome}</p>}
    <Tiles label={STYLE.palette} disabled={plain} value={style.colorway ?? THEME} options={names(COLORWAYS, STYLE.colorways)}
      onChange={(value) => patchStyle({ colorway: own(value) })}
      render={(value) => { const tried = own(value) === undefined ? trial({}, 'colorway') : trial({ colorway: own(value)! });
        return sheet(<>{['brique', 'ble', 'canard', 'encre', 'prune'].map((color, i) => <circle key={color} cx={8 + i * 8} cy={14} r={5} fill={themeColors(color, tried).base} />)}</>); }} />
    <Tiles label={STYLE.intensity} disabled={plain} value={style.intensity ?? THEME} options={names(INTENSITIES, STYLE.intensities)}
      onChange={(value) => patchStyle({ intensity: own(value) })}
      render={(value) => { const { fill, base: edge } = themeColors('brique', own(value) === undefined ? trial({}, 'intensity') : trial({ intensity: own(value)! })); return sheet(<rect x={7} y={8} width={34} height={12} rx={3} fill={fill} stroke={edge} />); }} />

    <h4>{STYLE.pattern}</h4>
    <Tiles label={STYLE.pattern} columns={5} value={style.backdrop ?? THEME} options={names(['none', ...BACKDROP_IDS] as const, STYLE.backdrops)}
      onChange={(value) => patchStyle({ backdrop: own(value) })}
      render={(value) => { const tried = own(value) === undefined ? trial({}, 'backdrop') : trial({ backdrop: own(value)! });
        return sheet(<svg width={48} height={28} viewBox="0 0 150 88"><Marks id={`fond-${value}`} marks={backdrop(tried, 150, 88)} /></svg>, tried); }} />
    {theme.backdrop !== undefined && <>
      <ColorField label={STYLE.accent} value={resolveToken(theme.ornament ?? theme.paperLine)} onChange={(value) => patchStyle({ accent: value })} onClear={style.accent === undefined ? undefined : () => patchStyle({ accent: undefined })} />
      <Check wide label={STYLE.strongPattern} value={style.pattern === 'strong'} onChange={(on) => patchStyle({ pattern: on ? 'strong' : undefined })} />
    </>}

    <h4>{STYLE.type}</h4>
    <Tiles label={STYLE.face} columns={2} value={style.face ?? THEME} options={names(FACE_IDS, STYLE.faces)} onChange={(value) => patchStyle({ face: own(value) })}
      render={(value) => own(value) === undefined ? <span className="faceSample">{STYLE.asTheme}</span> : letters(own(value), base.face)} />
    <Tiles label={STYLE.titleFace} columns={2} value={style.titleFace ?? THEME} options={names(FACE_IDS, STYLE.faces, STYLE.asFrise)} onChange={(value) => patchStyle({ titleFace: own(value) })}
      render={(value) => own(value) === undefined ? <span className="faceSample">{STYLE.asFrise}</span> : letters(own(value), base.face)} />
    <Choices label={STYLE.titleSize} value={style.titleSize ?? 'normal'} options={(['normal', 'large', 'poster'] as const).map((value) => ({ value, label: STYLE.titleSizes[value] }))}
      onChange={(value) => patchStyle({ titleSize: value === 'normal' ? undefined : value })} />
    {doc.titleBlock === undefined && <p>{STYLE.titleOff}</p>}

    <h4>{STYLE.shapes}</h4>
    <Tiles label={STYLE.corners} columns={5} value={style.corners ?? THEME} options={names(CORNERS, STYLE.cornerNames)} onChange={(value) => patchStyle({ corners: own(value) })}
      render={(value) => { const { shape } = own(value) === undefined ? trial({}, 'corners') : trial({ corners: own(value)! }); return sheet(<path d={rectPath(7, 6, 34, 16, shape.chip / 1.6)} fill={themeColors('ardoise', theme).fill} stroke={themeColors('ardoise', theme).base} />); }} />
    <Tiles label={STYLE.stroke} columns={6} value={style.stroke ?? THEME} options={names(STROKES, STYLE.strokes)} onChange={(value) => patchStyle({ stroke: own(value) })}
      render={(value) => { const { shape } = own(value) === undefined ? trial({}, 'stroke') : trial({ stroke: own(value)! }), { fill, base: edge } = themeColors('ardoise', theme);
        return sheet(<><rect x={8} y={5} width={32} height={10} rx={2} fill={fill} stroke={edge} strokeWidth={shape.stroke} /><path d="M4 22H44" stroke={ink} strokeWidth={shape.axis} /></>); }} />
    <Tiles label={STYLE.marker} columns={5} value={style.marker ?? THEME} options={names(MARKERS, STYLE.markers)} onChange={(value) => patchStyle({ marker: own(value) })}
      render={(value) => sheet(<><path d="M4 18H44" stroke={ink} /><path d={markerPath(own(value) ?? base.marker ?? 'dot', 24, 18, 6)} fill={themeColors('brique', theme).base} stroke={paper} /></>)} />
    <Check wide label={STYLE.largeMarker} value={style.markerSize === 'large'} onChange={(on) => patchStyle({ markerSize: on ? 'large' : undefined })} />
    <Check wide label={STYLE.shadow} value={style.shadow === 'hard'} onChange={(on) => patchStyle({ shadow: on ? 'hard' : undefined })} />
  </details>;
}

export const surprise = (): void => { const { themeId, style } = shuffleLook(); dress(themeId, style); };

/** « Mes styles » : ceux que l'on a gardés sur cet appareil. */
export function SavedStyles({ doc }: { doc: KronoDocument }): JSX.Element {
  const { styles } = useStore(stylesStore), [name, setName] = useState('');
  const save = (): void => { if (name.trim() === '') return; saveStyle(name.trim(), doc.themeId, doc.style); setName(''); };
  return <details className="stylePanel">
    <summary>{STYLE.mine}{styles.length > 0 && ` (${styles.length})`}</summary>
    {styles.length === 0 ? <p>{STYLE.mineHint}</p> : <div className="themeGrid">{styles.map((saved) => <div key={saved.id} className="savedStyle">
      <button type="button" className="themeCard" aria-pressed={saved.themeId === doc.themeId && sameStyle(saved.style, doc.style)} onClick={() => dress(saved.themeId, saved.style)}>
        <ThemePreview theme={documentTheme({ themeId: saved.themeId, ...(saved.style ? { style: saved.style } : {}) })} id={saved.id} /><span>{saved.name}</span>
      </button>
      <button type="button" className="removeStyle" aria-label={STYLE.remove(saved.name)} title={STYLE.remove(saved.name)} onClick={() => deleteStyle(saved.id)}>×</button>
    </div>)}</div>}
    <form className="saveStyle" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <input type="text" aria-label={STYLE.name} placeholder={STYLE.name} maxLength={40} value={name} onChange={(event) => setName(event.target.value)} />
      <button type="submit" disabled={name.trim() === ''}>{STYLE.save}</button>
    </form>
  </details>;
}
