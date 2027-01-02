# KronoFrise v2: macOS app and new features

**What this plan covers:** KronoFrise becomes a native macOS app (Tauri v2), the
web version stays a first-class product, and it gains the features that move it
from "the best frise editor" to "the tool a history department organises its
year around."

> Read together with [PLAN.md](PLAN.md) (v1 roadmap, settled decisions §0,
> working rules §8), [DESIGN.md](DESIGN.md) and [docs/format.md](docs/format.md).
> Nothing here overrides those documents. Where v2 needs to change one, this plan
> says so and names the section. The working rules of PLAN.md §8 apply
> unchanged, including the closed dependency list. §1 below lists the
> additions that need Kilian's approval.

---

## 0. Where we start (2026-12-20)

- **v1 is shipped on the web.** M0–M4 web are done: 497 tests in 43 files,
  six themes, PWA and offline support, PDF/SVG/PNG/HTML export, templates
  gallery, onboarding, agent skill. Hosted on Vercel (Analytics in `main.tsx`).
- **Tauri was deferred** on 2026-08-31 ("le web d'abord"). `src-tauri/` is
  already ignored by ESLint and `src-tauri/target` by git. Nothing else exists yet.
- **Toolchain on this machine:** Node 24, pnpm 9.15, Rust 1.100. Enough for Tauri v2.
- **Dependencies updated today** (see §9 for the details and what was held back).

### Browser touchpoints the desktop build must replace

The architecture already isolates these. They are the whole porting surface:

| Concern | Today (web) | File |
|---|---|---|
| Open document | `showOpenFilePicker` → `<input type=file>` fallback | `src/store/fileIO.ts` |
| Save document | `showSaveFilePicker` → download link fallback | `src/store/fileIO.ts` |
| Export (PDF/SVG/PNG/HTML) | `showSaveFilePicker` → download link | `src/export/download.ts` |
| Library & autosave | IndexedDB via `idb-keyval` (`LibraryBackend` interface) | `src/store/library.ts`, `persistence.ts` |
| Offline | Service worker + install prompt | `src/pwa/*`, `vite.config.ts` |
| Analytics | `@vercel/analytics` | `src/main.tsx` |
| Menus/shortcuts | Toolbar + in-app key handling | `src/ui/Editor.tsx` |

`core/`, `layout/`, `renderer/` and most of `export/` are already
platform-agnostic, as PLAN.md §4.2 intended. **That is why this port is cheap.**

---

## 1. Decisions needed from Kilian (before Phase 1)

| # | Question | Recommendation |
|---|---|---|
| D1 | Approve adding to the closed list: `@tauri-apps/api`, `@tauri-apps/cli` (dev), and the plugin guest packages `plugin-dialog`, `plugin-fs`, `plugin-window-state`, `plugin-updater`, `plugin-process`, `plugin-clipboard-manager`, `plugin-opener`. Also the matching Rust crates and `tauri-plugin-single-instance`. | **Yes.** Each one replaces a browser API listed in §0. None is a UI kit. |
| D2 | Distribution channel | **Developer ID + notarized DMG + built-in updater** first. The Mac App Store comes later: it needs a sandbox and security-scoped bookmarks, which affects §3.4. |
| D3 | Apple Developer account for signing and notarization | Needed by Phase 4. Until then, ad-hoc signed builds for testing only. |
| D4 | Bundle identifier and UTI | `fr.kronofrise.app`, with document type `fr.kronofrise.krono` conforming to `public.json`. **Hard to change after release.** |
| D5 | Minimum macOS | **macOS 13 Ventura.** This is a WKWebView baseline we can test on. Older school Macs are a real concern, so confirm. |
| D6 | One window per document vs one window plus library | **Phase 2: single window** (today's UX). **Phase 5: multi-window** (macOS document model). |
| D7 | Format change for an embedded preview (Quick Look, §3.7) | `krono/2` adds an optional `preview` field (PNG data URL, ≤ 64 KB). Also needs a migration and an update to format.md §1. |
| D8 | AI features (§5.2): bring-your-own-key only, or a hosted proxy? | **BYO key**, stored in Keychain on desktop and only in memory on web. A proxy means a backend, costs and GDPR obligations for schools. |
| D9 | Share links (§5.5) need a server | **Settled 2027-01-02: no server.** Links stay self-contained and cannot be revoked; the share dialog says so. |

---

## 2. Guiding principles for v2

1. **One codebase, two shells.** The same Vite app is the web build and the
   Tauri frontend. No forks, no `if (desktop)` scattered in components. Platform
   differences live behind one interface (§3.1).
2. **The web never regresses.** Every PR runs the web build, the full test
   suite, and a check that the web bundle contains no `@tauri-apps` code (§8).
3. **Desktop must feel native, not wrapped.** Native menu bar, ⌘S saves in
   place, the title bar shows the file name and the edited dot, `.krono` files
   open on double-click, Quick Look works, and the window remembers its size. If
   a Mac user can tell it is a web page, the task is not done.
4. **Every new feature lands on the web first, or at the same time,** unless it
   is inherently native (menus, Quick Look, Finder integration).
5. **Local-first stays sacred.** No account, ever, for the core loop. Network
   features are opt-in and degrade cleanly offline.
6. **The pure core stays pure.** New features add commands to `core/` and
   scene elements to `layout/`. AI, Wikidata and sharing live in new outer
   layers that `core/` never imports.

---

## 3. Architecture

### 3.1 The platform adapter (`src/platform/`)

A new layer between `store/`/`ui/` and the outside world:

```
src/platform/
├── types.ts        # the Platform interface + capability flags
├── index.ts        # picks the implementation once, at startup
├── web.ts          # today's code, moved here from fileIO.ts / download.ts
├── tauri.ts        # Tauri implementation (lazy-loaded, never in the web bundle)
└── memory.ts       # in-memory fake for tests
```

> **Sketch, superseded by `src/platform/types.ts`** (see Phase 1, "As built").

```ts
interface Platform {
  kind: 'web' | 'desktop';
  capabilities: {
    nativeMenu: boolean;        // hide toolbar duplicates, show menu hints
    saveInPlace: boolean;       // ⌘S writes to the same file without a dialog
    fileAssociations: boolean;
    autoUpdate: boolean;
    clipboardImage: boolean;
    multiWindow: boolean;
  };
  openDocument(): Promise<OpenedFile | null>;          // { document, handle, source, skipped }
  saveDocument(doc, handle?): Promise<FileHandle | null>; // handle = path (desktop) or FSA handle (web)
  saveAs(doc): Promise<FileHandle | null>;
  exportBlob(blob, name, kind): Promise<boolean>;
  revealInFinder?(handle): Promise<void>;
  copyImage(png: Blob): Promise<boolean>;
  library: LibraryBackend;                             // existing interface, unchanged
  onOpenFiles(cb: (files: OpenedFile[]) => void): Unsubscribe; // Finder, Dock, argv
  setWindowState(s: { title: string; edited: boolean; representedPath?: string }): void;
  confirmClose(cb: () => Promise<'save' | 'discard' | 'cancel'>): Unsubscribe;
}
```

- **Detection:** `import.meta.env.TAURI_ENV_PLATFORM` is set by the Tauri CLI at
  build time. `index.ts` does `if (TAURI) await import('./tauri')`, so Vite
  tree-shakes the desktop code out of the web build.
- **ESLint:** add a boundary rule so only `src/platform/tauri.ts` (and files
  under `src/platform/desktop/`) may import `@tauri-apps/*`. This is the same
  style of rule as the one guarding `core/`.
- `store/fileIO.ts` keeps `decodeFile` / `serializeFile` / `readAnyFile`. These
  are pure and already tested. The picker code moves to `platform/web.ts`.
  `export/download.ts` becomes a call to `platform.exportBlob`.

### 3.2 Document identity: from "snapshot" to "file"

Today a document is an IndexedDB snapshot, and saving means downloading a copy.
On desktop the user expects the file **to be** the document. Introduce in
`store/`:

```ts
interface OpenDocumentState {
  handle: FileHandle | null;   // null = untitled / library-only
  savedRevision: number;       // history revision at last save
  // dirty = history.revision !== savedRevision
}
```

- **Web:** unchanged behaviour by default. With the File System Access API
  (Chromium), keep the handle and let ⌘S save in place too. This is a free web
  upgrade that comes out of the refactor.
- **Desktop:** ⌘S writes atomically (temp file + rename, done in Rust, §3.4).
  The title bar shows `Révolution française.krono — Modifié`. Closing a dirty
  window asks « Enregistrer les modifications apportées à … ? ». The strings
  go in `ui/strings.ts`.
- **Autosave and crash recovery stay** (format.md §7). On desktop the
  snapshot store moves from WebView IndexedDB to
  `~/Library/Application Support/fr.kronofrise.app/` through the same
  `LibraryBackend` interface. On next launch, a recovered unsaved document
  offers « Restaurer ».
- **External change detection (desktop):** watch the open file's mtime. If
  another program (iCloud Drive, a colleague on a shared drive) changes it,
  show « Le fichier a été modifié ailleurs — Recharger / Garder ma version ».

### 3.3 `src-tauri/` layout

```
src-tauri/
├── Cargo.toml
├── tauri.conf.json         # identifier, windows, bundle, fileAssociations, updater
├── capabilities/
│   └── main.json           # least-privilege permission set (see §3.5)
├── icons/                  # generated from assets/branding with `tauri icon`
├── Info.plist              # UTExportedTypeDeclarations for .krono (if not generated)
├── entitlements.plist
└── src/
    ├── main.rs
    ├── lib.rs              # builder, plugins, RunEvent::Opened, menu wiring
    ├── menu.rs             # native menu definition (French), id → frontend command
    ├── files.rs            # atomic save, read with size cap, watch, recent docs
    └── window.rs           # represented file, edited state, close guard
```

- **Rust is kept thin on purpose.** It handles file I/O, menus, window chrome
  and OS events. All document logic stays in TypeScript. There is one source
  of truth, and it is tested by Vitest.
- **Opened files:** handle `RunEvent::Opened { urls }`. Store the URLs in
  managed state for a cold start, then emit `opened` for a warm start. The
  frontend calls `invoke('opened_urls')` at startup, then `listen('opened')`.
  This is the documented Tauri v2 pattern.
- **Vite config:** `clearScreen: false`, `server.strictPort`, and
  `envPrefix: ['VITE_', 'TAURI_ENV_*']`. Skip the `kronofrise-pwa` plugin and
  `<Analytics/>` when `TAURI_ENV_PLATFORM` is set. A desktop app needs neither
  a service worker nor web analytics.
- **package.json scripts:** `tauri`, `desktop:dev` (`tauri dev`), and
  `desktop:build` (`tauri build --target universal-apple-darwin`).

### 3.4 Files and security

- The webview never gets broad `fs` access. Reads and writes go through **our
  own Rust commands** (`read_krono(path)`, `write_krono(path, text)`,
  `write_export(path, bytes)`). Each command checks that the path was granted
  by a dialog or an OS open event in this session. The grants are kept in a
  Rust `HashSet`. This is narrower than `plugin-fs` scopes and easy to audit.
- **Keep the 20 MB cap** (`MAX_FILE_BYTES`) and check it in Rust before
  reading.
- **Recent documents:** store paths plus a macOS bookmark, so they survive a
  rename or move. This also prepares the sandbox (D2).
- **CSP:** strict `default-src 'self'`. `img-src 'self' data: blob:` covers
  embedded images. Use `connect-src` only for the opt-in network features of
  §5 (Wikidata, the AI provider), listed explicitly.

### 3.5 Capabilities (least privilege)

`capabilities/main.json` grants only: core events and window commands,
`dialog:allow-open` and `dialog:allow-save`, `clipboard-manager:allow-write-image`
and `allow-write-text`, `window-state` default, `updater` default,
`process:allow-restart`, `opener:allow-reveal-item-in-dir`, and our own
commands. No shell. No `fs:*`.

---

## 4. Desktop roadmap

### Phase 0: Maintenance groundwork. ✅ Done 2026-12-20 (see docs/verification-v2-phase0-1.md)

1. ✅ **Dependency update** (done today, §9).
2. ✅ **React Compiler readiness.** All 16 react-hooks 7 findings are fixed
   and the rules are back to `error`. Optional follow-up, not done:
   enable `babel-plugin-react-compiler`. It needs D1-style approval, and the
   gain must be measured with `pnpm bench` and an interaction profile, not
   assumed.
3. ✅ **Playwright smoke tests** (`e2e/`, `pnpm e2e`). PLAN.md §4.1 lists
   it, but it was never installed. Before the platform refactor, cover: create an event, drag it,
   undo, save/open through the fallback path, export a PDF, and Présentation
   mode. **This is the safety net for Phase 1.**
4. ✅ **Split the 1.1 MB `pdf` chunk.** fontkit and each theme's font are
   separate chunks, loaded on demand. This helps the web and the app's cold
   start alike.

**Exit:** lint has 0 warnings, Playwright is green in CI, and the main bundle
is no larger than today.

### Phase 1: Platform adapter, web only. ✅ Done 2026-12-20

Pure refactor, no Tauri yet.

1. Create `src/platform/` (§3.1). Move the picker and download code into
   `web.ts` and write `memory.ts` for tests.
2. Add document identity and the dirty state (§3.2), with save-in-place on
   Chromium.
3. Add the ESLint rule that keeps `@tauri-apps/*` inside `platform/`.
4. Build a **command registry** (`ui/commands.ts`): each user action has an id,
   a label from `strings.ts`, a shortcut, `isEnabled(state)` and `run()`. The
   toolbar and keyboard handler of `Editor.tsx` both read from it. The native
   menu (Phase 2) and the command palette (§5.8) will read from it too. One
   list, three surfaces.

**Exit:** the web app behaves identically (Playwright passes unchanged), ⌘S
saves in place in Chrome, and `Editor.tsx` no longer hard-codes shortcuts.

**As built:**
- The interface in `src/platform/types.ts` is narrower than the §3.1
  sketch. The platform moves **text**, not documents
  (`openFile → RawFile`, `saveFile(text, name, target)`, `exportFile`), so
  validation stays in `store/fileIO.ts` for every platform.
- The document↔file link lives in `store/documentFile.ts`.
- **Storage is not behind the platform yet.** IndexedDB stays in
  `store/library.ts` and `store/persistence.ts`, behind their existing
  `LibraryBackend` / `Storage` interfaces. WKWebView has IndexedDB, so
  Phase 2 can start without moving it. §5.7 (library folder on disk)
  is where it moves.
- `copyImage`, `revealInFinder` and `confirmClose` are left for Phase 2,
  which is where they have a first caller.

### Phase 2: Tauri shell, runnable app (≈ 1.5 weeks)

> **Status.** Written 2027-01-01 on Linux; the macOS checks of docs/macos-checklist.md remain.

1. `pnpm tauri init` and the §3.3 layout. Generate icons from `assets/branding`.
   Make the Vite config conditional (§3.3).
2. Write `platform/tauri.ts`: dialogs, the Rust file commands of §3.4, the
   library in Application Support, and clipboard image export.
3. **Native menu bar in French**, built from the command registry. The
   frontend sends enabled/checked state to Rust after each store change,
   debounced.
   - *KronoFrise:* À propos, Réglages… (⌘,), Rechercher des mises à jour…,
     Masquer, Quitter
   - *Fichier:* Nouvelle frise (⌘N), Nouvelle frise depuis un modèle… (⇧⌘N),
     Ouvrir… (⌘O), Ouvrir récent ▸, Fermer (⌘W), Enregistrer (⌘S),
     Enregistrer sous… (⇧⌘S), Revenir à la version enregistrée, Importer ▸
     (MiCetF, CSV), Exporter ▸ (PDF ⌘E, SVG, PNG, HTML, Fiche élève),
     Imprimer… (⌘P)
   - *Édition:* Annuler/Rétablir, Couper/Copier/Coller, Dupliquer (⌘D),
     Supprimer, Tout sélectionner, Rechercher… (⌘F)
   - *Insertion:* Événement (E), Période (P), Bande, Coupure d'axe, Grandes
     périodes
   - *Affichage:* the three modes, Barre latérale (⌘1), Inspecteur (⌥⌘I),
     Zoom ▸, Plein écran (⌃⌘F)
   - *Fenêtre / Aide:* standard items, plus Tutoriel and Raccourcis clavier
4. **Window:** remember its size and position (`window-state`), use a
   transparent title bar so the toolbar sits in the title area (DESIGN.md
   gets a §12 "Desktop chrome" addendum with exact metrics), set a minimum
   window size, and keep the native traffic lights.
5. **Title and edited state:** window title, the edited dot, and the
   represented file. The represented file gives the proxy icon and ⌘-click
   path menu; it needs a small `objc2-app-kit` call in `window.rs`.
6. **Close and quit guards** for dirty documents.
7. **Printing:** ⌘P generates the PDF through the existing export pipeline,
   then opens the native print dialog on it. Do not print the webview: what
   you print must be the export (PLAN.md §8.6).

**Exit:** `pnpm desktop:dev` opens the app. A teacher can create, save with ⌘S,
quit, reopen from Ouvrir récent, export a PDF and print, without ever seeing
browser UI. Every menu item works or is disabled.

### Phase 3: Finder integration (≈ 1 week)

> **Status.** Written 2027-01-01 (documents, recents, single instance); to be checked on a Mac. Quick Look is not done.

1. **File association:** `bundle.fileAssociations` for `.krono` with role
   Editor. Export the UTI `fr.kronofrise.krono` (D4) with the document icon.
   Double-click or "Open With" must work in both cold and warm starts (§3.3).
2. **Single instance** (`tauri-plugin-single-instance`): opening a second file
   focuses the running app.
3. **Dropping files on the Dock icon and the window.** `.krono`, MiCetF
   `.json` and `.csv` all go through `importText`. Images dropped on an event
   attach to it, as on the web.
4. **Reveal in Finder** after export, as an action in the toast.
5. **Ouvrir récent** backed by bookmarks (§3.4), plus the Dock menu.

**Exit:** a `.krono` emailed to a colleague opens in KronoFrise on
double-click, with the right icon in Finder.

### Phase 4: Distribution (≈ 1 week, needs D3)

> **Status.** Unsigned builds only, in CI. Signing and notarization are not done. The updater is built but off until its key is configured: docs/updates.md.

1. **Universal binary** (`aarch64` + `x86_64`). School Macs are often Intel.
2. **Signing (Developer ID), hardened runtime, notarization, stapling.**
   Secrets live in CI only.
3. **DMG** with a background image and an Applications link, following
   DESIGN.md.
4. **Updater:** `tauri-plugin-updater` with signed update artifacts on GitHub
   Releases. The update check is opt-out in Réglages. Show a quiet banner,
   « Une mise à jour est disponible », never a modal in the middle of a
   lesson. **Never auto-restart during Présentation mode.**
5. **CI** (GitHub Actions): on each PR, web build + tests + lint + Playwright
   (Linux), plus a macOS desktop build without signing. On a tag: signed,
   notarized universal DMG and a `latest.json` for the updater, published as a
   draft release.
6. The web download page links to the DMG. The PWA install prompt suggests the
   Mac app to Safari users on macOS.

**Exit:** a fresh Mac with Gatekeeper on installs the DMG without a warning
and receives a test update.

### Phase 5: Desktop depth (≈ 2–3 weeks, can be spread out)

> **Status.** Multi-window and vibrancy are not done.

1. **Multi-window** (D6): one window per document, plus the library as its own
   window. Each window has its own store instance. This means
   `editorStore` must become a factory; audit the module-level singletons first.
2. **Quick Look:** a preview and thumbnail extension (Swift app extension
   target). It shows the embedded `preview` (D7) and falls back to the title
   and item count. Finder shows real frise thumbnails.
3. **Spotlight:** a metadata importer that indexes the title, the labels and
   the descriptions. A teacher types « Vercingétorix » in Spotlight and finds
   the frise.
4. **Réglages window:** default theme, default paper size, autosave interval,
   updates, the AI key (§5.2), and analytics on/off for the web only.
5. **Share sheet** (`NSSharingServicePicker`) for exports: AirDrop to the
   classroom iPad, Mail, Messages.
6. **Presenter mode on two screens:** the projector shows the frise, and the
   laptop shows the next step, notes and a timer. This is the most requested
   classroom feature among desktop presentation tools, and it is native-only
   because it needs a second window.

---

## 5. New features (web and desktop)

Ordered by **value to a teacher ÷ cost**. Each feature lists where it lives and
its exit criterion. All of them follow PLAN.md §8: new mutations are
undoable commands, new visuals go through the SceneGraph so they export.

### 5.1 Wikidata lookup (« Insérer depuis Wikidata »), ≈ 1.5 weeks ★★★

**✅ Built 2026-12-27** (see docs/verification-v2-features.md). Search, dates with their precision, birth–death or reign, portrait with licence
and attribution. **Still open:** the exit criterion has only been met against
simulated responses; a live check is needed.

Type « Louis XIV » and get candidates with a description, dates and a
portrait. One click inserts a period (birth–death or reign, the user picks)
with its dates, a `circa` flag when Wikidata's precision is low, the
portrait, and the **licence and attribution** in the description.

- New outer module `src/services/wikidata.ts`. The Wikidata API supports CORS,
  so no backend is needed. Map Wikidata time precision to `core/dates.ts`
  precision, and map proleptic Julian/Gregorian dates explicitly (format.md
  needs a short note about this).
- Commons images are downscaled and embedded, to respect the local-first rule.
  Exports carry the attribution.
- **Exit:** build the Révolution fixture's main actors in under 2 minutes, with
  correct BC dates for an Antiquity check (« Jules César »).

### 5.2 AI assistant (opt-in, BYO key), ≈ 2 weeks ★★★

The SKILL.md work proved the format is LLM-friendly. Bring it in-app:

- **« Générer une frise »:** subject + level (CM1…Terminale) + paste a lesson
  text, then a draft document.
- **« Compléter »:** suggest missing events for the current frise.
- **« Vérifier les dates »:** flag suspicious dates. Flags only, never silent
  edits.
- **« Fiche élève »:** propose questions for the worksheet.

Rules:
1. Output goes through `parseDocument` (zod) and is applied as **one undoable
   command**, shown first as a diff preview (« 12 événements ajoutés,
   2 modifiés »).
2. Every generated item is marked « à vérifier » until the teacher edits or
   confirms it. This means a new optional item flag, so format.md changes. A
   history teacher's credibility is on the line.
3. Desktop stores the key in the macOS Keychain. Web keeps it in memory for
   the session only, unless the user explicitly saves it.
4. The provider and model are chosen at implementation time. Check the current
   API and model names against provider docs then, not from this plan.
5. Never send student data. The document contains none by design; keep it so.

### 5.3 Parallel frises (« Frises comparées »), ≈ 2 weeks ★★★

PLAN.md M5. Several **strips** share one axis: France / Europe / Monde, or
Politique / Arts on separate rulers. This is a core and layout change: a
document gains `strips[]`, each with its own lanes, and the axis is shared.
Design this as `krono/2` together with D7 so there is a single migration.
Export paginates strips together.
**Exit:** the cycle-4 template « XIXᵉ siècle : France et monde » rebuilt as
two strips, and the PDF prints correctly in A3 landscape.

### 5.4 Classroom quiz mode, ≈ 1.5 weeks ★★☆

**✅ Built 2026-12-27** (see docs/verification-v2-features.md). Mouse, touch and keyboard. Score counts first tries. The self-correcting HTML
page is a checkbox of the HTML export.

A fourth mode next to Édition / Présentation / Fiche élève. The frise shows
masked items (reusing `core/pedagogy.ts`). Students come to the board, drag
labels from a tray onto the frise, and see the result straight away (a correct
drop snaps, a wrong one bounces back). Score optional. Also export it as a
**self-correcting HTML file** for homework, built on the existing HTML
export and viewer script.

### 5.5 Share links (read-only viewer), ≈ 1 week + backend decision ★★☆

**✅ Built 2026-12-27** (see docs/verification-v2-features.md). The serverless variant only: the frise lives in the URL fragment, with a QR
code to project. Images are left out, and the dialog says so. The Blob variant
was dropped on 2027-01-02 (D9).

Blocked on D9. Minimal design: upload the `.krono` to Vercel Blob (the site is
already on Vercel), get an unguessable URL, and open it in a viewer-only build
of the app that reuses the renderer. Expiry options. No account. GDPR notice.
Alternative without a backend: the document is encoded in the URL fragment,
compressed. This only works for small frises, but it needs no server; ship it
first.

### 5.6 Live HTML export, ≈ 1 week ★★☆

PLAN.md M5: bundle `layout/` into the exported HTML so a student can zoom and
pan with a real re-layout instead of a frozen one.

### 5.7 Library 2.0: folders, tags, search, ≈ 1.5 weeks ★★☆

Teachers accumulate dozens of frises per level. Add:
- Folders (« 6ᵉ », « 4ᵉ — Révolution ») and tags.
- Full-text search across titles and labels.
- User templates: « Enregistrer comme modèle ».

On desktop, an optional **library folder** on disk (iCloud Drive friendly)
replaces IndexedDB as the source. The `LibraryBackend` interface already
allows it.

### 5.8 Command palette and find, ≈ 4 days ★★☆

**✅ Built 2026-12-27** (see docs/verification-v2-features.md). ⌘K also lists items; ⌘F lists only items.

⌘K opens the palette over the command registry (Phase 1). ⌘F finds items by
label or description and zooms the camera to the match. This costs little
once the registry exists.

### 5.9 Version history, ≈ 1 week ★☆☆

Named snapshots (« Avant le cours du 12 mars ») plus automatic daily ones,
with a side-by-side preview and restore. On desktop they are stored next to
the library. Undo history is already persisted, so this builds on it.

### 5.10 Sources and bibliography, ≈ 4 days ★☆☆

Items get optional structured `sources[]` (title, URL, author). Wikidata and
the AI assistant fill them automatically. A « Sources » page can be added to
the PDF export. This models good historical practice for students.

### 5.11 PPTX / Keynote export, ≈ 1.5 weeks ★☆☆

One slide per Présentation step, with each slide holding vector frise content
rendered from the SceneGraph. This needs a PPTX writer dependency, which
requires approval under PLAN.md §8.4. Keynote opens PPTX, so there is no
separate Keynote path.

### 5.12 « Relecture de la frise », ≈ 3 days ★★★ (added 2026-12-27)

**Built 2026-12-27.** Not included: periods against related events (the format
has no such relation) and missing sources (§5.10).

A checklist a teacher runs before printing, deterministic and offline: items
outside the axis, duplicates, labels left at their default, periods that end
before a related event, missing sources once §5.10 exists. Each line selects
its item. It never edits on its own. This covers part of « Vérifier les dates »
without any AI, so it can ship before D8.
**Exit:** the Révolution fixture reports « Les Trois Glorieuses » as outside its
axis, which is how the gap was noticed.

### 5.13 « Frise collective », ≈ 1 week ★★☆ (added 2026-12-27)

**Built 2026-12-27**, files and share links. Limits in docs/spec-gaps.md §16.

Each group of students builds one theme and hands in a `.krono` file or a share
link. The teacher drops them all at once: one lane per group, one common axis,
one undoable command. It is the classroom use of collaboration, without the
server or accounts that real-time editing needs.

### 5.14 Accessible outputs, ≈ 1 week ★★☆ (added 2026-12-27)

**Text and CSV exports built 2026-12-27.** The theme for dyslexic readers waits
for Kilian's choice of font.

- A theme for dyslexic readers: larger text, wider spacing, no patterns behind
  text. Choosing its font needs Kilian's approval.
- A **plain-text export**: the frise as a chronological list, for a screen
  reader, a Braille display or a copy-paste into a lesson.
- A **CSV export**, the counterpart of the existing import.

### 5.15 « Cartes à réviser », ≈ 3 days ★★☆ (added 2026-12-27)

**Built 2026-12-27.** Not yet printed on a real duplex printer.

A double-sided PDF: event on the front, date on the back, 8 or 10 cards per
A4 sheet with cut marks, mirrored for duplex printing. Reuses the exercise
export and pdf-lib.

### 5.16 Illustrated onboarding and motion pass ★★★ (added 2026-12-27, asked by Kilian)

Shipped. Seven animated chapters around one mini-frise, then three ways in
(hands-on tutorial, templates, empty page). The editor gains a travelling
camera, sliding segmented controls, dialogs that fade out and items that fade
in. Rules: DESIGN.md §8 and §20; choices: docs/spec-gaps.md §17.

### 5.17 Drawn themes and representations ★★★ (added 2026-12-27, asked by Kilian)

Shipped. Six more themes with vector papers (twelve in all), and six ways to
draw the same document besides the bands: central axis, column, serpentine,
dial, spiral, cards. All editable, undoable, presentable and exportable.
Rules: DESIGN.md §21 and §22.

### 5.18 Film export ★★★ (added 2026-12-27, asked by Kilian)

Shipped. Guided tour, unveiling or travelling shot, in 16:9, square or 9:16,
as MP4, WebM or GIF, made on the device without a new dependency.
Rules: DESIGN.md §23.

Next, in order of use in class: a recorded narration per item, a choice of the
items to include, and a pause per item read from the length of its description.

### 5.19 Guides and contextual advice ★★☆ (added 2026-12-27, asked by Kilian)

Shipped. Eighteen illustrated guides with search, a shortcut sheet generated
from the command registry, and one-at-a-time advice. Rules: DESIGN.md §24.

### Explicitly **not** in v2

- Real-time collaborative editing (CRDT): too large, and it needs a backend.
  Revisit after §5.5.
- iPad native app (Tauri mobile): the web/PWA already supports iPad
  (decision #2, 2026-08-31).
- An English UI: still French-only (decision #3). The `strings.ts`
  centralisation keeps this cheap later.

---

## 6. Suggested sequencing

> Status 2026-12-27: §5.1, §5.4, §5.5 (serverless) and §5.8 were built ahead of
> Phase 2, which waits for D1. §5.12, §5.13, §5.15 and the text and CSV parts of
> §5.14 followed the same day.

```
Phase 0 ─┬─ Phase 1 ─┬─ Phase 2 ── Phase 3 ── Phase 4 (needs D3) ── Phase 5…
         │           └─ §5.8 palette (uses the registry)
         └─ §5.1 Wikidata (independent, web-visible win while desktop is built)
krono/2 design (D7 + §5.3 strips + §5.2 "à vérifier" + §5.10 sources) → one migration
```

Roughly **6–7 weeks** to a signed, auto-updating Mac app (Phases 0–4).
Feature work runs in parallel on the web, so every week ships something
visible.

## 7. Risks

| Risk | Mitigation |
|---|---|
| WKWebView ≠ Chromium: no File System Access API, different font rendering and canvas text measurement | The `Measurer` interface and `faceMetrics` already use measured metrics (M4). Add a desktop check that measures sample labels and compares them to the stored metrics. File access goes through the platform adapter, never the browser API. |
| Printing from WKWebView is unreliable | Never print the webview. Always print the exported PDF (Phase 2.7). |
| Notarization blocked without the Apple account | Phases 0–3 do not need it. Ad-hoc builds for testing. |
| No WebDriver for WKWebView on macOS (`tauri-driver` supports Linux/Windows only) | Test `platform/tauri.ts` with `@tauri-apps/api/mocks` (`mockIPC`) in Vitest, keep the shared UI covered by Playwright on the web, and keep a written manual desktop checklist in `docs/verification-desktop.md`. |
| Web bundle accidentally ships Tauri code | CI check: `grep -r "__TAURI" dist/` must be empty for the web build. |
| `krono/2` breaks files from older versions | `migrations.ts` upgrades on open. Old apps show « Ce fichier vient d'une version plus récente de KronoFrise » instead of failing. Add round-trip fixtures for both versions. |
| Store singletons block multi-window | Audit them in Phase 1. Multi-window is the last item of Phase 5 on purpose. |
| AI output with wrong history | « à vérifier » flags, diff preview, one-step undo, no silent edits (§5.2). |

## 8. Definition of done (additions to PLAN.md §8.3)

- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` pass with 0 lint warnings.
- Playwright smoke suite green (web).
- The web `dist/` contains no Tauri code.
- Desktop changes: `pnpm desktop:build` succeeds, and the relevant section of
  `docs/verification-desktop.md` is run by hand and its date recorded.
- New user-facing strings are in `ui/strings.ts` (French); new visuals are
  specified in DESIGN.md first.

## 9. Dependency update log (2026-12-20)

Verified after the update: typecheck clean, 0 lint errors, **497/497 tests**,
production build OK, `pnpm bench` OK, `pnpm audit`: no known vulnerabilities.

| Package | Before | After | Note |
|---|---|---|---|
| react / react-dom | 19.3.0 | 19.3.1 | |
| zustand | 5.0.15 | 5.1.0 | |
| zod | 4.6.6 | 4.6.7 | |
| **immer** | 10.2.0 | **11.2.15** | major; no API in use changed, tests pass |
| vite | 8.3.4 | 8.4.4 | |
| vitest | 5.0.3 | 5.1.2 | |
| @vitejs/plugin-react | 6.1.2 | 6.3.1 | |
| **eslint / @eslint/js** | 9.39.5 | **10.17.0 / 10.0.1** | major; flat config unchanged |
| **eslint-plugin-react-hooks** | 5.2.0 | **7.1.1** | major; adds React Compiler rules. 16 findings fixed in Phase 0.2, rules at `error` |
| typescript-eslint | 8.71.1 | 8.76.0 | |
| **typescript** | 5.9.3 | **6.0.3** (pinned `~6.0`) | see below |
| @types/node | 22.20.5 | 24.19.5 | matches the Node 24 runtime; 26.x types would describe APIs Node 24 lacks |
| @types/react, globals | — | latest | |

**Held back: TypeScript 7.1.** `tsc -b` passes with it, but typescript-eslint
8.76 supports `typescript <6.1` only, and type-aware linting crashes with 7.x.
Move to TS 7 when typescript-eslint supports it. Then `tsc` gets the native
compiler's speed for free.
