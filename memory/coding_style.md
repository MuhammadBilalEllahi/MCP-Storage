---
id: memory.coding_style
type: memory
status: active
owner: MuhammadBilalEllahi
github_owner: MuhammadBilalEllahi
source: github.com/MuhammadBilalEllahi/ai-context-brain
domain:
  - ai
tags:
  - coding-style
  - typescript
related:
  - prompts/cursor_rules.md
depends_on:
  - memory/architecture_principles.md
supersedes: []
last_reviewed: 2026-05-30
---

# Coding Style

## Defaults

- Prefer TypeScript with explicit domain types.
- Keep modules small and named after the workflow they own.
- Keep generated artifacts separate from source markdown.
- Avoid hiding source-of-truth behavior inside an opaque database.

## Testing

- Test validation, broken links, graph generation, search, proposals, and apply flows.
- Keep tests close to the behavior they protect.
