import { createFromImages, imageFiles, setItemImage } from './images';
import { Suspense, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type JSX } from 'react';
import { useStore } from 'zustand';
import { addItems, deleteItems, setLane } from '../core/commands';
import { createDocument } from '../core/document';
import type { Item } from '../core/types';
import { axisCovering, middleOfAxis } from '../core/axis';
import { formatDate, toFractionalYear } from '../core/dates';
import { datePrecision, moveSelection, nudgeStep, selectedStart } from './canvasMath';
import { csvItems } from '../core/importers';
import { newId } from '../core/ids';
import { fold } from '../core/search';
import { editorStore } from '../store/editor';
import { isEdited, isPreserved, linkedFile, loadFile, openDocument, relinkFile, saveDocument, settleFile } from '../store/documentFile';
import { platform } from '../platform';
import { COMMAND_IDS, commandForKey, iconOf, isCommandId, isEnabled, menuKey, matches, shortcutLabel, spec, type CommandHandlers, type CommandId, type IconCommandId } from './commands';
import { startPersistence } from '../store/persistence';
import { AGENTS, APP_LINKS, CONTEXT, CONFIRM, EXPORT, DOC, EDITOR, FIGURES, LIBRARY, M2, TOOLBAR, WINDOW, WORKSHEET } from './strings';
import { EditorCanvas, type Tool } from './EditorCanvas';
import { FIGURE_ZOOM_MAX, FigureCanvas } from './FigureCanvas';
import { useThumbnail } from './useThumbnail';
import styles from './Editor.module.css';
import { fitInsets } from '../layout/fit';
import { canvasMeasurer } from './measureText';
import { makeScale } from '../layout/scale';
import { clampPan } from './camera';
import { AppearancePicker } from './AppearancePicker';
import { Tutorial } from './Tutorial';
import { AdviceCard } from './AdviceCard';
import type { GuideId, Spot } from './guides';
import { spotlight } from './spotlight';
import { appearanceStore, setTutorialDone } from '../store/appearance';
import { Icon, type IconName } from './icons';
import { Inspector } from './Inspector';
import { CommandPalette } from './CommandPalette';
import type { Mode } from './mode';
import { useCamera } from './useCamera';
import { Segments } from './Segments';
import { focusCamera } from './presentationCamera';
import { FilmDialog, GuideDialog, MergeDialog, Onboarding, Quiz, ShareDialog, WikidataDialog } from './lazy';
import { Presentation } from './Presentation';
import { Library } from './Library';
import { ExportDialog } from './ExportDialog';
import { AgentSkillDialog } from './AgentSkillDialog';
import { ContextMenu, openMenuByKey, type OpenMenu } from './ContextMenu';
import { isMac } from './keys';
import { axisMenu, canvasMenu, itemMenu, laneMenu, type CanvasSpot, type MenuHost } from './contextMenus';
import type { Renaming } from './EditorCanvas';
import { isDocumentTab, showTab, TAB_OF } from './inspectorTabs';
import { useAgentPresence } from './agentPresence';
import { SetupDialog } from './SetupDialog';
import { Outline } from './Outline';
import { Review } from './Review';
import { Minimap } from './Minimap';
import { PwaPrompts } from './PwaPrompts';
import { UpdateBanner, UpdateDialog } from './Updates';
import { startUpdateChecks } from '../store/updates';
import { ToolbarOverflow } from './ToolbarOverflow';
import { useToolbarOverflow } from './useToolbarOverflow';
import './panels.css';

function editable(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest('input,textarea,select,[contenteditable=true],dialog');
}
/**
 * Sélection sur laquelle agit le clavier.
 *
 * Une commande qui vide la sélection — une annulation, l'ajout d'une bande —
 * laissait l'anneau de focus sur un élément que les flèches ne déplaçaient
 * plus : l'anneau mentait. On rétablit donc la sélection depuis le focus réel.
 */
function keyboardSelection(): readonly string[] {
  const current = editorStore.getState();
  if (current.selection.length) return current.selection;
  const active = document.activeElement;
  const id = active instanceof Element ? active.closest('[data-item-id]')?.getAttribute('data-item-id') : null;
  if (id !== null && id !== undefined && current.document.items.some((item) => item.id === id)) {
    current.select([id]);
    return [id];
  }
  return [];
}
export function Editor(): JSX.Element {
  const { ref: toolbarRow, compact } = useToolbarOverflow();
  const state = useStore(editorStore);
  const [tool, setTool] = useState<Tool>('auto');
  const [mode, setMode] = useState<Mode>('edit');
  const [answerKey, setAnswerKey] = useState(false);
  const [library, setLibrary] = useState(false);
  const tutorialDone = useStore(appearanceStore, (value) => value.tutorialDone);
  const [exporting, setExporting] = useState(false);
  const [agentSkill, setAgentSkill] = useState(false);
  const [setup, setSetup] = useState(false);
  const [palette, setPalette] = useState<'all' | 'find' | null>(null);
  const [sharing, setSharing] = useState(false);
  const [updating, setUpdating] = useState(false);
  useEffect(startUpdateChecks, []);
  const [wikidata, setWikidata] = useState(false);
  const [filming, setFilming] = useState(false);
  /** le centre d'aide : fermé, à son sommaire, ou à un guide précis */
  const [guide, setGuide] = useState<GuideId | 'first' | null>(null);
  const [merging, setMerging] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const { zoom, pan, setZoom, setPan, glide, target } = useCamera();
  /** l'accueil montre, puis la prise en main fait faire */
  const [practice, setPractice] = useState(false);
  const [sidebar, setSidebar] = useState(() => !window.matchMedia('(max-width: 1100px)').matches);
  const [inspector, setInspector] = useState(() => !window.matchMedia('(max-width: 1100px)').matches);
  const toggleSidebar = useCallback(() => {
    setSidebar((value) => !value);
    if (window.matchMedia('(max-width: 1100px)').matches) setInspector(false);
  }, []);
  const toggleInspector = useCallback(() => {
    setInspector((value) => !value);
    if (window.matchMedia('(max-width: 1100px)').matches) setSidebar(false);
  }, []);
  const review = useCallback(() => {
    setReviewing(true); setSidebar(true);
    if (window.matchMedia('(max-width: 1100px)').matches) setInspector(false);
  }, []);
  const revealInspector = useCallback(() => {
    setInspector(true);
    if (window.matchMedia('(max-width: 1100px)').matches) setSidebar(false);
  }, []);
  const [laneId, setLaneId] = useState<string | null>(null);
  const [focusItem, setFocusItem] = useState<{ id: string; serial: number; zoom?: number } | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(800);
  const insets = useMemo(() => fitInsets(state.document, canvasWidth, canvasMeasurer), [state.document, canvasWidth]);
  const [sidebarWidth, setSidebarWidth] = useState(264);
  const [title, setTitle] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string[]>([]);
  const agents = useAgentPresence();
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const closeMenu = useCallback(() => setMenu(null), [setMenu]);
  /** la frise de la dernière fois est revenue, et reliée à son fichier */
  const [restored, setRestored] = useState(false);
  const [renaming, setRenaming] = useState<Renaming | null>(null);
  const [notice, showNotice] = useState<{ text: string; exported: boolean } | null>(null);
  const setNotice = useCallback((text: string | null) => showNotice(text === null ? null : { text, exported: false }), []);
  /** un fichier vient d'être écrit : l'avis propose de le montrer */
  const announceExport = useCallback((text: string) => showNotice({ text, exported: true }), []);
  const dialog = useRef<HTMLDialogElement>(null);
  const flush = useRef<() => Promise<void>>(async () => {});
  const titleInput = useRef<HTMLInputElement>(null);
  const modeRef = useRef<Mode>('edit');
  const finishingTitle = useRef(false);
  useThumbnail(state.document, state.ready, state.revision);
  useLayoutEffect(() => { modeRef.current = mode; }, [mode]);

  useEffect(() => {
    const compact = window.matchMedia('(max-width: 1100px)');
    const changed = () => { if (compact.matches) { setSidebar(false); setInspector(false); } };
    compact.addEventListener('change', changed);
    return () => compact.removeEventListener('change', changed);
  }, []);

  useEffect(() => {
    const persistence = startPersistence(editorStore); flush.current = persistence.flush;
    void persistence.ready.then(() => relinkFile(editorStore, platform())).finally(() => setRestored(true));
    const hide = () => { if (document.visibilityState === 'hidden') void persistence.flush(); };
    const unload = (event: BeforeUnloadEvent) => {
      const current = editorStore.getState();
      void persistence.flush();
      // L'application de bureau a déjà posé la question, dans ses propres termes.
      if (platform().kind === 'web' && current.ready && current.revision !== current.savedRevision) event.preventDefault();
    };
    document.addEventListener('visibilitychange', hide); window.addEventListener('beforeunload', unload);
    return () => { persistence.stop(); document.removeEventListener('visibilitychange', hide); window.removeEventListener('beforeunload', unload); };
  }, []);
  useEffect(() => { if (title !== null) { finishingTitle.current = false; titleInput.current?.focus(); titleInput.current?.select(); } }, [title !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (deleting.length) dialog.current?.showModal(); else dialog.current?.close(); }, [deleting]);
  // Une confirmation s'efface d'elle-même ; une erreur attend d'être lue.
  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);

  // Première visite : la prise en main s'ouvre dès que la frise est prête,
  // jamais sur l'écran de chargement. Elle se referme en marquant
  // `tutorialDone`, et « Revoir le tutoriel » efface la marque.
  const tutorial = state.ready && !tutorialDone;

  const scale = useMemo(() => makeScale(state.document.axis, canvasWidth, pan, zoom, insets), [state.document.axis, canvasWidth, pan, zoom, insets]);
  const scaleRef = useRef(scale);
  useLayoutEffect(() => { scaleRef.current = scale; }, [scale]);
  const fit = useCallback(() => glide({ zoom: 1, pan: 0 }, scaleRef.current.width), [glide]);
  const stepZoom = useCallback((factor: number) => {
    // SPEC? Toolbar zoom anchors the viewport centre; wheel zoom anchors the pointer.
    const current = scaleRef.current, width = current.width;
    if (editorStore.getState().document.figure !== undefined) { glide({ zoom: Math.max(1, Math.min(FIGURE_ZOOM_MAX, target().zoom * factor)), pan: 0 }, width); return; }
    const next = Math.max(1, Math.min(5000, target().zoom * factor));
    const nextScale = makeScale(editorStore.getState().document.axis, width, 0, next, insets);
    const { pan: aimed, zoom: from } = target();
    const centre = makeScale(editorStore.getState().document.axis, width, aimed, from, insets).xToTime(width / 2);
    glide({ zoom: next, pan: clampPan(nextScale, nextScale.timeToX(centre) - width / 2) }, width);
  }, [glide, insets, target]);
  // La barre d'état est un `role="status"` : nommer l'élément unique y fait
  // annoncer sa date à chaque décalage aux flèches, sinon le clavier déplaçait
  // en silence.
  const selectedLabel = useMemo(() => {
    if (state.selection.length !== 1) return null;
    const item = state.document.items.find((candidate) => candidate.id === state.selection[0]);
    if (!item) return null;
    return item.kind === 'event'
      ? EDITOR.eventAccessible(item.label, formatDate(item.date))
      : EDITOR.periodAccessible(item.label, EDITOR.range(formatDate(item.start), formatDate(item.end)));
  }, [state.selection, state.document.items]);
  const worksheet = mode === 'worksheet';
  // Plein écran : ce qui est dessous n'est plus atteignable — sans quoi Tab, ou un
  // lecteur d'écran, y trouverait les réponses du quiz.
  const covered = mode === 'present' || mode === 'quiz';
  const changeMode = (next: Mode) => { setMode(next); setTool('auto'); if (next !== 'worksheet') setAnswerKey(false); };
  const error = useCallback((cause: unknown) => {
    editorStore.setState({ error: cause instanceof Error ? cause.message : EDITOR.fileError });
  }, []);
  const preserveCurrent = useCallback(async () => {
    if (!await settleFile(editorStore, platform())) return false;
    await flush.current();
    return isPreserved(editorStore.getState());
  }, []);
  const open = useCallback(async () => {
    try { if (await openDocument(editorStore, platform(), preserveCurrent)) fit(); }
    catch (cause) { error(cause); }
  }, [error, fit, preserveCurrent]);
  const saveBeforeUpdate = useCallback(async () => {
    await flush.current();
    const current = editorStore.getState();
    return current.ready && current.preview === null && current.savedRevision === current.revision;
  }, []);
  const save = useCallback(async (as = false) => {
    try {
      const outcome = await saveDocument(editorStore, platform(), { as });
      if (outcome.status === 'saved') { await flush.current(); setNotice(outcome.linked ? EDITOR.savedTo(outcome.name) : EDITOR.fileSaved); }
    } catch (cause) { error(cause); }
  }, [error, setNotice]);
  // Imprimer passe par l'export : ce qui sort de l'imprimante est ce qui s'exporte.
  const print = useCallback(async (masked: boolean) => {
    try {
      const { exportPdf } = await import('../export/pdf');
      await platform().printPdf(await exportPdf(editorStore.getState().document, { size: 'a4', orientation: 'landscape', wall: false, worksheet: masked, measurer: canvasMeasurer }));
    } catch (cause) { error(cause); }
  }, [error]);
  // Un `.krono` ouvert depuis l'extérieur (Finder, Dock — phase 2) suit le
  // même chemin que « Ouvrir… ». Sur le web, la plateforme n'en livre aucun.
  // Au lancement par un double-clic, il attend : la frise restaurée, arrivée
  // après lui, prendrait sa place.
  useEffect(() => !restored ? undefined : platform().onOpenFiles((files) => {
    const [first] = files;
    if (first) void loadFile(editorStore, first, preserveCurrent).then((opened) => { if (opened) fit(); }).catch(error);
  }), [restored, error, fit, preserveCurrent]);
  const edited = isEdited(state), file = linkedFile(state)?.file ?? null;
  useEffect(() => { platform().setWindowState({ title: state.document.meta.title, edited, file }); }, [state.document.meta.title, edited, file]);
  // Fermer ne perd rien : on propose d'abord d'enregistrer, puis on attend l'autosauvegarde.
  useEffect(() => platform().onClose(async () => {
    try { if (!await settleFile(editorStore, platform())) return false; }
    catch (cause) { error(cause); return false; }
    await flush.current();
    return true;
  }), [error]);
  const createNew = useCallback(async () => {
    if (!await preserveCurrent()) return;
    editorStore.getState().replace(createDocument());
    fit(); setSetup(true);
  }, [fit, preserveCurrent]);
  // Trouver un élément, c'est le voir : la caméra de la présentation le cadre.
  const showItem = (item: Item): void => {
    if (state.document.lanes.some((lane) => lane.id === item.laneId && lane.collapsed)) state.dispatch({ name: 'updateLane', laneId: item.laneId, patch: { collapsed: false } });
    state.select([item.id]); setLaneId(null);
    const { zoom } = focusCamera(state.document, item, canvasWidth, insets);
    setFocusItem((previous) => ({ id: item.id, zoom, serial: (previous?.serial ?? 0) + 1 }));
  };
  const remove = useCallback(() => {
    const current = editorStore.getState();
    if (current.selection.length >= 2) setDeleting(current.selection);
    else if (current.selection.length) { current.dispatch(deleteItems(current.document, current.selection)); current.select([]); }
  }, []);
  const duplicate = useCallback(() => {
    const current = editorStore.getState();
    const items = current.document.items.filter((item) => current.selection.includes(item.id)).map((item) => ({ ...item, id: newId() }));
    if (items.length) { current.dispatch(addItems(current.document, items)); current.select(items.map((item) => item.id)); }
  }, []);
  // PLAN.md §3.2 : les flèches décalent la sélection d'une graduation, ⇧ de dix.
  // Le pas se lit dans la règle affichée, donc il suit le zoom et le segment.
  const nudge = useCallback((direction: -1 | 1, times: number) => {
    const selection = keyboardSelection();
    const current = editorStore.getState();
    const anchor = selection.map((id) => selectedStart(current.document, id)).find((date) => date !== undefined);
    if (!anchor) return;
    const delta = nudgeStep(scaleRef.current, anchor) * times * direction;
    current.dispatch(moveSelection(current.document, selection, delta, datePrecision(anchor)));
  }, []);
  // SPEC? Le glissement vertical change de bande (PLAN.md §3.3.4) ; au clavier,
  // c'est ↑/↓ — sans équivalent, la sélection multi-bandes serait bloquée.
  const shiftLane = useCallback((direction: -1 | 1) => {
    const selection = keyboardSelection();
    const current = editorStore.getState();
    const lanes = current.document.lanes;
    const selected = current.document.items.filter((item) => selection.includes(item.id));
    if (!selected.length || lanes.length < 2) return;
    const from = Math.min(...selected.map((item) => lanes.findIndex((lane) => lane.id === item.laneId)));
    const target = lanes[Math.max(0, Math.min(lanes.length - 1, from + direction))];
    if (!target || selected.every((item) => item.laneId === target.id)) return;
    current.dispatch(setLane(selection, target.id));
  }, []);
  // Coller un tableau (docs/format.md §8.2) ajoute des éléments à la frise
  // ouverte : c'est une commande, donc annulable, et rien n'est remplacé.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (editable(event.target) || modeRef.current !== 'edit') return;
      const text = event.clipboardData?.getData('text/plain') ?? '', images = imageFiles(event.clipboardData);
      // Un tableur joint une image de ses cellules : le texte passe d'abord.
      if (images.length > 0 && text.trim() === '') {
        const { document, selection } = editorStore.getState();
        event.preventDefault();
        if (selection.length === 1) void setItemImage(selection[0]!, images[0]!);
        else void createFromImages(images, middleOfAxis(document.axis), document.lanes[0]!.id);
        return;
      }
      if (!text.includes(';') && !text.includes('\t') && !text.includes(',')) return;
      const current = editorStore.getState();
      const laneId = current.document.lanes[0]?.id;
      if (!current.ready || laneId === undefined) return;
      try {
        const { items, skipped } = csvItems(text, (name) => current.document.lanes.find((lane) => name !== '' && fold(lane.name) === fold(name))?.id ?? laneId);
        if (items.length === 0) return;
        event.preventDefault();
        // Les éléments collés hors de l'axe l'étendent : sinon ils seraient
        // invisibles. L'axe et les éléments forment une seule annulation.
        const axis = axisCovering(current.document.axis, items);
        const add = addItems(current.document, items);
        current.dispatch(axis === null ? add : { name: 'batch', label: 'pasteItems', commands: [add, { name: 'setAxis', axis }] });
        current.select(items.map((item) => item.id));
        setNotice(EDITOR.pasted(items.length, skipped.length));
      } catch { /* un collage qui n'est pas un tableau reste un collage ordinaire */ }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [setNotice]);
  const ready = state.ready, editMode = mode === 'edit', idle = state.preview === null;
  const hasSelection = state.selection.length > 0;
  const handlers: CommandHandlers = {
    'file.new': { run: () => { void createNew(); }, enabled: ready },
    'file.library': { run: () => setLibrary((value) => !value), enabled: ready, checked: library },
    'file.open': { run: () => { void open(); }, enabled: ready },
    'file.save': { run: () => { void save(); }, enabled: ready },
    'file.saveAs': { run: () => { void save(true); }, enabled: ready },
    'file.export': { run: () => setExporting(true), enabled: ready },
    'file.print': { run: () => { void print(worksheet && !answerKey); }, enabled: ready && platform().capabilities.print },
    'file.film': { run: () => setFilming(true), enabled: ready },
    'file.merge': { run: () => setMerging(true), enabled: ready && editMode },
    'file.share': { run: () => setSharing(true), enabled: ready },
    'edit.undo': { run: state.undo, enabled: state.history.past.length > 0 && idle },
    'edit.redo': { run: state.redo, enabled: state.history.future.length > 0 && idle },
    'edit.duplicate': { run: duplicate, enabled: hasSelection && editMode },
    'edit.delete': { run: remove, enabled: hasSelection && editMode },
    'edit.selectAll': { run: () => state.select(state.document.items.map((item) => item.id)), enabled: ready },
    'edit.find': { run: () => setPalette('find'), enabled: ready },
    'edit.deselect': { run: () => { state.select([]); setTool('auto'); } },
    'selection.earlier': { run: () => nudge(-1, 1), enabled: editMode },
    'selection.later': { run: () => nudge(1, 1), enabled: editMode },
    'selection.earlierFar': { run: () => nudge(-1, 10), enabled: editMode },
    'selection.laterFar': { run: () => nudge(1, 10), enabled: editMode },
    'selection.laneUp': { run: () => shiftLane(-1), enabled: editMode },
    'selection.laneDown': { run: () => shiftLane(1), enabled: editMode },
    'tool.navigate': { run: () => setTool('auto'), checked: tool === 'auto' },
    'tool.event': { run: () => setTool((value) => value === 'event' ? 'auto' : 'event'), enabled: ready && editMode, checked: tool === 'event' },
    'tool.period': { run: () => setTool((value) => value === 'period' ? 'auto' : 'period'), enabled: ready && editMode, checked: tool === 'period' },
    'insert.wikidata': { run: () => setWikidata(true), enabled: ready && editMode },
    'mode.edit': { run: () => changeMode('edit'), enabled: ready, checked: mode === 'edit' },
    'mode.present': { run: () => changeMode('present'), enabled: ready, checked: mode === 'present' },
    'mode.worksheet': { run: () => changeMode('worksheet'), enabled: ready, checked: mode === 'worksheet' },
    'mode.quiz': { run: () => changeMode('quiz'), enabled: ready, checked: mode === 'quiz' },
    'view.palette': { run: () => setPalette('all'), enabled: ready },
    'view.review': { run: () => { if (reviewing && sidebar) setReviewing(false); else review(); }, enabled: ready, checked: reviewing && sidebar },
    'view.sidebar': { run: toggleSidebar, checked: sidebar },
    'view.inspector': { run: toggleInspector, checked: inspector },
    'view.zoomIn': { run: () => stepZoom(1.5), enabled: zoom < 5000 },
    'view.zoomOut': { run: () => stepZoom(1 / 1.5), enabled: zoom > 1 },
    'view.zoomFit': { run: fit },
    'help.guides': { run: () => setGuide('first') },
    'help.tutorial': { run: () => { changeMode('edit'); setPractice(false); setTutorialDone(false); }, enabled: ready },
    'help.updates': { run: () => setUpdating(true), enabled: platform().updates !== null },
  };
  // Le clavier passe par le registre (ui/commands.ts) : un raccourci y est
  // déclaré une fois, pour l'infobulle comme pour la touche. Un seul
  // abonnement pour toute la vie de l'éditeur, qui lit toujours les
  // gestionnaires du dernier rendu.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (editable(event.target) || !editorStore.getState().ready) return;
    const desktop = platform().kind === 'desktop', id = commandForKey(event, desktop);
    if (id === null) return;
    // La barre de menus de macOS répondra elle-même : y répondre aussi ferait tout deux fois.
    const key = menuKey(id);
    if (platform().capabilities.menuShortcuts && key !== undefined && matches(key, event)) return;
    // Pendant un geste, seul Échap est entendu : il l'interrompt.
    if (editorStore.getState().preview && id !== 'edit.deselect') return;
    const enabled = isEnabled(handlers, id);
    // ⌘ + touche n'est jamais laissé au navigateur (⌘S, ⌘O, ⌘+…) ; Échap reste
    // à qui l'attend aussi — les menus surgissants s'y referment.
    if ((enabled && id !== 'edit.deselect') || event.metaKey || event.ctrlKey) event.preventDefault();
    if (enabled) handlers[id].run();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
  const onMenu = useEffectEvent((id: string) => {
    const active = document.activeElement;
    if (!isCommandId(id) || editorStore.getState().preview) return;
    if (active !== null && editable(active)) {
      // Dans un champ, le menu Édition agit sur le texte, comme partout sur un Mac.
      const text = TEXT_COMMANDS[id];
      if (text !== undefined) { document.execCommand(text); return; }
      if (active.closest('dialog') !== null || spec(id).group === 'edit') return;
      // Valide la saisie en cours : ⌘S doit enregistrer ce qu'on vient d'écrire.
      if (active instanceof HTMLElement) active.blur();
    }
    if (document.querySelector('dialog:modal') === null && isEnabled(handlers, id)) handlers[id].run();
  });
  useEffect(() => platform().onMenuCommand((id) => onMenu(id)), []);
  // Sans liste de dépendances : tout rendu peut changer ce qui est disponible.
  // La plateforme n'envoie au système que les différences.
  useEffect(() => {
    if (!platform().capabilities.nativeMenu) return;
    platform().updateMenu(Object.fromEntries(COMMAND_IDS.map((id) => {
      const { checked } = handlers[id];
      // Annuler reste offert : dans un champ, il porte sur le texte saisi.
      return [id, { enabled: isEnabled(handlers, id) || id in TEXT_COMMANDS, ...(checked === undefined ? {} : { checked }) }];
    })));
  });
  const showSpot = (spot: Spot): void => {
    changeMode('edit'); state.select([]); setLaneId(null);
    if (spot === 'lanes') { setReviewing(false); setSidebar(true); if (window.matchMedia('(max-width: 1100px)').matches) setInspector(false); } else { showTab(TAB_OF[spot]); revealInspector(); }
    spotlight(spot);
  };
  // Les menus contextuels se construisent au moment du clic, sur l'état de cet instant.
  const openMenu = (x: number, y: number, itemId: string | null, build: (host: MenuHost) => OpenMenu['entries']): void => {
    if (!editMode || !ready) return;
    const current = editorStore.getState();
    if (itemId !== null && !current.selection.includes(itemId)) current.select([itemId]);
    const selection = editorStore.getState().selection, has = selection.length > 0;
    const host: MenuHost = {
      doc: current.document, select: (ids) => { current.select(ids); setLaneId(null); },
      // La sélection vient peut-être de changer : ces deux commandes en dépendent.
      handlers: { ...handlers, 'edit.duplicate': { ...handlers['edit.duplicate'], enabled: has }, 'edit.delete': { ...handlers['edit.delete'], enabled: has } },
      rename: (id, created) => setRenaming((previous) => ({ id, created, serial: (previous?.serial ?? 0) + 1 })),
      focus: (id) => { const item = current.document.items.find((item) => item.id === id); if (item) showItem(item); },
      inspect: (tab) => { showTab(tab); if (isDocumentTab(tab)) { current.select([]); setLaneId(null); } revealInspector(); },
      showLane: (id) => { current.select([]); setLaneId(id); revealInspector(); },
      visibleYears: (toFractionalYear(current.document.axis.end) - toFractionalYear(current.document.axis.start)) / (current.document.figure === undefined ? zoom : 1),
    };
    setMenu({ x, y, label: CONTEXT.menu, entries: build(host) });
  };
  const selectedOr = (id: string): readonly string[] => { const { selection } = editorStore.getState(); return selection.includes(id) ? selection : [id]; };
  const onCanvasMenu = (spot: CanvasSpot): void => openMenu(spot.x, spot.y, spot.itemId, (host) =>
    spot.itemId !== null ? itemMenu(host, selectedOr(spot.itemId)) : spot.axis ? axisMenu(host, spot.date) : canvasMenu(host, spot));
  const command = (id: IconCommandId, options: CommandLook = {}) =>
    <CommandButton id={id} handlers={handlers} {...options} />;
  const finishTitle = (commit: boolean) => {
    if (finishingTitle.current) return;
    finishingTitle.current = true;
    if (commit && title !== null && (title.trim() || DOC.untitled) !== state.document.meta.title) state.dispatch({ name: 'setTitle', title: title.trim() || DOC.untitled });
    setTitle(null);
  };

  /** Une invite attend son tour : ni pendant un cours, ni par-dessus une boîte. */
  const promptsHidden = !state.ready || tutorial || !tutorialDone || library || exporting || agentSkill || setup || palette !== null || sharing || wikidata || merging || filming || guide !== null || covered || deleting.length > 0 || !!state.error || notice !== null;

  return <div className={styles.app} onContextMenu={(event) => {
    // Dans l'application, le menu de la page (« Recharger »…) n'a pas de sens ; celui d'un champ de texte, si.
    if (platform().kind === 'desktop' && !editable(event.target)) event.preventDefault();
  }} onKeyDown={(event) => { if (isMac && event.key === 'F10' && event.shiftKey && openMenuByKey(event.target)) event.preventDefault(); }}>
    <header data-tauri-drag-region className={styles.toolbar} inert={covered} aria-label={TOOLBAR.toolbar}>
      <div ref={toolbarRow} data-tauri-drag-region className={styles.toolbarContent} data-compact={compact}>
      {command('view.sidebar')}
      {title === null ? <button data-toolbar-title className={styles.title} title={EDITOR.renameTitle} onClick={() => setTitle(state.document.meta.title)}>{state.document.meta.title}</button> :
        <input data-toolbar-title ref={titleInput} className={styles.titleInput} aria-label={EDITOR.title} value={title} onChange={(event) => setTitle(event.target.value)} onBlur={() => finishTitle(true)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === 'Escape') finishTitle(event.key === 'Enter'); }} />}
      <div className={styles.editing}>
      <span className={styles.separator} />
      {command('edit.undo')}
      {command('edit.redo')}
      {command('edit.duplicate')}
      {command('edit.delete')}
      <span className={styles.separator} />
      </div>
      <Segments className={styles.group} label={TOOLBAR.tools}>
        {command('tool.navigate', { segment: true })}
        <span data-tour="event-tool">{command('tool.event', { segment: true })}</span>
        {command('tool.period', { segment: true })}
      </Segments>
      <div className={styles.editing}>{command('insert.wikidata')}</div>
      <span data-toolbar-spacer data-tauri-drag-region className={styles.spacer} />
      <div className={styles.desktopCommands} inert={compact}>
      <Segments className={styles.group} label={WORKSHEET.mode}>
        {MODE_COMMANDS.map((id) =>
          <span key={id} {...(id === 'mode.present' ? { 'data-tour': 'present-mode' } : {})}>{command(id, { segment: true, text: spec(id).label })}</span>)}
      </Segments>
      <span className={styles.separator} />
      {command('file.library')}
      {command('file.open')}
      {command('file.save')}
      {command('file.film')}
      {command('file.share')}
      {command('file.export', { lead: true, text: EXPORT.action })}
      </div>
      <CommandOverflow compact={compact} handlers={handlers} />
      </div>
      <div className={styles.inspectorToggle}>
        <span className={styles.separator} />
        {command('view.inspector', { atEnd: true })}
      </div>
    </header>
    <div className={styles.workspace} inert={covered}>
      <aside className={styles.sidebar} style={sidebar ? { width: sidebarWidth } : undefined} data-open={sidebar} aria-hidden={!sidebar} inert={!sidebar}>
        <div className={styles.panelContent}>
          <h2 className="srOnly">{EDITOR.sidebar}</h2>
          {reviewing ? <Review editable={editMode} onClose={() => setReviewing(false)} onTitle={() => setTitle(state.document.meta.title)}
            onItem={(item) => { showItem(item); if (window.matchMedia('(max-width: 1100px)').matches) setSidebar(false); }} /> :
          <Outline onLane={(id) => { setLaneId(id); revealInspector(); }} onFocus={(id) => { setLaneId(null); revealInspector(); setFocusItem({ id, serial: Date.now() }); }}
            onMenu={(x, y, target) => openMenu(x, y, 'itemId' in target ? target.itemId : null, (host) => 'itemId' in target ? itemMenu(host, selectedOr(target.itemId)) : laneMenu(host, target.laneId))} />}
        </div>
      </aside>
      {sidebar && <div className="sidebarResize" role="separator" aria-label={M2.resizeSidebar} aria-orientation="vertical" aria-valuemin={200} aria-valuemax={360} aria-valuenow={sidebarWidth} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setSidebarWidth(Math.max(200, Math.min(360, sidebarWidth + (e.key === 'ArrowLeft' ? -10 : 10)))); } }}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setSidebarWidth(Math.max(200, Math.min(360, e.clientX))); }} onPointerUp={(e) => e.currentTarget.releasePointerCapture(e.pointerId)} />}
      <main className={styles.main} data-tour="canvas">{state.ready ? <>{state.document.figure !== undefined
        ? <FigureCanvas key={`${state.document.id}-${state.document.figure}`} figureId={state.document.figure} tool={tool} setTool={setTool} zoom={Math.min(zoom, FIGURE_ZOOM_MAX)} setZoom={setZoom} glide={glide} onWidth={setCanvasWidth} focusItem={focusItem} worksheet={worksheet && !answerKey} readOnly={worksheet} onMenu={onCanvasMenu} renaming={renaming} />
        : <EditorCanvas insets={insets} key={state.document.id} tool={tool} setTool={setTool} zoom={zoom} setZoom={setZoom} pan={pan} setPan={setPan} onWidth={setCanvasWidth} focusItem={focusItem} glide={glide} worksheet={worksheet && !answerKey} readOnly={worksheet} onTemplates={() => setLibrary(true)} onMenu={onCanvasMenu} renaming={renaming} />}
        <div className={styles.navigator}>
        {state.document.figure === undefined ? <Minimap insets={insets} width={canvasWidth} zoom={zoom} pan={pan} setPan={setPan} /> : <p className={styles.figureNote}><Icon name="figure" />{FIGURES.names[state.document.figure]}</p>}
        <div className={styles.zoomGroup} role="group" aria-label={TOOLBAR.zoom}>
          {command('view.zoomOut', { above: true })}
          <button className={`${styles.zoom} ${styles.tip} ${styles.tipAbove}`} aria-label={`${spec('view.zoomFit').label} · ${EDITOR.zoomPercent(zoom)}`} data-tip={`${spec('view.zoomFit').label} · ${shortcutLabel('view.zoomFit')}`} onClick={handlers['view.zoomFit'].run}>{EDITOR.zoomPercent(zoom)}</button>
          {command('view.zoomIn', { atEnd: true, above: true })}
        </div>
        </div>
        <AdviceCard hidden={!editMode || tutorial || !tutorialDone || !idle || library || exporting || agentSkill || setup || palette !== null || sharing || wikidata || merging || filming || guide !== null || covered || deleting.length > 0 || !!state.error || notice !== null}
          onAction={(action) => { if ('spot' in action) showSpot(action.spot); else if ('guide' in action) setGuide(action.guide); else handlers[action.command].run(); }} />
        </> : <p>{EDITOR.loading}</p>}</main>
      <aside className={styles.inspector} data-open={inspector} aria-hidden={!inspector} inert={!inspector}><Inspector laneId={laneId} onLane={setLaneId} fit={fit} mode={mode} answerKey={answerKey} onAnswerKey={setAnswerKey} /></aside>
    </div>
    <footer className={styles.footer} inert={covered}>
      <span className={styles.status} role="status">
        {agents.message !== null
          ? <><Icon name="agentSkill" />{agents.message}</>
          : state.selection.length
          ? <><Icon name="navigate" />{selectedLabel ?? EDITOR.selected(state.selection.length)}</>
          : state.savedRevision === state.revision
            ? <><Icon name="check" />{EDITOR.saved}</>
            : <><span className={styles.pulse} aria-hidden="true" />{EDITOR.saving}</>}
      </span>
      <span className={styles.hint}>{worksheet ? WORKSHEET.hint : <><span className={styles.desktopHint}>{state.document.figure === undefined ? EDITOR.hint : FIGURES.gestures}</span><span className={styles.touchHint}>{EDITOR.touchHint}</span></>}</span>
      <AppearancePicker />
      {command('view.review', { above: true })}
      {command('view.palette', { above: true })}
      {command('help.guides', { above: true })}
      <IconButton icon="agentSkill" label={agents.open ? AGENTS.footer : APP_LINKS.agentSkill} {...(agents.open ? { pressed: true } : {})} above atEnd onClick={() => setAgentSkill(true)} />
      <a className={`${styles.icon} ${styles.tip} ${styles.tipAbove} ${styles.tipEnd}`} href="https://github.com/kilianvivien/KronoFrise" target="_blank" rel="noopener noreferrer" aria-label={APP_LINKS.github} data-tip={APP_LINKS.github}><Icon name="github" /></a>
    </footer>
    <PwaPrompts hidden={promptsHidden} save={saveBeforeUpdate} />
    <UpdateBanner hidden={promptsHidden || updating} save={saveBeforeUpdate} />
    {updating && <UpdateDialog save={saveBeforeUpdate} onClose={() => setUpdating(false)} />}
    {palette !== null && <CommandPalette key={palette} find={palette === 'find'} doc={state.document} handlers={handlers} hasSelection={hasSelection} onItem={showItem} onClose={() => setPalette(null)} />}
    <Suspense>
    {sharing && <ShareDialog worksheet={worksheet} onClose={() => setSharing(false)} onCopied={setNotice} />}
    {wikidata && <WikidataDialog onClose={() => setWikidata(false)} />}
    {guide !== null && <GuideDialog start={guide === 'first' ? null : guide} handlers={handlers} onSpot={showSpot} onClose={() => setGuide(null)} />}
    {filming && <FilmDialog onClose={() => setFilming(false)} onDone={announceExport} />}
    {merging && <MergeDialog onClose={() => setMerging(false)} onMerged={(message) => { setMerging(false); setNotice(message); fit(); review(); }} />}
    {mode === 'quiz' && state.ready && <Quiz onExit={() => changeMode('edit')} />}
    </Suspense>
    {menu && <ContextMenu key={`${menu.x}-${menu.y}`} menu={menu} onClose={closeMenu} />}
    {agentSkill && <AgentSkillDialog onClose={() => setAgentSkill(false)} />}
    {setup && state.ready && <SetupDialog onClose={() => { setSetup(false); fit(); }} />}
    {exporting && <ExportDialog worksheet={worksheet && !answerKey} onClose={() => setExporting(false)} onReview={() => { setExporting(false); review(); }} onFilm={() => { setExporting(false); setFilming(true); }} onDone={announceExport} onCopied={setNotice} />}
    {library && <Library onMerge={() => { setLibrary(false); changeMode('edit'); setMerging(true); }} onClose={() => setLibrary(false)} onImported={setNotice} onCreated={() => setSetup(true)} onOpen={(replace) => {
      void preserveCurrent().then((safe) => { if (safe) return replace().then(fit); });
    }} />}
    {mode === 'present' && state.ready && <Presentation onExit={() => changeMode('edit')} />}
    {tutorial && practice && <Tutorial mode={mode} />}
    {tutorial && !practice && <Suspense><Onboarding onClose={() => setTutorialDone(true)} onPractice={() => setPractice(true)}
      onTemplates={() => { setTutorialDone(true); setLibrary(true); }} /></Suspense>}
    {(state.error || notice) && <div className={styles.notification} data-kind={state.error ? 'error' : 'notice'} role={state.error ? 'alert' : 'status'}>
      <Icon name={state.error ? 'close' : 'check'} />
      <span>{state.error || notice?.text}</span>
      {!state.error && notice?.exported && platform().capabilities.reveal && <button className={styles.button} onClick={() => { void platform().revealExport().catch(error); }}>{WINDOW.reveal}</button>}
      <button className={styles.icon} aria-label={EDITOR.close} onClick={() => { editorStore.setState({ error: null }); setNotice(null); }}><Icon name="close" /></button>
    </div>}
    <dialog ref={dialog} className={styles.dialog} onCancel={() => setDeleting([])} aria-labelledby="delete-title">
      <h2 id="delete-title">{CONFIRM.deleteItems(deleting.length)}</h2>
      <div className={styles.dialogActions}><button className={styles.button} autoFocus onClick={() => setDeleting([])}>{CONFIRM.cancel}</button><button className={styles.danger} onClick={() => { state.dispatch(deleteItems(state.document, deleting)); state.select([]); setDeleting([]); }}>{CONFIRM.delete}</button></div>
    </dialog>
  </div>;
}
interface CommandLook {
  segment?: boolean; atEnd?: boolean; above?: boolean;
  /** l'action pleine de la barre : une seule, l'export */
  lead?: boolean;
  /** libellé visible, quand la barre est assez large */
  text?: string;
}
/**
 * Bouton d'icône : jamais d'icône sans nom accessible ni infobulle
 * (DESIGN.md §7). L'infobulle rappelle le raccourci, comme sous macOS.
 */
function IconButton({ icon, label, hint, pressed, disabled, onClick, segment = false, atEnd = false, above = false, lead = false, text }: CommandLook & {
  icon: IconName; label: string; hint?: string; pressed?: boolean; disabled?: boolean; onClick: () => void;
}): JSX.Element {
  return <button
    type="button"
    className={`${segment ? styles.segment : styles.icon} ${styles.tip} ${atEnd ? styles.tipEnd : ''} ${above ? styles.tipAbove : ''} ${lead ? styles.lead : ''}`}
    aria-label={label}
    data-tip={hint === undefined ? label : `${label} · ${hint}`}
    {...(pressed === undefined ? {} : { 'aria-pressed': pressed })}
    disabled={disabled === true}
    onClick={onClick}
  ><Icon name={icon} />{text !== undefined && <span className={styles.text}>{text}</span>}</button>;
}

/** Ce que ces commandes font quand le curseur est dans un champ de texte. */
const TEXT_COMMANDS: Partial<Record<CommandId, string>> = { 'edit.undo': 'undo', 'edit.redo': 'redo', 'edit.selectAll': 'selectAll' };

const MODE_COMMANDS = ['mode.edit', 'mode.present', 'mode.worksheet', 'mode.quiz'] as const satisfies readonly CommandId[];

/** Le menu « Autres commandes » de la barre étroite, tiré du registre. */
function CommandOverflow({ compact, handlers }: { compact: boolean; handlers: CommandHandlers }): JSX.Element {
  return <ToolbarOverflow compact={compact} groups={[
    { label: WORKSHEET.mode, actions: MODE_COMMANDS.map((id) => overflowAction(handlers, id)) },
    { label: TOOLBAR.editing, actions: (['edit.undo', 'edit.redo', 'edit.duplicate', 'edit.delete', 'insert.wikidata'] as const).map((id) => overflowAction(handlers, id)) },
    { label: M2.document, actions: [
      overflowAction(handlers, 'file.library', LIBRARY.title),
      overflowAction(handlers, 'file.open'),
      overflowAction(handlers, 'file.save'),
      overflowAction(handlers, 'file.saveAs'),
      overflowAction(handlers, 'file.merge'),
      overflowAction(handlers, 'view.review'),
      overflowAction(handlers, 'file.export'),
      overflowAction(handlers, 'file.film'),
      overflowAction(handlers, 'file.share'),
    ] },
  ]} />;
}

/** Une commande du registre, telle que le menu de débordement l'affiche. */
function overflowAction(handlers: CommandHandlers, id: IconCommandId, label: string = spec(id).label) {
  const handler = handlers[id];
  return {
    label, icon: iconOf(id), disabled: !isEnabled(handlers, id), run: handler.run,
    ...(handler.checked === undefined ? {} : { pressed: handler.checked }),
  };
}

/** Un bouton qui porte une commande du registre : nom, icône, raccourci et état en viennent. */
function CommandButton({ id, handlers, ...look }: CommandLook & {
  id: IconCommandId; handlers: CommandHandlers;
}): JSX.Element {
  const handler = handlers[id];
  const hint = shortcutLabel(id);
  return <IconButton
    icon={iconOf(id)} label={spec(id).label} disabled={!isEnabled(handlers, id)} onClick={handler.run}
    {...(hint === undefined ? {} : { hint })}
    {...(handler.checked === undefined ? {} : { pressed: handler.checked })} {...look} />;
}
