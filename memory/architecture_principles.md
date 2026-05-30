---
id: memory.architecture_principles
type: memory
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
  - backend
  - flutter
  - web
tags:
  - principles
  - architecture
related:
  - domains/ai/ai_context_strategy.md
  - adr/ADR-0001-context-brain-architecture.md
depends_on: []
supersedes: []
last_reviewed: 2026-05-30
---

# Architecture Principles

## Source Of Truth

Markdown is the source of truth. Databases, search indexes, and graph exports are derived.

## Controlled Updates

Context updates should be proposed as patches, reviewed by the user, then applied and committed.

## Retrieval

Retrieval should combine explicit routing, keyword search, semantic search when available, graph links, status, recency, and freshness warnings.

## Portability

The brain must remain useful as a folder of markdown files even if the CLI, MCP server, or search index is unavailable.
