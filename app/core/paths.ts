import fs from "node:fs";
import path from "node:path";

const ignoredDirs = new Set([
  ".git",
  ".context-brain",
  "node_modules",
  "dist",
  ".next",
  "coverage"
]);

export function toPosixPath(value: string): string {
  return value.replace(/\\/g, "/");
}

export function normalizeRepoPath(value: string): string {
  return toPosixPath(value).replace(/^\.\//, "").replace(/^\/+/, "");
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

export function isIgnoredDir(name: string): boolean {
  return ignoredDirs.has(name);
}

export function findBrainRoot(start = process.cwd()): string {
  let current = path.resolve(start);

  while (true) {
    if (fs.existsSync(path.join(current, "PROJECT_INDEX.md"))) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return path.resolve(start);
    }

    current = parent;
  }
}

export function generatedDir(root: string): string {
  return path.join(root, ".context-brain");
}

export function proposalsDir(root: string): string {
  return path.join(generatedDir(root), "proposals");
}

export function assertInsideRoot(root: string, targetPath: string): string {
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(root, targetPath);
  const relative = path.relative(resolvedRoot, resolvedTarget);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Path escapes brain root: ${targetPath}`);
  }

  return resolvedTarget;
}

export function stableDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function slugify(value: string, fallback = "untitled"): string {
  const slug = value
    .toLowerCase()
    .replace(/[`'"]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);

  return slug || fallback;
}
