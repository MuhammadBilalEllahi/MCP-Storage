---
id: adr.0002.markdown_graph_storage
type: adr
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - adr
  - markdown
  - graph
related:
  - GRAPH_INDEX.md
  - schemas/graph.schema.json
depends_on:
  - adr/ADR-0001-context-brain-architecture.md
supersedes: []
last_reviewed: 2026-05-30
---

# ADR-0002 Markdown Graph Storage

## Status

Accepted.

## Context

A database-first knowledge product would make context less portable and harder to inspect.

## Decision

Store durable knowledge as markdown nodes with YAML frontmatter and explicit links. Generate graph and search indexes from those files.

## Consequences

- Markdown remains the source of truth.
- Generated indexes can be deleted and rebuilt.
- Broken links and duplicate ids can be detected in validation.
