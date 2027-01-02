/**
 * La couche plateforme — PLAN-v2.md §3.1.
 *
 * Tout ce que l'application demande au monde extérieur (choisir un fichier,
 * l'écrire, remettre un export, nommer la fenêtre) passe par cette interface.
 * Le navigateur en a une implémentation (`web.ts`), les tests une autre
 * (`memory.ts`), et l'application macOS une troisième (`tauri.ts`) sans qu'un
 * composant ait à le savoir.
 *
 * La plateforme ne connaît pas le format `.krono` : elle transporte du texte
 * et des octets. Lire, valider et sérialiser un document reste le travail de
 * `store/fileIO.ts`, testé une fois pour toutes les plateformes.
 */

/**
 * Un fichier ouvert ou enregistré, tel que la plateforme le retrouve pour
 * réécrire au même endroit. `handle` est opaque hors de la plateforme : un
 * `FileSystemFileHandle` dans Chromium, un chemin sur macOS.
 */
export interface DocumentFile {
  readonly name: string;
  readonly handle: unknown;
}

/** Le contenu d'un fichier choisi par l'utilisateur, encore non interprété. */
export interface RawFile {
  readonly name: string;
  readonly text: string;
  /** null quand la plateforme ne peut pas y réécrire (simple téléversement) */
  readonly file: DocumentFile | null;
}

export type SaveResult =
  | { readonly status: 'cancelled' }
  /** `file` est null quand le fichier a été remis par téléchargement */
  | { readonly status: 'saved'; readonly file: DocumentFile | null };

export interface ExportRequest {
  readonly filename: string;
  /** libellé du type dans le sélecteur système, ex. « PDF » */
  readonly description: string;
  readonly mime: string;
  /** avec le point, ex. « .pdf » */
  readonly extension: string;
}

export interface WindowState {
  readonly title: string;
  /** modifié depuis le dernier enregistrement dans un fichier */
  readonly edited: boolean;
  /** le fichier lié, que la fenêtre représente ; null pour une frise jamais enregistrée */
  readonly file: DocumentFile | null;
}

export interface PlatformCapabilities {
  /** ⌘S réécrit le fichier ouvert sans redemander où l'enregistrer */
  readonly saveInPlace: boolean;
  /**
   * Qui entend les raccourcis avec ⌘ : la page, ou la barre de menus. Sous
   * macOS c'est le menu ; que les deux répondent ferait tout deux fois.
   */
  readonly menuShortcuts: boolean;
  /** la barre de menus native porte les commandes */
  readonly nativeMenu: boolean;
  /** le système peut ouvrir un `.krono` dans l'application (Finder, Dock) */
  readonly fileAssociations: boolean;
  /** le dialogue d'impression du système reçoit notre PDF */
  readonly print: boolean;
  /** un export écrit peut être montré dans le Finder */
  readonly reveal: boolean;
}

/** L'état d'une commande dans la barre de menus. */
export interface MenuItemState {
  readonly enabled: boolean;
  /** absent = pas une bascule */
  readonly checked?: boolean;
}

/** Une question du système à trois issues ; `cancel` ne change rien. */
export interface Question {
  readonly title: string;
  readonly text: string;
  readonly yes: string;
  readonly no: string;
  readonly cancel: string;
}
export type Answer = 'yes' | 'no' | 'cancel';

/** L'adresse locale et la clé à donner à un agent. */
export interface AgentAccess { readonly url: string; readonly token: string }
/** La porte des agents externes (MCP) : seule une application peut écouter une adresse. */
export interface AgentDoor {
  /** Ouvre ; la clé reste la même d'une fois à l'autre. */
  open(): Promise<AgentAccess>;
  close(): Promise<void>;
  /** Change de clé : les agents configurés avec l'ancienne n'entrent plus. */
  renew(): Promise<AgentAccess>;
  /** Qui répond aux messages ; null = aucune réponse attendue. */
  serve(handler: (message: string) => string | null): () => void;
}

/** Les mises à jour de l'application installée, signées, prises dans les publications GitHub. */
export interface UpdateDoor {
  /** La version plus récente, ou null si l'application est à jour. */
  check(): Promise<string | null>;
  /** Télécharge et vérifie la version trouvée, sans rien installer. */
  download(): Promise<void>;
  /** Installe la version téléchargée et relance l'application. */
  install(): Promise<void>;
}

export interface Platform {
  readonly kind: 'web' | 'desktop';
  readonly capabilities: PlatformCapabilities;
  /** Fait choisir un fichier ; null si l'utilisateur renonce. */
  openFile(): Promise<RawFile | null>;
  /** Fait choisir plusieurs fichiers, à lire seulement ; vide si l'utilisateur renonce. */
  openFiles(): Promise<RawFile[]>;
  /**
   * Écrit un document. Avec `target`, réécrit ce fichier sans rien demander
   * quand la plateforme le permet ; sans, demande où enregistrer.
   */
  saveFile(text: string, suggestedName: string, target: DocumentFile | null): Promise<SaveResult>;
  /** Remet un export à l'utilisateur ; false s'il a renoncé. */
  exportFile(blob: Blob, request: ExportRequest): Promise<boolean>;
  /** Place du texte dans le presse-papiers ; false si le système le refuse. */
  copyText(text: string): Promise<boolean>;
  /** Adresse publique de l'application, sans fragment : la base des liens de partage. */
  appUrl(): string;
  setWindowState(state: WindowState): void;
  /**
   * Fichiers ouverts depuis l'extérieur de l'application (double-clic dans le
   * Finder, dépôt sur le Dock). Renvoie la fonction de désabonnement.
   */
  onOpenFiles(listener: (files: RawFile[]) => void): () => void;
  /** Le dernier document ouvert ou enregistré, pour y relier la frise restaurée au lancement. */
  lastFile(): Promise<RawFile | null>;
  /**
   * Interroge avant de quitter un fichier modifié. null quand la plateforme
   * n'a pas à le demander : l'autosauvegarde garde alors le travail.
   */
  ask(question: Question): Promise<Answer | null>;
  /** Consulté avant de fermer la fenêtre ou de quitter ; false retient l'application. */
  onClose(canClose: () => Promise<boolean>): () => void;
  /** Ouvre le dialogue d'impression sur ce PDF. */
  printPdf(pdf: Uint8Array): Promise<void>;
  /** Montre le dernier export dans le Finder. */
  revealExport(): Promise<void>;
  /** Reflète l'état des commandes dans la barre de menus. */
  updateMenu(items: Readonly<Record<string, MenuItemState>>): void;
  /** Une commande choisie dans la barre de menus. */
  onMenuCommand(listener: (id: string) => void): () => void;
  /** Accorde dialogues et menus du système au choix d'apparence ; null = suivre le système. */
  setColorScheme(scheme: 'light' | 'dark' | null): void;
  /** null là où un agent ne peut pas entrer : une page web n'écoute aucune adresse */
  readonly agents: AgentDoor | null;
  /** null sur le web, qui a son service worker, et tant qu'aucune clé de signature n'est configurée */
  readonly updates: UpdateDoor | null;
}
