import { buildGraph, writeGraphFiles } from "../graph/graph.js";
import { rebuildSearchIndex } from "../search/sqlite.js";
import { readAllDocs } from "../core/markdown.js";
import { validateBrain } from "../core/validation.js";

export interface RebuildIndexesResult {
  docs: number;
  edges: number;
  searchProvider: "sqlite" | "json";
  validationErrors: number;
  validationWarnings: number;
}

export function rebuildIndexes(root: string): RebuildIndexesResult {
  const validation = validateBrain(root);
  if (!validation.ok) {
    const message = validation.errors.map((error) => `${error.path ?? "unknown"}: ${error.message}`).join("\n");
    throw new Error(`Cannot index invalid brain:\n${message}`);
  }

  const docs = readAllDocs(root);
  const graph = buildGraph(root, docs);
  writeGraphFiles(root, graph);
  const search = rebuildSearchIndex(root, docs);

  return {
    docs: docs.length,
    edges: graph.edges.length,
    searchProvider: search.provider,
    validationErrors: validation.errors.length,
    validationWarnings: validation.warnings.length
  };
}
