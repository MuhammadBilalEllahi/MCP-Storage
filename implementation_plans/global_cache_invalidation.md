---
id: impl.global_cache_invalidation
type: implementation_plan
status: planned
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - backend
  - flutter
  - realtime
tags:
  - cache
  - invalidation
  - realtime
  - backend-driven
related:
  - domains/flutter/cache_architecture.md
  - domains/backend/api_contracts.md
  - domains/backend/realtime_architecture.md
depends_on:
  - domains/backend/rbac_permissions.md
supersedes: []
last_reviewed: 2026-05-30
---

# Global Cache Invalidation

## Purpose

Explain the backend-driven invalidation system for mobile, web, and admin clients.

## Current State

Not implemented yet.

## Desired State

Backend emits versioned invalidation events. Clients map events to local cache scopes and refresh only the affected resources.

## Frontend Responsibilities

- Subscribe to invalidation events where appropriate.
- Persist enough metadata to reconcile after reconnect.
- Avoid full-cache resets unless the server explicitly requests them.

## Backend Responsibilities

- Publish stable invalidation event schemas.
- Include scope, entity id, version, and reason.
- Preserve ordering guarantees within an entity stream where required.
