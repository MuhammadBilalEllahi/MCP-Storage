import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { requiredOwner, requiredSource, type BrainFrontmatter, type MarkdownDoc } from "../core/types.js";
import { ensureDir, proposalsDir, slugify, stableDate } from "../core/paths.js";
import { findDocById, readAllDocs, renderMarkdown } from "../core/markdown.js";
import {
  classifyConversation,
  targetForCandidate,
  type CandidateCategory,
  type ClassifiedConversation,
  type KnowledgeCandidate
} from "../policies/classifier.js";

export type ProposalOperation =
  | {
      action: "create_file";
      path: string;
      content: string;
      reason: string;
    }
  | {
      action: "append_section";
      path: string;
      sectionTitle: string;
      content: string;
      reason: string;
    };

export interface DuplicateMatch {
  id: string;
  title: string;
  path: string;
  score: number;
}

export interface UpdateProposal {
  id: string;
  createdAt: string;
  source?: string;
  mode: string;
  status: "proposed" | "applied";
  classified: ClassifiedConversation;
  operations: ProposalOperation[];
  duplicates: DuplicateMatch[];
  conflicts: string[];
  diff: string;
}

function hash(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 10);
}

function firstMeaningfulLine(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^#+\s+/, "").trim())
    .find((line) => line.length > 0) ?? "conversation";
}

function conversationContent(text: string): string {
  try {
    const parsed = matter(text);
    return parsed.content.trim() || text.trim();
  } catch {
    return text.trim();
  }
}

function candidateBullets(candidates: KnowledgeCandidate[]): string {
  return candidates.map((candidate) => `- ${candidate.text}`).join("\n");
}

function groupedCandidates(candidates: KnowledgeCandidate[]): Map<CandidateCategory, KnowledgeCandidate[]> {
  const groups = new Map<CandidateCategory, KnowledgeCandidate[]>();
  for (const candidate of candidates) {
    const list = groups.get(candidate.category) ?? [];
    list.push(candidate);
    groups.set(candidate.category, list);
  }
  return groups;
}

function normalizedTerms(value: string): Set<string> {
  return new Set(
    value
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((term) => term.length > 2)
  );
}

function similarity(a: string, b: string): number {
  const left = normalizedTerms(a);
  const right = normalizedTerms(b);
  if (left.size === 0 || right.size === 0) return 0;

  let overlap = 0;
  for (const term of left) {
    if (right.has(term)) overlap += 1;
  }

  return overlap / Math.max(left.size, right.size);
}

export function detectDuplicateDocs(root: string, title: string, docs = readAllDocs(root)): DuplicateMatch[] {
  return docs
    .map((doc) => ({
      id: doc.frontmatter.id,
      title: doc.title,
      path: doc.relativePath,
      score: Math.max(similarity(title, doc.title), similarity(title, doc.frontmatter.id))
    }))
    .filter((match) => match.score >= 0.45)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function makeFrontmatter(input: Partial<BrainFrontmatter> & Pick<BrainFrontmatter, "id" | "type" | "status">): BrainFrontmatter {
  return {
    owner: requiredOwner,
    github_owner: requiredOwner,
    source: requiredSource,
    domain: [],
    tags: [],
    related: [],
    depends_on: [],
    supersedes: [],
    last_reviewed: stableDate(),
    ...input
  };
}

function summaryOperation(sourceTitle: string, classified: ClassifiedConversation, proposalId: string): ProposalOperation {
  const date = stableDate();
  const slug = slugify(sourceTitle, "conversation");
  const filePath = `conversation_summaries/${date}-${slug}-${proposalId.slice(-6)}.md`;
  const frontmatter = makeFrontmatter({
    id: `conversation.${date.replace(/-/g, "_")}.${slug}.${proposalId.slice(-6)}`,
    type: "conversation_summary",
    status: "draft",
    domain: ["ai"],
    tags: ["conversation-summary", "proposed-update"],
    related: ["conversation_summaries/INDEX.md"],
    depends_on: ["memory/architecture_principles.md"]
  });

  const body = [
    `# ${date} ${sourceTitle}`,
    "",
    "## Summary",
    "",
    classified.summary,
    "",
    "## Extracted Candidates",
    "",
    classified.candidates.length
      ? classified.candidates.map((candidate) => `- **${candidate.category}**: ${candidate.text}`).join("\n")
      : "- No durable candidates detected."
  ].join("\n");

  return {
    action: "create_file",
    path: filePath,
    content: renderMarkdown(frontmatter, body),
    reason: "Create curated conversation summary without storing the raw transcript."
  };
}

function nextAdrNumber(docs: MarkdownDoc[]): number {
  const numbers = docs
    .map((doc) => doc.relativePath.match(/^adr\/ADR-(\d{4})-/)?.[1])
    .filter((value): value is string => Boolean(value))
    .map(Number);
  return numbers.length ? Math.max(...numbers) + 1 : 1;
}

function createImplementationPlanOperation(title: string, candidates: KnowledgeCandidate[]): ProposalOperation {
  const slug = slugify(title, "generated_plan");
  const frontmatter = makeFrontmatter({
    id: `impl.${slug}`,
    type: "implementation_plan",
    status: "planned",
    domain: ["ai"],
    tags: ["generated", "implementation-plan"],
    related: ["implementation_plans/INDEX.md"],
    depends_on: ["memory/architecture_principles.md"]
  });

  const body = [
    `# ${title}`,
    "",
    "## Purpose",
    "",
    "Generated from an approved conversation update proposal.",
    "",
    "## Candidate Notes",
    "",
    candidateBullets(candidates),
    "",
    "## Current State",
    "",
    "Not implemented yet.",
    "",
    "## Open Questions",
    "",
    "- Confirm scope, dependencies, and acceptance criteria before implementation."
  ].join("\n");

  return {
    action: "create_file",
    path: `implementation_plans/${slug}.md`,
    content: renderMarkdown(frontmatter, body),
    reason: "Create implementation plan from future-system candidates."
  };
}

function createAdrOperation(title: string, candidates: KnowledgeCandidate[], adrNumber: number): ProposalOperation {
  const slug = slugify(title, "generated_decision");
  const number = String(adrNumber).padStart(4, "0");
  const frontmatter = makeFrontmatter({
    id: `adr.${number}.${slug}`,
    type: "adr",
    status: "draft",
    domain: ["ai"],
    tags: ["adr", "generated"],
    related: ["adr/INDEX.md"],
    depends_on: ["memory/architecture_principles.md"]
  });

  const body = [
    `# ADR-${number} ${title}`,
    "",
    "## Status",
    "",
    "Draft.",
    "",
    "## Context",
    "",
    candidateBullets(candidates),
    "",
    "## Decision",
    "",
    "Pending user review.",
    "",
    "## Consequences",
    "",
    "- To be completed during approval."
  ].join("\n");

  return {
    action: "create_file",
    path: `adr/ADR-${number}-${slug}.md`,
    content: renderMarkdown(frontmatter, body),
    reason: "Create draft ADR from decision candidates."
  };
}

function createStateDiagramOperation(title: string): ProposalOperation {
  const slug = slugify(title, "generated_flow");
  return {
    action: "create_file",
    path: `state_diagrams/${slug}.mmd`,
    content: [
      "stateDiagram-v2",
      "    [*] --> Proposed",
      "    Proposed --> Reviewed",
      "    Reviewed --> Approved",
      "    Reviewed --> NeedsChanges",
      "    Approved --> Done",
      "    NeedsChanges --> Reviewed",
      "    Done --> [*]",
      ""
    ].join("\n"),
    reason: "Create a starter Mermaid state diagram from lifecycle candidates."
  };
}

function appendOperation(path: string, title: string, candidates: KnowledgeCandidate[], reason: string): ProposalOperation {
  return {
    action: "append_section",
    path,
    sectionTitle: `Conversation Update ${stableDate()}`,
    content: [
      `### ${title}`,
      "",
      candidateBullets(candidates)
    ].join("\n"),
    reason
  };
}

function generateDiff(operations: ProposalOperation[]): string {
  return operations
    .map((operation) => {
      if (operation.action === "create_file") {
        return [
          `diff --context-create ${operation.path}`,
          `--- /dev/null`,
          `+++ ${operation.path}`,
          ...operation.content.split(/\r?\n/).map((line) => `+${line}`)
        ].join("\n");
      }

      return [
        `diff --context-append ${operation.path}`,
        `--- ${operation.path}`,
        `+++ ${operation.path}`,
        `+`,
        `+## ${operation.sectionTitle}`,
        ...operation.content.split(/\r?\n/).map((line) => `+${line}`)
      ].join("\n");
    })
    .join("\n\n");
}

export function createProposalFromText(root: string, conversationText: string, options: { source?: string; mode?: string } = {}): UpdateProposal {
  const normalizedText = conversationContent(conversationText);
  const classified = classifyConversation(normalizedText);
  const title = firstMeaningfulLine(normalizedText);
  const proposalId = `patch-${stableDate()}-${hash(`${conversationText}:${Date.now()}`)}`;
  const docs = readAllDocs(root);
  const groups = groupedCandidates(classified.candidates);
  const operations: ProposalOperation[] = [summaryOperation(title, classified, proposalId)];
  const duplicates = detectDuplicateDocs(root, title, docs);
  const conflicts: string[] = [];

  const appendTargets: Array<[CandidateCategory, string, string, string]> = [
    ["stable_user_preference", "memory/user_preferences.md", "Stable Preferences", "Append stable user preferences."],
    ["architecture_principle", "memory/architecture_principles.md", "Architecture Principles", "Append architecture principles."],
    ["feature_specific_context", "projects/social_app/product_context.md", "Project Context", "Append feature-specific context."],
    ["reusable_ai_instruction", "prompts/chatgpt_project_instructions.md", "Reusable AI Instructions", "Append reusable AI instructions."],
    ["old_behavior", "projects/social_app/old_app_behavior.md", "Old Behavior", "Append preserved legacy behavior."]
  ];

  for (const [category, targetPath, sectionTitle, reason] of appendTargets) {
    const candidates = groups.get(category);
    if (candidates?.length) {
      operations.push(appendOperation(targetPath, sectionTitle, candidates, reason));
    }
  }

  const domainCandidates = groups.get("domain_architecture");
  if (domainCandidates?.length) {
    const candidatesByTarget = new Map<string, KnowledgeCandidate[]>();
    for (const candidate of domainCandidates) {
      const target = targetForCandidate(candidate);
      const list = candidatesByTarget.get(target) ?? [];
      list.push(candidate);
      candidatesByTarget.set(target, list);
    }

    for (const [targetPath, candidates] of candidatesByTarget.entries()) {
      operations.push(appendOperation(targetPath, "Domain Architecture", candidates, "Append content-routed domain architecture context."));
    }
  }

  const planCandidates = groups.get("planned_future_system");
  if (planCandidates?.length) {
    const duplicatePlan = detectDuplicateDocs(root, title, docs).find((match) => match.path.startsWith("implementation_plans/"));
    if (duplicatePlan) {
      operations.push(appendOperation(duplicatePlan.path, "Implementation Plan Notes", planCandidates, "Append to likely existing implementation plan."));
    } else {
      operations.push(createImplementationPlanOperation(title, planCandidates));
    }
  }

  const decisionCandidates = groups.get("major_decision");
  if (decisionCandidates?.length) {
    operations.push(createAdrOperation(title, decisionCandidates, nextAdrNumber(docs)));
  }

  const lifecycleCandidates = groups.get("lifecycle_flow");
  if (lifecycleCandidates?.length) {
    operations.push(createStateDiagramOperation(title));
  }

  const unresolvedCandidates = groups.get("unresolved_question");
  if (unresolvedCandidates?.length) {
    operations.push(appendOperation(
      "conversation_summaries/INDEX.md",
      "Unresolved Questions",
      unresolvedCandidates,
      "Preserve unresolved questions in the summaries index."
    ));
  }

  for (const candidate of classified.candidates) {
    if (/\b(conflict|contradict|supersede|replace old|instead of old)\b/i.test(candidate.text)) {
      conflicts.push(candidate.text);
    }
  }

  return {
    id: proposalId,
    createdAt: new Date().toISOString(),
    source: options.source,
    mode: options.mode ?? "curated",
    status: "proposed",
    classified,
    operations,
    duplicates,
    conflicts,
    diff: generateDiff(operations)
  };
}

export function saveProposal(root: string, proposal: UpdateProposal): { jsonPath: string; diffPath: string } {
  ensureDir(proposalsDir(root));
  const jsonPath = path.join(proposalsDir(root), `${proposal.id}.json`);
  const diffPath = path.join(proposalsDir(root), `${proposal.id}.md`);
  fs.writeFileSync(jsonPath, JSON.stringify(proposal, null, 2), "utf8");
  fs.writeFileSync(diffPath, proposal.diff, "utf8");
  return { jsonPath, diffPath };
}

export function proposeUpdateFromFile(root: string, conversationPath: string, mode = "curated"): UpdateProposal {
  const absolutePath = path.resolve(conversationPath);
  const conversationText = fs.readFileSync(absolutePath, "utf8");
  const proposal = createProposalFromText(root, conversationText, { source: absolutePath, mode });
  saveProposal(root, proposal);
  return proposal;
}

export function createAdrProposal(root: string, input: { title: string; context: string }): UpdateProposal {
  const docs = readAllDocs(root);
  const proposalId = `patch-${stableDate()}-${hash(`${input.title}:${input.context}:${Date.now()}`)}`;
  const candidate: KnowledgeCandidate = {
    category: "major_decision",
    text: input.context,
    reason: "Explicit ADR creation request.",
    confidence: 1
  };
  const operation = createAdrOperation(input.title, [candidate], nextAdrNumber(docs));
  const proposal: UpdateProposal = {
    id: proposalId,
    createdAt: new Date().toISOString(),
    mode: "create_adr",
    status: "proposed",
    classified: { candidates: [candidate], summary: input.context },
    operations: [operation],
    duplicates: detectDuplicateDocs(root, input.title, docs),
    conflicts: [],
    diff: generateDiff([operation])
  };
  saveProposal(root, proposal);
  return proposal;
}

export function createImplementationPlanProposal(root: string, input: { title: string; notes: string }): UpdateProposal {
  const proposalId = `patch-${stableDate()}-${hash(`${input.title}:${input.notes}:${Date.now()}`)}`;
  const candidate: KnowledgeCandidate = {
    category: "planned_future_system",
    text: input.notes,
    reason: "Explicit implementation plan creation request.",
    confidence: 1
  };
  const operation = createImplementationPlanOperation(input.title, [candidate]);
  const proposal: UpdateProposal = {
    id: proposalId,
    createdAt: new Date().toISOString(),
    mode: "create_implementation_plan",
    status: "proposed",
    classified: { candidates: [candidate], summary: input.notes },
    operations: [operation],
    duplicates: detectDuplicateDocs(root, input.title),
    conflicts: [],
    diff: generateDiff([operation])
  };
  saveProposal(root, proposal);
  return proposal;
}

export function createStateDiagramProposal(root: string, input: { title: string }): UpdateProposal {
  const proposalId = `patch-${stableDate()}-${hash(`${input.title}:${Date.now()}`)}`;
  const operation = createStateDiagramOperation(input.title);
  const proposal: UpdateProposal = {
    id: proposalId,
    createdAt: new Date().toISOString(),
    mode: "create_state_diagram",
    status: "proposed",
    classified: { candidates: [], summary: `Create state diagram: ${input.title}` },
    operations: [operation],
    duplicates: [],
    conflicts: [],
    diff: generateDiff([operation])
  };
  saveProposal(root, proposal);
  return proposal;
}

export function getProposal(root: string, patchId: string): UpdateProposal {
  const directPath = path.isAbsolute(patchId) ? patchId : path.join(proposalsDir(root), `${patchId.replace(/\.json$/, "")}.json`);
  if (!fs.existsSync(directPath)) {
    throw new Error(`Proposal not found: ${patchId}`);
  }

  return JSON.parse(fs.readFileSync(directPath, "utf8")) as UpdateProposal;
}

export function fetchExistingDoc(root: string, id: string): MarkdownDoc | undefined {
  return findDocById(root, id);
}
