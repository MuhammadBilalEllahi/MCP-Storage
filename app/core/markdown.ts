import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { parseFrontmatter } from "./schema.js";
import type { BrainFrontmatter, DocFilter, MarkdownDoc } from "./types.js";
import { isIgnoredDir, normalizeRepoPath, toPosixPath } from "./paths.js";

export function walkFiles(root: string, predicate?: (absolutePath: string) => boolean): string[] {
  const files: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!isIgnoredDir(entry.name)) {
          walk(path.join(dir, entry.name));
        }
        continue;
      }

      const absolutePath = path.join(dir, entry.name);
      if (!predicate || predicate(absolutePath)) {
        files.push(absolutePath);
      }
    }
  }

  walk(root);
  return files.sort();
}

export function listMarkdownFiles(root: string): string[] {
  return walkFiles(root, (file) => file.toLowerCase().endsWith(".md"));
}

export function listRepositoryFiles(root: string): string[] {
  return walkFiles(root).map((file) => toPosixPath(path.relative(root, file)));
}

export function extractTitle(body: string, fallback: string): string {
  const match = body.match(/^#\s+(.+)$/m);
  return match?.[1]?.trim() || fallback;
}

export function readMarkdownDoc(root: string, absolutePath: string): MarkdownDoc {
  const raw = fs.readFileSync(absolutePath, "utf8");
  const parsed = matter(raw);
  const frontmatter = parseFrontmatter(parsed.data);
  const relativePath = toPosixPath(path.relative(root, absolutePath));
  const fallback = path.basename(absolutePath, path.extname(absolutePath)).replace(/_/g, " ");

  return {
    absolutePath,
    relativePath,
    raw,
    body: parsed.content.trim(),
    title: extractTitle(parsed.content, fallback),
    frontmatter
  };
}

export function readAllDocs(root: string): MarkdownDoc[] {
  return listMarkdownFiles(root).map((file) => readMarkdownDoc(root, file));
}

export function filterDocs(docs: MarkdownDoc[], filter: DocFilter = {}): MarkdownDoc[] {
  return docs.filter((doc) => {
    const meta = doc.frontmatter;
    if (filter.type && meta.type !== filter.type) return false;
    if (filter.status && meta.status !== filter.status) return false;
    if (filter.domain && !meta.domain.includes(filter.domain)) return false;
    if (filter.tag && !meta.tags.includes(filter.tag)) return false;
    return true;
  });
}

export function findDocById(root: string, id: string): MarkdownDoc | undefined {
  return readAllDocs(root).find((doc) => doc.frontmatter.id === id);
}

export function renderMarkdown(frontmatter: BrainFrontmatter, body: string): string {
  return matter.stringify(`${body.trim()}\n`, frontmatter).trimEnd() + "\n";
}

export function markdownLinks(body: string): string[] {
  const links: string[] = [];
  const pattern = /(?<!!)\[[^\]]+\]\(([^)]+)\)/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(body)) !== null) {
    const target = match[1]?.trim();
    if (target) {
      links.push(target);
    }
  }

  return links;
}

export function isExternalLink(target: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#");
}

export function stripAnchor(target: string): string {
  return target.split("#")[0]?.split("?")[0]?.trim() || "";
}

export function resolveRepoLink(root: string, fromDoc: MarkdownDoc, target: string, rootRelative = false): string | undefined {
  if (isExternalLink(target)) {
    return undefined;
  }

  const stripped = stripAnchor(target);
  if (!stripped) {
    return undefined;
  }

  const base = rootRelative ? root : path.dirname(fromDoc.absolutePath);
  const resolved = path.resolve(base, stripped);
  const relative = path.relative(root, resolved);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return normalizeRepoPath(stripped);
  }

  return normalizeRepoPath(relative);
}
