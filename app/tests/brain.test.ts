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
import { applyProposal, requiredApprovalToken } from "../writers/apply.js";
import {
  createProposalFromText,
  detectDuplicateDocs,
  saveProposal
} from "../writers/proposals.js";
import { requiredOwner, requiredSource, type BrainFrontmatter } from "../core/types.js";
import { generatedDir } from "../core/paths.js";
import { targetForCandidate } from "../policies/classifier.js";
import { runDoctor } from "../core/doctor.js";

function tempBrain(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "brain-"));
  createSeedRepo(root, { git: false });
  return root;
}

describe("AI Context Brain", () => {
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
      owner: requiredOwner,
      github_owner: requiredOwner,
      source: requiredSource,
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

  test("requires MuhammadBilalEllahi metadata", () => {
    const root = tempBrain();
    const legacyOwner = ["a", "e", "g"].join("");
    const frontmatter: BrainFrontmatter = {
      id: "tests.bad_owner",
      type: "domain_doc",
      status: "draft",
      owner: legacyOwner,
      github_owner: requiredOwner,
      source: requiredSource,
      domain: ["ai"],
      tags: ["test"],
      related: [],
      depends_on: [],
      supersedes: [],
      last_reviewed: "2026-05-30"
    };
    fs.writeFileSync(path.join(root, "domains/ai/bad-owner.md"), renderMarkdown(frontmatter, "# Bad Owner\n"), "utf8");

    const result = validateBrain(root);
    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.message.includes("Invalid literal value"))).toBe(true);
  });

  test("uses .context-brain as the generated directory", () => {
    const root = tempBrain();
    expect(generatedDir(root)).toBe(path.join(root, ".context-brain"));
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

  test("search ranks notification architecture and RBAC permissions near the top", () => {
    const root = tempBrain();
    const notification = searchDocs(root, "notification architecture").slice(0, 2).map((result) => result.id);
    const rbac = searchDocs(root, "rbac permissions").slice(0, 2).map((result) => result.id);

    expect(notification).toContain("domains.flutter.notification_architecture");
    expect(rbac).toContain("domains.backend.rbac_permissions");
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
    expect(proposal.diff).toContain("diff --context");
    expect(fs.existsSync(path.join(root, "implementation_plans/preference_always_require_approval_before_writing_durable_memory.md"))).toBe(false);
  });

  test("refuses to apply proposal without approval", () => {
    const root = tempBrain();
    const proposal = createProposalFromText(root, "Preference: Always keep approved context concise.");
    saveProposal(root, proposal);

    expect(() => applyProposal(root, proposal.id, { commit: false })).toThrow(/explicit approval/);
  });

  test("applies approved proposal and rebuilds indexes", () => {
    const root = tempBrain();
    const conversation = [
      "Preference: Always keep approved context concise.",
      "Plan: Build offline retry handling for failed writes."
    ].join("\n");
    const proposal = createProposalFromText(root, conversation);
    saveProposal(root, proposal);

    const result = applyProposal(root, proposal.id, { commit: false, approval: requiredApprovalToken });

    expect(result.applied.length).toBeGreaterThan(0);
    expect(result.indexes.docs).toBeGreaterThan(10);
    expect(result.commit.attempted).toBe(false);
  });

  test("classifier routes notification and RBAC to relevant domain docs", () => {
    expect(targetForCandidate({
      category: "domain_architecture",
      text: "Notification architecture should preserve reply lifecycle.",
      reason: "test",
      confidence: 1
    })).toBe("domains/flutter/notification_architecture.md");

    expect(targetForCandidate({
      category: "domain_architecture",
      text: "RBAC permissions must define admin roles.",
      reason: "test",
      confidence: 1
    })).toBe("domains/backend/rbac_permissions.md");
  });

  test("doctor reports legacy references", () => {
    const root = tempBrain();
    const legacyName = ["A", "E", "G"].join("");
    const frontmatter: BrainFrontmatter = {
      id: "tests.legacy_reference",
      type: "conversation_summary",
      status: "draft",
      owner: requiredOwner,
      github_owner: requiredOwner,
      source: requiredSource,
      domain: ["ai"],
      tags: ["test"],
      related: [],
      depends_on: [],
      supersedes: [],
      last_reviewed: "2026-05-30"
    };
    fs.writeFileSync(path.join(root, "conversation_summaries/legacy.md"), renderMarkdown(frontmatter, `# Legacy\n\nOld ${legacyName} naming remains here.\n`), "utf8");

    const report = runDoctor(root);
    expect(report.aegLegacyReferences.count).toBeGreaterThan(0);
    expect(report.ok).toBe(false);
  });
});
