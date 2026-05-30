import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { createSeedRepo } from "../core/seed.js";
import { validateBrain } from "../core/validation.js";
import { rebuildIndexes } from "../indexer/indexer.js";
import { searchDocs } from "../search/sqlite.js";
import { findDocById, readAllDocs, renderMarkdown } from "../core/markdown.js";
import { buildGraph, graphNeighbors } from "../graph/graph.js";
import { applyProposal } from "../writers/apply.js";
import {
  createProposalFromText,
  detectDuplicateDocs,
  saveProposal
} from "../writers/proposals.js";
import type { BrainFrontmatter } from "../core/types.js";

function tempBrain(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "aeg-brain-"));
  createSeedRepo(root, { git: false });
  return root;
}

describe("AEG Context Brain", () => {
  test("validates seeded frontmatter and internal links", () => {
    const root = tempBrain();
    const result = validateBrain(root);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  test("detects broken internal links", () => {
    const root = tempBrain();
    const frontmatter: BrainFrontmatter = {
      id: "tests.broken_link",
      type: "domain_doc",
      status: "draft",
      owner: "aeg",
      domain: ["ai"],
      tags: ["test"],
      related: ["missing/file.md"],
      depends_on: [],
      supersedes: [],
      last_reviewed: "2026-05-30"
    };
    fs.writeFileSync(path.join(root, "domains/ai/broken.md"), renderMarkdown(frontmatter, "# Broken\n"), "utf8");

    const result = validateBrain(root);
    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.message.includes("Broken related link"))).toBe(true);
  });

  test("generates graph edges and backlinks", () => {
    const root = tempBrain();
    const graph = buildGraph(root, readAllDocs(root));
    const neighbors = graphNeighbors(graph, "prompts.cursor_rules");

    expect(graph.nodes.length).toBeGreaterThan(10);
    expect(graph.edges.length).toBeGreaterThan(0);
    expect(neighbors.backlinks.length).toBeGreaterThan(0);
  });

  test("rebuilds indexes and searches/fetches docs", () => {
    const root = tempBrain();
    const indexed = rebuildIndexes(root);
    const results = searchDocs(root, "notification architecture");
    const doc = findDocById(root, "domains.flutter.notification_architecture");

    expect(indexed.docs).toBeGreaterThan(10);
    expect(results.some((result) => result.id === "domains.flutter.notification_architecture")).toBe(true);
    expect(doc?.title).toBe("Notification Architecture");
  });

  test("detects likely duplicate documents", () => {
    const root = tempBrain();
    const matches = detectDuplicateDocs(root, "Notification Architecture");
    expect(matches.some((match) => match.id === "domains.flutter.notification_architecture")).toBe(true);
  });

  test("creates proposal patches without directly writing final docs", () => {
    const root = tempBrain();
    const conversation = [
      "Preference: Always require approval before writing durable memory.",
      "Decision: MCP apply_update is a write action.",
      "Plan: Build notification replies after API contracts are stable.",
      "Prompt: Before coding, read the context brain."
    ].join("\n");

    const proposal = createProposalFromText(root, conversation);
    saveProposal(root, proposal);

    expect(proposal.operations.length).toBeGreaterThan(1);
    expect(proposal.diff).toContain("diff --aeg");
    expect(fs.existsSync(path.join(root, "implementation_plans/preference_always_require_approval_before_writing_durable_memory.md"))).toBe(false);
  });

  test("applies approved proposal and rebuilds indexes", () => {
    const root = tempBrain();
    const conversation = [
      "Preference: Always keep approved context concise.",
      "Plan: Build offline retry handling for failed writes."
    ].join("\n");
    const proposal = createProposalFromText(root, conversation);
    saveProposal(root, proposal);

    const result = applyProposal(root, proposal.id, { commit: false });

    expect(result.applied.length).toBeGreaterThan(0);
    expect(result.indexes.docs).toBeGreaterThan(10);
    expect(result.commit.attempted).toBe(false);
  });
});
