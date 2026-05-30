---
id: root.readme
type: project_context
status: active
owner: aeg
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

# AEG Context Brain

AEG Context Brain is a local-first, repo-first knowledge system for permanent engineering context.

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
npm run validate
npm run index
```

The CLI binary is `aeg-brain` after build or npm linking:

```bash
npm link
aeg-brain search "notification architecture"
```

Without linking, run:

```bash
node dist/cli/main.js search "notification architecture"
```

## CLI Commands

```bash
aeg-brain init [target]
aeg-brain validate
aeg-brain index
aeg-brain search "<query>"
aeg-brain fetch <id>
aeg-brain ingest ./conversation.md
aeg-brain propose-update ./conversation.md
aeg-brain apply-update <patch-id>
```

`ingest` is an alias for `propose-update`; it never writes final docs directly.

`apply-update` applies a proposal, rebuilds indexes, and creates a Git commit when the repository is already initialized.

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

Write tools are intentionally separate from read tools. `propose_update` creates a patch proposal. `apply_update` is the write action and should only be called after explicit approval.

## Storage Model

Folders are human organization.

Markdown files are durable knowledge nodes.

YAML frontmatter is metadata.

Links are graph edges.

SQLite FTS is a derived search index.

Git is history and rollback.

## Design Rules

- Curate, do not dump.
- Approve, do not auto-write.
- Index, do not hope.
- Link, do not isolate.
- Version, do not overwrite silently.
- Summarize, do not transcript everything.
