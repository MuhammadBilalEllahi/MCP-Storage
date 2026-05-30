---
id: adr.0003.mcp_connector
type: adr
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - adr
  - mcp
related:
  - domains/ai/agent_workflows.md
  - prompts/chatgpt_project_instructions.md
depends_on:
  - adr/ADR-0001-context-brain-architecture.md
supersedes: []
last_reviewed: 2026-05-30
---

# ADR-0003 MCP Connector

## Status

Accepted.

## Context

AI clients need a standard way to search private knowledge, fetch documents, and request controlled updates.

## Decision

Expose AI Context Brain through MCP tools for search, fetch, graph neighbors, project indexes, proposals, and approved apply operations.

## Consequences

- Read operations can be automatic.
- Write operations remain explicit and approval-gated.
