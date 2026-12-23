# appos-dev

A Claude Code plugin for creating, building, testing, and deploying [AppOS](https://appos.space) workspace manager plugins using the `@appos.space` SDK.

## What's new in v3.0

v3.0 re-anchors every teaching surface on the published SDK 3.0.0 (`@appos.space/plugin-types@3.0.0`), the surface the shipped AppOS 1.0.0 host actually exposes. The plugin's own version is deliberately aligned with the SDK major it teaches (it is NOT a `minHostVersion` — that stays `"1.0.0"`). Key changes:

- **Full 3.0.0 API surface** — 43 namespaces on `PluginContext` (of which 21 core-plugin namespaces: actions, palette, scheduler, vault, store, resources, tokens, bundles, entities, fields, ledger, views, surfaces, protocols, notifications, input, webhook, llm, recipes, sequences, fileSystem) and the 135-scope canonical permission model with 5 legacy aliases (deprecated).
- **`extensions[]` manifests** — manifest-declarative contributions to core-plugin extension points, including the required `actions.definition` dual-registration pattern: the manifest entry is replayed into discovery at cold start and on plugin activation (visible in `ctx.actions.all()` / palette, badged "manifest only"), and the runtime `ctx.actions.register()` call is what binds the executable handler — see `plugins/appos-dev/skills/appos-plugin-dev/reference/extension-api.md`.
- **Scaffold pins `^3.0.0`** — `new-plugin` scaffolds depend on the 3.x SDK line; the SDK main entry ships no ambient globals, so all types are imported from the packages (3.0.1+ adds one opt-in globals subpath typing the host-injected `URL`; scaffolds declare that surface locally in the `src/jsc-globals.ts` `declare global` module instead — a `.ts` module, so it stays type-checked even under the scaffold's `skipLibCheck: true`).
- **Byte-verbatim type mirror + drift gate** — the bundled d.ts reference is a generated mirror of the published npm tarball, and CI type-checks every fenced code example against it (see "Knowledge verification" below).

## What was new in v2.0

v2.0 was a full rewrite targeting the SDK+WebView flagship pattern used by `appos-plugin-ytdlp`. The legacy ViewDescriptor-only model is still supported but is no longer the primary pattern. Key changes:

- **SDK-based scaffolding** — `new-plugin` writes `package.json` with `@appos.space/plugin-types` (declaration-only types), `@appos.space/plugin-utils` (runtime helpers), and `@appos.space/view-builders` (typed view builders), plus a `tsconfig.json` with `verbatimModuleSyntax: true` and a `build.mjs` esbuild-API build script.
- **WebView panels are first-class** — the `webview-panels` skill covers `registerWebPanel`, the host-injected webview bridge, CSP constraints, typed message protocols, throttled broadcasts, and `pipeShellToWebPanel` for streaming CLI output directly to the UI.
- **minHostVersion landmine documented** — the single most common "plugin won't appear in Settings" bug has a prominent warning everywhere it matters.
- **Canonical reference** — `appos-plugin-ytdlp` is the flagship plugin that exercises every supported SDK feature. Skills and agents point at it for ground truth.

## Features

- **Skills** — Full API knowledge for the AppOS plugin SDK, including WebView panel authoring
- **Commands** — Scaffold, build, deploy, and validate plugins
- **Agents** — Specialized agents for plugin architecture design and WebView panel implementation

## Installation

### From marketplace

In a Claude Code session:

```
/plugin marketplace add appos/appos-dev-plugin
/plugin install appos-dev@appos-dev
```

### Local development

The plugin lives at `plugins/appos-dev` inside this repo (marketplace layout):

```bash
claude --plugin-dir /path/to/appos-dev-plugin/plugins/appos-dev
```

## Repository layout

```
appos-dev-plugin/
├── .claude-plugin/
│   └── marketplace.json     # Marketplace catalog (the repo's ONLY manifest) — points at ./plugins/appos-dev
├── plugins/
│   └── appos-dev/           # The actual Claude Code plugin
│       ├── commands/        # new-plugin, build, deploy, validate
│       ├── agents/          # plugin-architect, viewdescriptor-builder, webview-panel-builder
│       ├── skills/
│       │   ├── appos-plugin-dev/        # Main SDK skill + reference/ (incl. plugin-api/ d.ts mirror)
│       │   ├── viewdescriptor-authoring/
│       │   └── webview-panels/
│       └── compiled/        # GENERATED context artifacts consumed by the AppOS host (do not hand-edit)
├── scripts/                 # verify-knowledge.mjs, check-sdk-freshness.sh, check-compiled-freshness.sh
├── package.json             # exact-pinned toolchain for the verification gate
├── README.md
├── CLAUDE.md                # contributor instructions for THIS repo (not shipped as plugin context)
└── LICENSE
```

Run `scripts/check-compiled-freshness.sh` here first. Restore any changed
Factory inputs before checking the pair. Use the physical path to this
repository in both read-only checks below.

1. Reproduce the original Factory pair from the pinned AppOS-Desktop checkout
   `9c24fa200704c2cd4f8aa95b4b60d5217819491d` in the original bundle.

   ```bash
   scripts/compile-factory-context.sh --dev-plugin-path /path/to/appos-dev-plugin --check
   ```

2. That generator can miss case-only renames on case-insensitive volumes.
   Independently verify exact names from the separate Desktop validation
   checkout `ba1c34c17ee4193c416c103468fb4e6ec0d52d25`. It preserves
   the twelve sources and both compiled Markdown files.

   ```bash
   scripts/compile-factory-context.sh --dev-plugin-path /path/to/appos-dev-plugin --check
   ```

If verification fails, preserve local edits and compare the failing files
with their reviewed originals. Restore the original bytes in an isolated
worktree and repeat the check. Keep `--check` in place. A different Desktop
generator can replace frozen inputs with current SDK declarations.

The paired cutover generator reads the frozen Alpha Factory inputs in
`plugins/appos-dev/skills/appos-plugin-dev/factory-inputs/`. The twelve files
come from dev-plugin commit `9bd3b60cbffe72cbaea77bbcfab654d82ba08b46` and include
the original `SKILL.md` (copied as `guide.md`), `extension-api.md`, `patterns.md`,
and the declaration barrel and its eight exported modules in `plugin-api/`.
`plugins/appos-dev/compiled/manifest.json` records their SHA-256 hashes by
their paths under `factory-inputs/`. The public knowledge verifier scans the
live guides and checks the published SDK mirror under `reference/plugin-api/`.

## Commands

| Command | Description |
|---------|-------------|
| `/appos-dev:new-plugin` | Scaffold a new AppOS plugin using the SDK+WebView flagship pattern |
| `/appos-dev:build` | Build the current plugin with `node build.mjs` (SDK pattern) |
| `/appos-dev:deploy` | Deploy to the host's plugin directory with safe exclude list |
| `/appos-dev:validate` | Validate manifest (incl. minHostVersion), SDK layout, permissions, and settings |

## Skills

| Skill | Triggers on |
|-------|-------------|
| appos-plugin-dev | "AppOS plugin", "workspace manager plugin", PluginContext, SDK packages, workspaces, menubar |
| viewdescriptor-authoring | "ViewDescriptor", "sidebar panel UI", "listItem", "menuActions", "section with badge", column alignment |
| webview-panels | "registerWebPanel", "postToWebPanel", "pipeShellToWebPanel", "bridge.js", "shell chunks", CSP, webview |

## Agents

| Agent | Purpose |
|-------|---------|
| plugin-architect | Designs plugin structure from requirements — maps APIs, permissions, rendering mode, settings |
| viewdescriptor-builder | Builds ViewDescriptor JSON trees — all 17 view types, columns, menuActions, empty/loading states |
| webview-panel-builder | Builds WebView panels end-to-end — registration, HTML bundle, typed message protocol, pipeShellToWebPanel wiring |

## Prerequisites

- [AppOS](https://appos.space) workspace manager for macOS
- [Node.js](https://nodejs.org) 18+ with npm
- The AppOS SDK (for `file:` dependencies during local development)
- The canonical reference plugin `appos-plugin-ytdlp` (for patterns and examples)

## Key constraints

- Plugins compile to IIFE bundles via `build.mjs` (esbuild API), NOT ESM — ESM bundles silently fail to load in JavaScriptCore
- Entry points: `globalThis.activate` / `globalThis.deactivate` (never ESM `export`)
- Plugin IDs: `space.appos.*` for flagships, `com.community.*` for community
- `minHostVersion` defaults to `"1.0.0"` — NEVER use the `@appos.space/plugin-types` SDK version here (that's the single biggest cause of "plugin won't appear in Settings")
- `tsconfig.json` MUST have `verbatimModuleSyntax: true` because `@appos.space/plugin-types` is declaration-only
- Max 2 WebView panels per plugin, 6 globally
- WebView CSP blocks inline scripts/styles/handlers — everything external, ES modules only
- `pipeShellToWebPanel` lives on `ctx.ui`, NOT `ctx.shell` (stale docs are wrong)
- Install path: `~/Library/Application Support/AppOS/plugins/{plugin-id}/` (see `/appos-dev:deploy`)

## Knowledge verification (CI)

Every teaching surface in this repo is gated against the PUBLISHED `@appos.space/plugin-types` package (`.github/workflows/verify.yml` runs all three checks on PR via `npm ci`). Reproduce CI locally with:

```bash
npm ci          # install the exact-pinned toolchain
npm run check   # the full CI sequence — the three gates below, in order
```

`npm run check` expands to:

```bash
scripts/check-sdk-freshness.sh        # bundled d.ts mirror byte-equal to the npm tarball
node scripts/verify-knowledge.mjs     # fence type-check + stale-identifier denylist + count consistency
scripts/check-compiled-freshness.sh   # compiled/ artifacts match their manifest, both directions
```

The bundled type reference is `plugins/appos-dev/skills/appos-plugin-dev/reference/plugin-api/` — a byte-verbatim mirror of the published tarball's `dist/*.d.ts` files. Its `INDEX.md` records the `dist.integrity` pin, per-file sha256 hashes, and the regeneration command (`scripts/check-sdk-freshness.sh --update`).

> Maintainer note (2026-07): the canonical local clone of this repo is `~/Documents/GitHub/AppOS/appos-dev-plugin`. The historical duplicate clone at `~/Documents/GitHub/appos-dev-plugin` is retired — tombstoned with a `RETIRED.md` pointing here — so edits land in exactly one working copy.

## License

MIT
