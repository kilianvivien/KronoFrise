/**
 * La couche plateforme — PLAN-v2.md §3.1.
 *
 * Tout ce que l'application demande au monde extérieur (choisir un fichier,
 * l'écrire, remettre un export, nommer la fenêtre) passe par cette interface.
 * Le navigateur en a une implémentation (`web.ts`), les tests une autre
 * (`memory.ts`), et l'application macOS en aura une troisième (`tauri.ts`,
 * phase 2) sans qu'un composant ait à le savoir.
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
}

export interface PlatformCapabilities {
  /** ⌘S réécrit le fichier ouvert sans redemander où l'enregistrer */
  readonly saveInPlace: boolean;
  /** la barre de menus native porte les commandes (phase 2) */
  readonly nativeMenu: boolean;
  /** le système peut ouvrir un `.krono` dans l'application (Finder, Dock) */
  readonly fileAssociations: boolean;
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
}
