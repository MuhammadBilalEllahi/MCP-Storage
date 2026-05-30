export const documentTypes = [
  "memory",
  "project_context",
  "domain_doc",
  "implementation_plan",
  "adr",
  "state_diagram",
  "conversation_summary",
  "prompt"
] as const;

export const documentStatuses = [
  "active",
  "planned",
  "deprecated",
  "archived",
  "draft"
] as const;

export type DocumentType = (typeof documentTypes)[number];
export type DocumentStatus = (typeof documentStatuses)[number];

export const requiredOwner = "MuhammadBilalEllahi";
export const requiredSource = "github.com/MuhammadBilalEllahi/ai-context-brain";

export interface BrainFrontmatter {
  id: string;
  type: DocumentType;
  status: DocumentStatus;
  owner: string;
  github_owner: string;
  source: string;
  domain: string[];
  tags: string[];
  related: string[];
  depends_on: string[];
  supersedes: string[];
  last_reviewed: string;
  [key: string]: unknown;
}

export interface MarkdownDoc {
  absolutePath: string;
  relativePath: string;
  raw: string;
  body: string;
  title: string;
  frontmatter: BrainFrontmatter;
}

export interface DocFilter {
  type?: DocumentType | string;
  status?: DocumentStatus | string;
  domain?: string;
  tag?: string;
}

export interface SearchResult {
  id: string;
  title: string;
  path: string;
  snippet: string;
  type: DocumentType;
  status: DocumentStatus;
  tags: string[];
  score: number;
}

export interface GraphNode {
  id: string;
  path: string;
  title: string;
  type: DocumentType;
  status: DocumentStatus;
  tags: string[];
  domain: string[];
  last_reviewed: string;
}

export type GraphEdgeKind = "related" | "depends_on" | "supersedes" | "backlink";

export interface GraphEdge {
  from: string;
  to: string;
  kind: GraphEdgeKind;
  path: string;
}

export interface GraphIndex {
  generated_at: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface ValidationMessage {
  path?: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  errors: ValidationMessage[];
  warnings: ValidationMessage[];
}
