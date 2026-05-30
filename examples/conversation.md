---
id: examples.conversation
type: conversation_summary
status: draft
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - example
  - ingestion
related:
  - conversation_summaries/INDEX.md
depends_on: []
supersedes: []
last_reviewed: 2026-05-30
---

# Context Brain Follow-up

Preference: Always keep durable engineering context in markdown and require approval before writing updates.

Architecture principle: Markdown remains the source of truth; SQLite and graph JSON are derived indexes.

Plan: Build notification replies after the backend realtime architecture and API contracts are settled.

Decision: The MCP connector exposes read tools automatically, but apply_update is a write action that requires explicit user approval.

State diagram: Notification reply flow should include proposed, validated, sent, acknowledged, failed, and retried states.

Prompt: Before coding, ask the AI to read AI Context Brain and produce an understanding report.

Open question: Should semantic search use sqlite-vec or LanceDB later?

Old behavior: Preserve legacy notification open behavior during migration.
