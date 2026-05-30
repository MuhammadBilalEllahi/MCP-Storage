---
id: root.project_index
type: project_context
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - index
  - routing
related:
  - ROUTING_RULES.md
  - GRAPH_INDEX.md
  - memory/architecture_principles.md
depends_on: []
supersedes: []
last_reviewed: 2026-05-30
---

# Project Index

## Purpose

This file is the first retrieval map for AI Context Brain. Future AI agents should read it before searching broadly.

## Core Folders

- `memory/` stores stable preferences, cross-project architecture principles, coding style, and assistant behavior.
- `projects/` stores project-specific product, API, UI, and legacy behavior context.
- `domains/` stores reusable architecture knowledge by platform or system domain.
- `implementation_plans/` stores future build recipes and staged plans.
- `adr/` stores architecture decision records.
- `state_diagrams/` stores Mermaid lifecycle truth.
- `conversation_summaries/` stores curated summaries of important conversations.
- `prompts/` stores reusable AI and codegen instructions.
- `schemas/` stores validation schemas.
- `app/` stores the CLI, MCP server, indexer, graph, search, writer, policy, and test code.

## Retrieval Order

1. Read this file.
2. Read `ROUTING_RULES.md`.
3. Select likely folders.
4. Search the SQLite FTS index.
5. Follow graph links and backlinks.
6. Build a small context pack.
7. Warn about stale or conflicting docs.

## Source Of Truth

Markdown is the source of truth. Search indexes and graph JSON are generated artifacts.
