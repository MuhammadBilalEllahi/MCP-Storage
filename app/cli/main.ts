#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { Command } from "commander";
import { createSeedRepo } from "../core/seed.js";
import { filterDocs, findDocById, readAllDocs } from "../core/markdown.js";
import { findBrainRoot } from "../core/paths.js";
import { validateBrain } from "../core/validation.js";
import { runDoctor } from "../core/doctor.js";
import { rebuildIndexes } from "../indexer/indexer.js";
import { searchDocs } from "../search/sqlite.js";
import { applyProposal, requiredApprovalToken } from "../writers/apply.js";
import { proposeUpdateFromFile } from "../writers/proposals.js";
import type { DocFilter } from "../core/types.js";

const program = new Command();

program
  .name("brain")
  .description("Markdown-first AI context brain CLI")
  .version("0.1.0")
  .option("--root <path>", "brain root", process.cwd());

function rootFromOptions(): string {
  const options = program.opts<{ root: string }>();
  return findBrainRoot(path.resolve(options.root));
}

function parseFilter(options: Record<string, string | undefined>): DocFilter {
  return {
    type: options.type,
    status: options.status,
    domain: options.domain,
    tag: options.tag
  };
}

program
  .command("init")
  .argument("[target]", "target directory")
  .option("--force", "overwrite existing seed files")
  .option("--no-git", "do not initialize a Git repository")
  .description("Create the brain folder tree, seed docs, schemas, indexes, and Git repo")
  .action((target: string | undefined, options: { force?: boolean; git?: boolean }) => {
    const selectedRoot = path.resolve(target ?? program.opts<{ root: string }>().root);
    const result = createSeedRepo(selectedRoot, { force: Boolean(options.force), git: options.git });
    console.log(JSON.stringify({ root: selectedRoot, ...result }, null, 2));
  });

program
  .command("validate")
  .description("Validate markdown frontmatter, duplicate ids, and internal links")
  .action(() => {
    const result = validateBrain(rootFromOptions());
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) {
      process.exitCode = 1;
    }
  });

program
  .command("doctor")
  .description("Print a JSON health report for the context brain")
  .action(() => {
    const result = runDoctor(rootFromOptions());
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) {
      process.exitCode = 1;
    }
  });

program
  .command("index")
  .description("Rebuild graph and search indexes")
  .action(() => {
    const result = rebuildIndexes(rootFromOptions());
    console.log(JSON.stringify(result, null, 2));
  });

program
  .command("search")
  .argument("<query>", "search query")
  .option("--type <type>", "document type")
  .option("--status <status>", "document status")
  .option("--domain <domain>", "domain filter")
  .option("--tag <tag>", "tag filter")
  .option("--limit <limit>", "max results", "10")
  .description("Search docs using SQLite FTS5 when available")
  .action((query: string, options: Record<string, string | undefined>) => {
    const results = searchDocs(rootFromOptions(), query, parseFilter(options), Number(options.limit ?? 10));
    console.log(JSON.stringify(results, null, 2));
  });

program
  .command("fetch")
  .argument("<id>", "document id")
  .description("Fetch a full markdown document by id")
  .action((id: string) => {
    const doc = findDocById(rootFromOptions(), id);
    if (!doc) {
      console.error(`Document not found: ${id}`);
      process.exitCode = 1;
      return;
    }
    console.log(doc.raw);
  });

program
  .command("list-docs")
  .option("--type <type>", "document type")
  .option("--status <status>", "document status")
  .option("--domain <domain>", "domain filter")
  .option("--tag <tag>", "tag filter")
  .description("List documents by metadata")
  .action((options: Record<string, string | undefined>) => {
    const docs = filterDocs(readAllDocs(rootFromOptions()), parseFilter(options)).map((doc) => ({
      id: doc.frontmatter.id,
      title: doc.title,
      path: doc.relativePath,
      type: doc.frontmatter.type,
      status: doc.frontmatter.status,
      tags: doc.frontmatter.tags
    }));
    console.log(JSON.stringify(docs, null, 2));
  });

function propose(conversationPath: string, mode: string): void {
  if (!fs.existsSync(path.resolve(conversationPath))) {
    console.error(`Conversation file not found: ${conversationPath}`);
    process.exitCode = 1;
    return;
  }

  const proposal = proposeUpdateFromFile(rootFromOptions(), conversationPath, mode);
  console.log(`Proposal: ${proposal.id}`);
  console.log("");
  console.log(proposal.diff);
}

program
  .command("ingest")
  .argument("<conversation>", "conversation markdown file")
  .option("--mode <mode>", "proposal mode", "curated")
  .description("Analyze a conversation and create a proposed update patch")
  .action((conversation: string, options: { mode: string }) => propose(conversation, options.mode));

program
  .command("propose-update")
  .argument("<conversation>", "conversation markdown file")
  .option("--mode <mode>", "proposal mode", "curated")
  .description("Extract candidate updates and create a diff-style proposal")
  .action((conversation: string, options: { mode: string }) => propose(conversation, options.mode));

program
  .command("apply-update")
  .argument("<patchId>", "proposal id or path")
  .option("--approve", "explicitly approve applying the proposal")
  .option("--approval <token>", `approval token; must be ${requiredApprovalToken}`)
  .option("--no-commit", "apply without creating a Git commit")
  .description("Apply an approved proposal, rebuild indexes, and create a Git commit when possible")
  .action((patchId: string, options: { commit?: boolean; approve?: boolean; approval?: string }) => {
    const result = applyProposal(rootFromOptions(), patchId, {
      commit: options.commit,
      approve: options.approve,
      approval: options.approval
    });
    console.log(JSON.stringify(result, null, 2));
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
