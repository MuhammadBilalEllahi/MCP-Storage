import fs from "node:fs";
import path from "node:path";
import { listMarkdownFiles, listRepositoryFiles, readMarkdownDoc } from "./markdown.js";
import { generatedDir, toPosixPath } from "./paths.js";
import { validateBrain } from "./validation.js";
import { sqliteAvailable } from "../search/sqlite.js";

export interface DoctorReport {
  projectName: "ai-context-brain";
  root: string;
  totalDocs: number;
  validDocs: number;
  invalidDocs: number;
  duplicateIds: string[];
  brokenLinks: Array<{ path?: string; message: string }>;
  missingRootFiles: string[];
  generatedDirectory: string;
  searchProvider: "sqlite" | "json";
  hasGitRepo: boolean;
  staleDocs: {
    count: number;
    list: Array<{ id: string; path: string; last_reviewed: string }>;
  };
  aegLegacyReferences: {
    count: number;
    list: Array<{ path: string; matches: number }>;
  };
  warnings: string[];
  ok: boolean;
}

const requiredRootFiles = [
  "README.md",
  "PROJECT_INDEX.md",
  "ROUTING_RULES.md",
  "GRAPH_INDEX.md",
  "package.json"
];

function duplicateIds(root: string): string[] {
  const seen = new Map<string, string>();
  const duplicates = new Set<string>();

  for (const file of listMarkdownFiles(root)) {
    try {
      const doc = readMarkdownDoc(root, file);
      const existing = seen.get(doc.frontmatter.id);
      if (existing) {
        duplicates.add(doc.frontmatter.id);
      }
      seen.set(doc.frontmatter.id, doc.relativePath);
    } catch {
      // Invalid documents are counted elsewhere.
    }
  }

  return [...duplicates].sort();
}

function staleDocs(root: string, maxAgeDays = 180): DoctorReport["staleDocs"] {
  const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
  const list: DoctorReport["staleDocs"]["list"] = [];

  for (const file of listMarkdownFiles(root)) {
    try {
      const doc = readMarkdownDoc(root, file);
      const reviewedAt = new Date(`${doc.frontmatter.last_reviewed}T00:00:00.000Z`).getTime();
      if (Number.isFinite(reviewedAt) && reviewedAt < cutoff) {
        list.push({
          id: doc.frontmatter.id,
          path: doc.relativePath,
          last_reviewed: doc.frontmatter.last_reviewed
        });
      }
    } catch {
      // Invalid documents are counted elsewhere.
    }
  }

  return { count: list.length, list };
}

function isAllowedLegacyReference(relativePath: string, line: string): boolean {
  return relativePath === ".gitignore" && line.trim() === ".aeg-brain/";
}

function legacyReferences(root: string): DoctorReport["aegLegacyReferences"] {
  const pattern = /\bAEG\b|\baeg\b|aeg-brain|aeg-context-brain|AEG_BRAIN_ROOT|\.aeg-brain/i;
  const list: DoctorReport["aegLegacyReferences"]["list"] = [];

  for (const relativePath of listRepositoryFiles(root)) {
    if (relativePath === "app/core/doctor.ts" || relativePath === "package-lock.json") {
      continue;
    }

    const ext = path.extname(relativePath).toLowerCase();
    if (![".md", ".ts", ".json", ".mmd", ".gitignore"].includes(ext) && path.basename(relativePath) !== ".gitignore") {
      continue;
    }

    const absolutePath = path.join(root, relativePath);
    const text = fs.readFileSync(absolutePath, "utf8");
    let matches = 0;
    for (const line of text.split(/\r?\n/)) {
      if (pattern.test(line) && !isAllowedLegacyReference(relativePath, line)) {
        matches += 1;
      }
    }

    if (matches > 0) {
      list.push({ path: toPosixPath(relativePath), matches });
    }
  }

  return { count: list.reduce((sum, item) => sum + item.matches, 0), list };
}

export function runDoctor(root: string): DoctorReport {
  const markdownFiles = listMarkdownFiles(root);
  const validation = validateBrain(root);
  const validDocs = markdownFiles.filter((file) => {
    try {
      readMarkdownDoc(root, file);
      return true;
    } catch {
      return false;
    }
  }).length;

  const missingRootFiles = requiredRootFiles.filter((file) => !fs.existsSync(path.join(root, file)));
  const brokenLinks = validation.errors.filter((error) => /Broken .*link/.test(error.message));
  const duplicates = duplicateIds(root);
  const stale = staleDocs(root);
  const legacy = legacyReferences(root);
  const warnings = [...validation.warnings.map((warning) => warning.message)];

  if (legacy.count > 0) {
    warnings.push("Old AEG/aeg references remain outside allowed migration-cleanup locations.");
  }

  if (!fs.existsSync(path.join(root, ".git"))) {
    warnings.push("Git repository is missing.");
  }

  const invalidDocs = markdownFiles.length - validDocs;
  const ok =
    validation.ok &&
    invalidDocs === 0 &&
    duplicates.length === 0 &&
    brokenLinks.length === 0 &&
    missingRootFiles.length === 0 &&
    legacy.count === 0;

  return {
    projectName: "ai-context-brain",
    root,
    totalDocs: markdownFiles.length,
    validDocs,
    invalidDocs,
    duplicateIds: duplicates,
    brokenLinks,
    missingRootFiles,
    generatedDirectory: generatedDir(root),
    searchProvider: sqliteAvailable() ? "sqlite" : "json",
    hasGitRepo: fs.existsSync(path.join(root, ".git")),
    staleDocs: stale,
    aegLegacyReferences: legacy,
    warnings,
    ok
  };
}
