import fs from "node:fs";
import { ZodError } from "zod";
import {
  listMarkdownFiles,
  listRepositoryFiles,
  markdownLinks,
  readMarkdownDoc,
  resolveRepoLink
} from "./markdown.js";
import type { MarkdownDoc, ValidationResult } from "./types.js";

const linkFields = ["related", "depends_on", "supersedes"] as const;

export function validateBrain(root: string): ValidationResult {
  const errors: ValidationResult["errors"] = [];
  const warnings: ValidationResult["warnings"] = [];
  const docs: MarkdownDoc[] = [];

  for (const file of listMarkdownFiles(root)) {
    try {
      docs.push(readMarkdownDoc(root, file));
    } catch (error) {
      const message = error instanceof ZodError
        ? error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
        : error instanceof Error
          ? error.message
          : String(error);

      errors.push({ path: file, message: `Invalid frontmatter: ${message}` });
    }
  }

  const idToPath = new Map<string, string>();
  for (const doc of docs) {
    const existing = idToPath.get(doc.frontmatter.id);
    if (existing) {
      errors.push({
        path: doc.relativePath,
        message: `Duplicate id "${doc.frontmatter.id}" already used by ${existing}`
      });
    }
    idToPath.set(doc.frontmatter.id, doc.relativePath);
  }

  const files = new Set(listRepositoryFiles(root));
  for (const doc of docs) {
    for (const field of linkFields) {
      for (const target of doc.frontmatter[field]) {
        const resolved = resolveRepoLink(root, doc, target, !target.startsWith("."));
        if (resolved && !files.has(resolved)) {
          errors.push({
            path: doc.relativePath,
            message: `Broken ${field} link: ${target}`
          });
        }
      }
    }

    for (const target of markdownLinks(doc.body)) {
      const resolved = resolveRepoLink(root, doc, target);
      if (resolved && !files.has(resolved)) {
        errors.push({
          path: doc.relativePath,
          message: `Broken markdown link: ${target}`
        });
      }
    }

    if (!fs.existsSync(doc.absolutePath)) {
      warnings.push({ path: doc.relativePath, message: "Document disappeared during validation" });
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings
  };
}
