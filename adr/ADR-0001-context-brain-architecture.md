---
id: adr.0001.context_brain_architecture
type: adr
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - adr
  - context-brain
related:
  - README.md
  - memory/architecture_principles.md
  - domains/ai/ai_context_strategy.md
depends_on: []
supersedes: []
last_reviewed: 2026-05-30
---

# ADR-0001 Context Brain Architecture

## Status

Accepted.

## Context

AI chat memory is useful, but it is not a reliable source of truth for exact engineering context.

## Decision

Build AI Context Brain as a markdown-first, Git-versioned knowledge graph with CLI and MCP access.

## Consequences

- Context remains portable and human-readable.
- AI tools retrieve curated docs instead of relying on implicit memory.
- Updates require proposal and approval.
