---
id: domains.ai.ai_context_strategy
type: domain_doc
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - ai
  - context
  - retrieval
related:
  - domains/ai/INDEX.md
  - PROJECT_INDEX.md
  - ROUTING_RULES.md
depends_on:
  - memory/architecture_principles.md
supersedes: []
last_reviewed: 2026-05-30
---

# AI Context Strategy

## Purpose

Define how AI agents retrieve, update, and trust AI Context Brain.

## Rules

- Use routing docs before broad search.
- Prefer the smallest context pack that answers the question.
- Use graph links and backlinks to avoid isolated reads.
- Treat stale or conflicting documents as warnings, not silent truth.
