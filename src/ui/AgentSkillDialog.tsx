import type { JSX } from 'react';
import agentSkillUrl from '../agent/kronofrise/SKILL.md?url';
import { AGENT_SKILL, EDITOR } from './strings';
import { Modal } from './Modal';
import editorStyles from './Editor.module.css';
import styles from './AgentSkillDialog.module.css';

export function AgentSkillDialog({ onClose }: { onClose: () => void }): JSX.Element {
  return <Modal title={AGENT_SKILL.title} onClose={onClose}>
    <p className={styles.intro}>{AGENT_SKILL.intro}</p>
    <ol className={styles.steps}>
      {AGENT_SKILL.steps.map((step) => <li key={step}>{step}</li>)}
    </ol>
    <div className={styles.example}>
      <h3>{AGENT_SKILL.exampleTitle}</h3>
      <blockquote>{AGENT_SKILL.example}</blockquote>
    </div>
    <p className={styles.note}>{AGENT_SKILL.note}</p>
    <div className={`${editorStyles.dialogActions} ${styles.actions}`}>
      <button className={editorStyles.button} onClick={onClose}>{EDITOR.close}</button>
      <a className={`${editorStyles.primary} ${styles.download}`} href={agentSkillUrl} download="SKILL.md">{AGENT_SKILL.download}</a>
    </div>
  </Modal>;
}
