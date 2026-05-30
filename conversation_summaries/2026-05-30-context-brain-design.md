---
id: conversation.2026_05_30.context_brain_design
type: conversation_summary
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - context-brain
  - design
related:
  - README.md
  - adr/ADR-0001-context-brain-architecture.md
  - domains/ai/ai_context_strategy.md
depends_on: []
supersedes: []
last_reviewed: 2026-05-30
---

# 2026-05-30 Context Brain Design

## Summary

The conversation defined AI Context Brain as a markdown-based, Git-versioned knowledge graph with MCP retrieval and approval-gated updates.

## Durable Takeaways

- Do not store raw transcripts as the primary memory.
- Extract meaning, classify it, and link it to existing docs.
- Propose patches before writing durable context.
- Build markdown repo, CLI, graph/search index, and MCP bridge before any UI.
