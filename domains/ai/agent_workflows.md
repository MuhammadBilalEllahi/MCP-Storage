---
id: domains.ai.agent_workflows
type: domain_doc
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - ai
  - agents
  - workflows
related:
  - domains/ai/INDEX.md
  - state_diagrams/context_capture_flow.mmd
  - state_diagrams/retrieval_flow.mmd
  - state_diagrams/update_approval_flow.mmd
depends_on:
  - domains/ai/ai_context_strategy.md
supersedes: []
last_reviewed: 2026-05-30
---

# Agent Workflows

## Context Update Workflow

An agent should extract meaning, classify it, check for existing docs, generate a proposal, wait for approval, apply the update, rebuild indexes, and commit.

## Retrieval Workflow

An agent should read project and routing indexes, search, follow graph links, check freshness, then answer with a focused context pack.
