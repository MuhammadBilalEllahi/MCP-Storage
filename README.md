---
id: root.readme
type: project_context
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - context-brain
  - mcp
  - markdown
related:
  - PROJECT_INDEX.md
  - ROUTING_RULES.md
  - adr/ADR-0001-context-brain-architecture.md
depends_on: []
supersedes: []
last_reviewed: 2026-05-30
---

# AI Context Brain

AI Context Brain is a local-first, repo-first knowledge system for permanent engineering context.

It turns important conversation meaning into curated markdown nodes, validates those nodes, indexes them into a search and graph layer, and exposes them through CLI and MCP tools.

It is intentionally not a raw chat transcript store. The source of truth is readable markdown plus Git history.

## Core Workflow

```text
Conversation -> Extract meaning -> Classify -> Link to existing docs
             -> Propose changes -> User approves -> Write to repo
             -> Index graph/search -> Future AI reads the right context
```

## Setup

```bash
npm install
npm run build
npm run brain:validate
npm run brain:index
```

The CLI binary is `brain` after build or npm linking:

```bash
npm link
brain search "notification architecture"
```

Without linking, run:

```bash
node dist/cli/main.js search "notification architecture"
```

## CLI Commands

```bash
brain init [target]
brain validate
brain doctor
brain index
brain search "<query>"
brain fetch <id>
brain list-docs
brain ingest ./conversation.md
brain propose-update ./conversation.md
brain apply-update <patch-id> --approve
```

`ingest` is an alias for `propose-update`; it never writes final docs directly.

`apply-update` refuses to write by default. It applies a proposal only with `--approve` or `--approval APPROVE_PATCH`, then rebuilds indexes and creates a Git commit when the repository is already initialized.

## NPM Scripts

```bash
npm run brain:validate
npm run brain:doctor
npm run brain:index
npm run brain:search -- "notification architecture"
npm run brain:fetch -- domains.flutter.notification_architecture
```

## MCP Server

Build first, then run:

```bash
node dist/mcp-server/server.js
```

Exposed tools:

- `search`
- `fetch`
- `list_docs`
- `get_graph_neighbors`
- `get_project_index`
- `propose_update`
- `apply_update`
- `create_adr`
- `create_implementation_plan`
- `create_state_diagram`
- `rebuild_indexes`

Write tools are intentionally separate from read tools. `propose_update` creates a patch proposal. `apply_update` is the write action and requires `approval: "APPROVE_PATCH"`.

## Storage Model

Folders are human organization.

Markdown files are durable knowledge nodes.

YAML frontmatter is metadata.

Links are graph edges.

SQLite FTS is a derived search index.

Git is history and rollback.

`GRAPH_INDEX.md` and `GRAPH_INDEX.json` are intentionally committed generated docs because they provide a portable graph map even before runtime indexes are rebuilt. Runtime search and proposal files live under `.context-brain/` and are ignored.

## Design Rules

- Curate, do not dump.
- Approve, do not auto-write.
- Index, do not hope.
- Link, do not isolate.
- Version, do not overwrite silently.
- Summarize, do not transcript everything.
