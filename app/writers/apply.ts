import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { assertInsideRoot, ensureDir, proposalsDir } from "../core/paths.js";
import { rebuildIndexes } from "../indexer/indexer.js";
import { getProposal, type ProposalOperation, type UpdateProposal } from "./proposals.js";

export interface ApplyResult {
  patchId: string;
  applied: string[];
  indexes: ReturnType<typeof rebuildIndexes>;
  commit: {
    attempted: boolean;
    ok: boolean;
    message: string;
  };
}

export const requiredApprovalToken = "APPROVE_PATCH";

export function hasPatchApproval(options: { approve?: boolean; approval?: string } = {}): boolean {
  return options.approve === true || options.approval === requiredApprovalToken;
}

function applyOperation(root: string, operation: ProposalOperation): string {
  const absolutePath = assertInsideRoot(root, operation.path);
  ensureDir(path.dirname(absolutePath));

  if (operation.action === "create_file") {
    if (fs.existsSync(absolutePath)) {
      throw new Error(`Refusing to overwrite existing file: ${operation.path}`);
    }

    fs.writeFileSync(absolutePath, operation.content, "utf8");
    return operation.path;
  }

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Cannot append to missing file: ${operation.path}`);
  }

  const existing = fs.readFileSync(absolutePath, "utf8").trimEnd();
  const next = `${existing}\n\n## ${operation.sectionTitle}\n\n${operation.content.trim()}\n`;
  fs.writeFileSync(absolutePath, next, "utf8");
  return operation.path;
}

function inGitRepo(root: string): boolean {
  return fs.existsSync(path.join(root, ".git"));
}

function gitCommit(root: string, patchId: string): ApplyResult["commit"] {
  if (!inGitRepo(root)) {
    return {
      attempted: false,
      ok: false,
      message: "Git commit skipped because this brain root is not a Git repository."
    };
  }

  const add = spawnSync("git", ["add", "."], { cwd: root, encoding: "utf8" });
  if (add.status !== 0) {
    return { attempted: true, ok: false, message: add.stderr || add.stdout || "git add failed" };
  }

  const commit = spawnSync("git", ["commit", "-m", `Update AI Context Brain: ${patchId}`], { cwd: root, encoding: "utf8" });
  if (commit.status !== 0) {
    return { attempted: true, ok: false, message: commit.stderr || commit.stdout || "git commit failed" };
  }

  return { attempted: true, ok: true, message: commit.stdout.trim() };
}

function markProposalApplied(root: string, proposal: UpdateProposal): void {
  const jsonPath = path.join(proposalsDir(root), `${proposal.id}.json`);
  const appliedPath = path.join(proposalsDir(root), `${proposal.id}.applied.json`);
  proposal.status = "applied";
  fs.writeFileSync(appliedPath, JSON.stringify(proposal, null, 2), "utf8");
  if (fs.existsSync(jsonPath)) {
    fs.rmSync(jsonPath);
  }
}

export function applyProposal(root: string, patchId: string, options: { commit?: boolean; approve?: boolean; approval?: string } = {}): ApplyResult {
  if (!hasPatchApproval(options)) {
    throw new Error(`Refusing to apply update without explicit approval. Pass --approve or --approval ${requiredApprovalToken}.`);
  }

  const proposal = getProposal(root, patchId);
  if (proposal.status === "applied") {
    throw new Error(`Proposal already applied: ${patchId}`);
  }

  const applied = proposal.operations.map((operation) => applyOperation(root, operation));
  markProposalApplied(root, proposal);
  const indexes = rebuildIndexes(root);
  const commit = options.commit === false
    ? { attempted: false, ok: false, message: "Git commit skipped by caller." }
    : gitCommit(root, proposal.id);

  return {
    patchId: proposal.id,
    applied,
    indexes,
    commit
  };
}
