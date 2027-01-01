import { useState, type JSX } from 'react';
import { useStore } from 'zustand';
import agentSkillUrl from '../agent/kronofrise/SKILL.md?url';
import { platform, type AgentAccess } from '../platform';
import { agentsStore, closeAgents, openAgents, renewAgents } from '../store/agents';
import { AGENT_SKILL, AGENTS, EDITOR } from './strings';
import { Modal } from './Modal';
import editorStyles from './Editor.module.css';
import styles from './AgentSkillDialog.module.css';

/** Avec un fichier d'instructions partout ; en direct, dans l'application de bureau seulement. */
export function AgentSkillDialog({ onClose }: { onClose: () => void }): JSX.Element {
  const canConnect = platform().agents !== null, [live, setLive] = useState(canConnect);
  return <Modal title={AGENT_SKILL.title} onClose={onClose}>
    {canConnect && <div className={`segments ${styles.tabs}`} role="group" aria-label={AGENTS.tabs}>
      <button type="button" aria-pressed={live} onClick={() => setLive(true)}>{AGENTS.live}</button>
      <button type="button" aria-pressed={!live} onClick={() => setLive(false)}>{AGENTS.file}</button>
    </div>}
    {live ? <Live /> : <>
      <p className={styles.intro}>{AGENT_SKILL.intro}</p>
      <ol className={styles.steps}>
        {AGENT_SKILL.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <div className={styles.example}>
        <h3>{AGENT_SKILL.exampleTitle}</h3>
        <blockquote>{AGENT_SKILL.example}</blockquote>
      </div>
      <p className={styles.note}>{AGENT_SKILL.note}</p>
    </>}
    <div className={`${editorStyles.dialogActions} ${styles.actions}`}>
      <button className={editorStyles.button} onClick={onClose}>{EDITOR.close}</button>
      {!live && <a className={`${editorStyles.primary} ${styles.download}`} href={agentSkillUrl} download="SKILL.md">{AGENT_SKILL.download}</a>}
    </div>
  </Modal>;
}

type Client = keyof typeof AGENTS.clients;
const CLIENTS = Object.keys(AGENTS.clients) as Client[];

/** Ce que chaque agent attend pour trouver l'application. */
function setup(client: Client, { url, token }: AgentAccess): string {
  const key = `Bearer ${token}`;
  switch (client) {
    case 'claude': return `claude mcp add --transport http kronofrise ${url} --header "Authorization: ${key}"`;
    case 'codex': return `[mcp_servers.kronofrise]\nurl = "${url}"\nhttp_headers = { Authorization = "${key}" }`;
    case 'vibe': return `[[mcp_servers]]\nname = "kronofrise"\ntransport = "http"\nurl = "${url}"\nheaders = { Authorization = "${key}" }`;
    case 'antigravity': return JSON.stringify({ mcpServers: { kronofrise: { serverUrl: url, headers: { Authorization: key } } } }, null, 2);
    case 'other': return `${url}\nAuthorization: ${key}`;
  }
}

function Live(): JSX.Element {
  const { status, access } = useStore(agentsStore);
  const [client, setClient] = useState<Client>('claude'), [copied, setCopied] = useState('');
  const open = status === 'on', text = access === null ? '' : setup(client, access);
  return <>
    <p className={styles.intro}><span className={styles.badge}>{AGENTS.badge}</span> {AGENTS.intro}</p>
    <label className={styles.door} data-open={open}>
      <input type="checkbox" role="switch" checked={access !== null} disabled={status === 'busy'} onChange={(event) => { void (event.target.checked ? openAgents() : closeAgents()); }} />
      <span><b>{AGENTS.switch}</b><small role="status">{AGENTS[status]}</small></span>
    </label>
    {open && access && <div className="appear">
      <h3 className={styles.heading}>{AGENTS.setup}</h3>
      <div className={`segments ${styles.tabs}`} role="group" aria-label={AGENTS.setup}>
        {CLIENTS.map((id) => <button key={id} type="button" aria-pressed={client === id} onClick={() => setClient(id)}>{AGENTS.clients[id].name}</button>)}
      </div>
      <p className={styles.hint}>{AGENTS.clients[client].hint}</p>
      <div className={styles.code}>
        <pre tabIndex={0}>{text}</pre>
        <button type="button" className={editorStyles.button} onClick={() => { void platform().copyText(text).then((done) => { if (done) setCopied(text); }); }}>{copied === text ? AGENTS.copied : AGENTS.copy}</button>
      </div>
      <p className={styles.hint}>{AGENTS.ask}</p>
      <p className={styles.note}>{AGENTS.secret} <button type="button" className={styles.link} title={AGENTS.renewHint} onClick={() => { void renewAgents(); }}>{AGENTS.renew}</button></p>
    </div>}
  </>;
}
