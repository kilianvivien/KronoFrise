/**
 * Frise collective — PLAN-v2.md §5.13, DESIGN.md §18.
 * Des fichiers ou des liens de partage, un nom par groupe, une seule commande.
 */
import { useState, type JSX } from 'react';
import { apply } from '../core/commands';
import { mergeDocuments } from '../core/merge';
import { DOC, EDITOR, MERGE } from './strings';
import type { KronoDocument } from '../core/types';
import type { RawFile } from '../platform/types';
import { platform } from '../platform';
import { decodeAny, MAX_FILE_BYTES, serializeFile } from '../store/fileIO';
import { decodeShare } from '../store/shareLink';
import { editorStore } from '../store/editor';
import { newId } from '../core/ids';
import { Check, commit } from './fields';
import { Icon } from './icons';
import { Modal } from './Modal';
import editor from './Editor.module.css';
import styles from './Modal.module.css';

interface Group { key: string; name: string; document: KronoDocument }

export function MergeDialog({ onClose, onMerged }: { onClose: () => void; onMerged: (message: string) => void }): JSX.Element {
  const [groups, setGroups] = useState<Group[]>([]);
  const [links, setLinks] = useState('');
  const [colorByGroup, setColorByGroup] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [dropping, setDropping] = useState(false);

  const add = (found: Group[], failed: string[]): void => {
    setGroups((current) => [...current, ...found]);
    setErrors(failed);
  };
  const message = (cause: unknown): string => cause instanceof Error ? cause.message : EDITOR.fileError;

  const addFiles = (files: readonly RawFile[]): void => {
    const found: Group[] = [], failed: string[] = [];
    for (const { name, text } of files) {
      try { found.push({ key: newId(), name: groupName(name), document: decodeAny(text).document }); }
      // Un fichier illisible n'empêche pas de réunir les autres.
      catch (cause) { failed.push(MERGE.failed(name, message(cause))); }
    }
    add(found, failed);
  };
  const choose = async (): Promise<void> => {
    try { addFiles(await platform().openFiles()); } catch (cause) { setErrors([message(cause)]); }
  };
  const drop = async (files: readonly File[]): Promise<void> => {
    const readable = files.filter((file) => file.size <= MAX_FILE_BYTES);
    addFiles(await Promise.all(readable.map(async (file) => ({ name: file.name, text: await file.text(), file: null }))));
    const large = files.filter((file) => file.size > MAX_FILE_BYTES);
    if (large.length > 0) setErrors((current) => [...current, ...large.map((file) => MERGE.failed(file.name, EDITOR.fileTooLarge))]);
  };
  const addLinks = async (): Promise<void> => {
    const hashes = links.match(/#frise=[^\s<>"]+/g) ?? [];
    if (hashes.length === 0) { setErrors([MERGE.noLink]); return; }
    const found: Group[] = [], failed: string[] = [];
    for (const [index, hash] of hashes.entries()) {
      try {
        const { document } = await decodeShare(hash);
        found.push({ key: newId(), name: document.meta.author ?? (document.meta.title === DOC.untitled ? '' : document.meta.title), document });
      } catch (cause) { failed.push(MERGE.failed(MERGE.link(index + 1), message(cause))); }
    }
    add(found, failed);
    if (failed.length === 0) setLinks('');
  };
  const merge = (): void => {
    const { document, select } = editorStore.getState();
    try {
      const command = mergeDocuments(document, groups.map((group, index) => ({ ...group, name: group.name.trim() || MERGE.group(index + 1) })), { colorByGroup });
      // Les images de toute une classe s'additionnent : on refuse ici plutôt
      // que de laisser une frise que l'on ne pourrait plus enregistrer.
      serializeFile(apply(document, command));
      commit(command);
      select([]);
      onMerged(MERGE.done(groups.length, groups.reduce((sum, group) => sum + group.document.items.length, 0)));
    } catch (cause) { setErrors([message(cause)]); }
  };

  return <Modal title={MERGE.title} onClose={onClose}>
    <p className={styles.intro}>{MERGE.intro}</p>
    <button type="button" className={styles.drop} data-dropping={dropping} onClick={() => { void choose(); }}
      onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setDropping(true); } }}
      onDragLeave={() => setDropping(false)}
      onDrop={(event) => { event.preventDefault(); setDropping(false); void drop([...event.dataTransfer.files]); }}>
      <Icon name="open" /><b>{MERGE.choose}</b><small>{MERGE.drop}</small>
    </button>
    <form className={styles.linkRow} onSubmit={(event) => { event.preventDefault(); void addLinks(); }}>
      <input aria-label={MERGE.links} placeholder={MERGE.links} value={links} onChange={(event) => setLinks(event.target.value)} />
      <button className={editor.button} disabled={links.trim() === ''}>{MERGE.addLinks}</button>
    </form>
    {errors.map((error) => <p key={error} className={styles.error} role="alert">{error}</p>)}
    {groups.length > 0 && <>
      <ul className={styles.groups} aria-label={MERGE.groups}>
        {groups.map((group, index) => <li key={group.key}>
          <input aria-label={MERGE.groupName(index + 1)} placeholder={MERGE.group(index + 1)} value={group.name}
            onChange={(event) => setGroups((current) => current.map((other) => other.key === group.key ? { ...other, name: event.target.value } : other))} />
          <small>{MERGE.items(group.document.items.length)}</small>
          <button type="button" className={editor.icon} aria-label={MERGE.remove(group.name || MERGE.group(index + 1))}
            onClick={() => setGroups((current) => current.filter((other) => other.key !== group.key))}><Icon name="close" /></button>
        </li>)}
      </ul>
      <Check wide label={MERGE.colors} value={colorByGroup} onChange={setColorByGroup} />
    </>}
    <div className={editor.dialogActions}>
      <button className={editor.button} onClick={onClose}>{MERGE.cancel}</button>
      <button className={editor.primary} disabled={groups.length === 0} onClick={merge}>{MERGE.action(groups.length)}</button>
    </div>
  </Modal>;
}

/** « groupe-2_les-arts.krono » → « groupe 2 les arts » */
function groupName(file: string): string {
  return file.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
}
