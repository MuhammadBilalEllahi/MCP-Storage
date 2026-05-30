import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ensureDir, generatedDir } from "../core/paths.js";
import { readAllDocs } from "../core/markdown.js";
import type { DocFilter, MarkdownDoc, SearchResult } from "../core/types.js";

export function sqliteAvailable(): boolean {
  const result = spawnSync("sqlite3", ["--version"], { encoding: "utf8" });
  return result.status === 0;
}

function searchDbPath(root: string): string {
  return path.join(generatedDir(root), "search.db");
}

function escapeSql(value: string): string {
  return value.replace(/'/g, "''");
}

function sqlValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  return `'${escapeSql(String(value))}'`;
}

function ftsQuery(query: string): string {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9_]+/i)
    .map((term) => term.trim())
    .filter((term) => term.length > 1)
    .slice(0, 12);

  return terms.length > 0 ? terms.map((term) => `${term}*`).join(" OR ") : query.replace(/"/g, "");
}

export function rebuildSearchIndex(root: string, docs = readAllDocs(root)): { indexed: number; provider: "sqlite" | "json" } {
  ensureDir(generatedDir(root));

  if (!sqliteAvailable()) {
    fs.writeFileSync(path.join(generatedDir(root), "docs.json"), JSON.stringify(docs, null, 2), "utf8");
    return { indexed: docs.length, provider: "json" };
  }

  const dbPath = searchDbPath(root);
  const statements: string[] = [
    "PRAGMA journal_mode = DELETE;",
    "DROP TABLE IF EXISTS docs;",
    "DROP TABLE IF EXISTS docs_fts;",
    "CREATE TABLE docs (id TEXT PRIMARY KEY, path TEXT NOT NULL, title TEXT NOT NULL, type TEXT NOT NULL, status TEXT NOT NULL, tags TEXT NOT NULL, domain TEXT NOT NULL, last_reviewed TEXT NOT NULL, body TEXT NOT NULL);",
    "CREATE VIRTUAL TABLE docs_fts USING fts5(id UNINDEXED, title, body, tags);"
  ];

  for (const doc of docs) {
    const values = [
      doc.frontmatter.id,
      doc.relativePath,
      doc.title,
      doc.frontmatter.type,
      doc.frontmatter.status,
      doc.frontmatter.tags.join(","),
      doc.frontmatter.domain.join(","),
      doc.frontmatter.last_reviewed,
      doc.body
    ].map(sqlValue);

    statements.push(`INSERT INTO docs VALUES (${values.join(", ")});`);
    statements.push(
      `INSERT INTO docs_fts (id, title, body, tags) VALUES (${sqlValue(doc.frontmatter.id)}, ${sqlValue(doc.title)}, ${sqlValue(doc.body)}, ${sqlValue(doc.frontmatter.tags.join(" "))});`
    );
  }

  const sql = statements.join("\n");
  fs.writeFileSync(path.join(generatedDir(root), "index.sql"), sql, "utf8");
  const result = spawnSync("sqlite3", [dbPath], { input: sql, encoding: "utf8", maxBuffer: 1024 * 1024 * 20 });

  if (result.status !== 0) {
    throw new Error(`sqlite3 index failed: ${result.stderr || result.stdout}`);
  }

  return { indexed: docs.length, provider: "sqlite" };
}

function filterWhere(filter: DocFilter): string {
  const clauses: string[] = [];
  if (filter.type) clauses.push(`d.type = ${sqlValue(filter.type)}`);
  if (filter.status) clauses.push(`d.status = ${sqlValue(filter.status)}`);
  if (filter.domain) clauses.push(`(',' || d.domain || ',') LIKE ${sqlValue(`%,${filter.domain},%`)}`);
  if (filter.tag) clauses.push(`(',' || d.tags || ',') LIKE ${sqlValue(`%,${filter.tag},%`)}`);
  return clauses.length ? ` AND ${clauses.join(" AND ")}` : "";
}

function fallbackSearch(root: string, query: string, filter: DocFilter = {}, limit = 10): SearchResult[] {
  const queryTerms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const docs = readAllDocs(root).filter((doc) => {
    if (filter.type && doc.frontmatter.type !== filter.type) return false;
    if (filter.status && doc.frontmatter.status !== filter.status) return false;
    if (filter.domain && !doc.frontmatter.domain.includes(filter.domain)) return false;
    if (filter.tag && !doc.frontmatter.tags.includes(filter.tag)) return false;
    return true;
  });

  return docs
    .map((doc) => {
      const haystack = `${doc.title}\n${doc.body}\n${doc.frontmatter.tags.join(" ")}`.toLowerCase();
      const score = queryTerms.reduce((sum, term) => sum + (haystack.includes(term) ? 1 : 0), 0);
      return { doc, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ doc, score }) => ({
      id: doc.frontmatter.id,
      title: doc.title,
      path: doc.relativePath,
      snippet: doc.body.slice(0, 240),
      type: doc.frontmatter.type,
      status: doc.frontmatter.status,
      tags: doc.frontmatter.tags,
      score
    }));
}

export function searchDocs(root: string, query: string, filter: DocFilter = {}, limit = 10): SearchResult[] {
  if (!query.trim()) {
    return [];
  }

  const dbPath = searchDbPath(root);
  if (!sqliteAvailable() || !fs.existsSync(dbPath)) {
    if (!fs.existsSync(dbPath)) {
      rebuildSearchIndex(root);
    }
    return fallbackSearch(root, query, filter, limit);
  }

  const match = ftsQuery(query);
  const sql = `
SELECT
  d.id,
  d.title,
  d.path,
  d.type,
  d.status,
  d.tags,
  snippet(docs_fts, 2, '[', ']', ' ... ', 16) AS snippet,
  bm25(docs_fts) AS score
FROM docs_fts
JOIN docs d ON docs_fts.id = d.id
WHERE docs_fts MATCH ${sqlValue(match)}
${filterWhere(filter)}
ORDER BY score
LIMIT ${Number.isFinite(limit) ? Math.max(1, Math.floor(limit)) : 10};
`;

  const result = spawnSync("sqlite3", ["-json", dbPath, sql], { encoding: "utf8", maxBuffer: 1024 * 1024 * 20 });
  if (result.status !== 0) {
    return fallbackSearch(root, query, filter, limit);
  }

  const rows = JSON.parse(result.stdout || "[]") as Array<{
    id: string;
    title: string;
    path: string;
    type: SearchResult["type"];
    status: SearchResult["status"];
    tags: string;
    snippet: string | null;
    score: number;
  }>;

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    path: row.path,
    snippet: row.snippet ?? "",
    type: row.type,
    status: row.status,
    tags: row.tags ? row.tags.split(",").filter(Boolean) : [],
    score: row.score
  }));
}
