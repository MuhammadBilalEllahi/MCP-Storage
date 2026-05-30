#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { findBrainRoot } from "../core/paths.js";
import { filterDocs, findDocById, readAllDocs } from "../core/markdown.js";
import { searchDocs } from "../search/sqlite.js";
import { loadGraph, graphNeighbors } from "../graph/graph.js";
import { rebuildIndexes } from "../indexer/indexer.js";
import { applyProposal, requiredApprovalToken } from "../writers/apply.js";
import {
  createAdrProposal,
  createImplementationPlanProposal,
  createProposalFromText,
  createStateDiagramProposal,
  saveProposal
} from "../writers/proposals.js";

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id?: string | number;
  method: string;
  params?: Record<string, unknown>;
};

type JsonRpcResponse = {
  jsonrpc: "2.0";
  id?: string | number;
  result?: unknown;
  error?: { code: number; message: string };
};

const root = findBrainRoot(process.env.CONTEXT_BRAIN_ROOT ?? process.cwd());

const tools = [
  {
    name: "search",
    description: "Search AI Context Brain docs using keyword search and metadata filters.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        filters: { type: "object" },
        limit: { type: "number" }
      },
      required: ["query"]
    }
  },
  {
    name: "fetch",
    description: "Fetch a full markdown document by stable id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"]
    }
  },
  {
    name: "list_docs",
    description: "List documents by type, status, domain, or tag.",
    inputSchema: {
      type: "object",
      properties: { filter: { type: "object" } }
    }
  },
  {
    name: "get_graph_neighbors",
    description: "Return related, depends_on, supersedes, and backlink edges for a document id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"]
    }
  },
  {
    name: "get_project_index",
    description: "Return PROJECT_INDEX.md and ROUTING_RULES.md.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "propose_update",
    description: "Create an update proposal from conversation text. Does not apply changes.",
    inputSchema: {
      type: "object",
      properties: {
        conversation_text: { type: "string" },
        mode: { type: "string" }
      },
      required: ["conversation_text"]
    }
  },
  {
    name: "apply_update",
    description: `Apply an approved update proposal. This is a destructive/write action and requires approval: ${requiredApprovalToken}.`,
    inputSchema: {
      type: "object",
      properties: {
        patchId: { type: "string" },
        approval: { type: "string", const: requiredApprovalToken },
        commit: { type: "boolean" }
      },
      required: ["patchId", "approval"]
    }
  },
  {
    name: "create_adr",
    description: "Create a draft ADR proposal.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        context: { type: "string" }
      },
      required: ["title", "context"]
    }
  },
  {
    name: "create_implementation_plan",
    description: "Create an implementation plan proposal.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        notes: { type: "string" }
      },
      required: ["title", "notes"]
    }
  },
  {
    name: "create_state_diagram",
    description: "Create a starter Mermaid state diagram proposal.",
    inputSchema: {
      type: "object",
      properties: { title: { type: "string" } },
      required: ["title"]
    }
  },
  {
    name: "rebuild_indexes",
    description: "Rebuild graph and search indexes.",
    inputSchema: { type: "object", properties: {} }
  }
];

function textResult(value: unknown): { content: Array<{ type: "text"; text: string }> } {
  return {
    content: [
      {
        type: "text",
        text: typeof value === "string" ? value : JSON.stringify(value, null, 2)
      }
    ]
  };
}

function argString(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Missing string argument: ${key}`);
  }
  return value;
}

function callTool(name: string, args: Record<string, unknown>): unknown {
  switch (name) {
    case "search":
      return searchDocs(root, argString(args, "query"), (args.filters as Record<string, string> | undefined) ?? {}, Number(args.limit ?? 10));

    case "fetch": {
      const doc = findDocById(root, argString(args, "id"));
      if (!doc) throw new Error(`Document not found: ${args.id}`);
      return { metadata: doc.frontmatter, path: doc.relativePath, markdown: doc.raw };
    }

    case "list_docs":
      return filterDocs(readAllDocs(root), (args.filter as Record<string, string> | undefined) ?? {}).map((doc) => ({
        id: doc.frontmatter.id,
        title: doc.title,
        path: doc.relativePath,
        type: doc.frontmatter.type,
        status: doc.frontmatter.status,
        tags: doc.frontmatter.tags
      }));

    case "get_graph_neighbors":
      return graphNeighbors(loadGraph(root), argString(args, "id"));

    case "get_project_index":
      return {
        project_index: fs.readFileSync(path.join(root, "PROJECT_INDEX.md"), "utf8"),
        routing_rules: fs.readFileSync(path.join(root, "ROUTING_RULES.md"), "utf8")
      };

    case "propose_update": {
      const proposal = createProposalFromText(root, argString(args, "conversation_text"), { mode: String(args.mode ?? "curated") });
      saveProposal(root, proposal);
      return proposal;
    }

    case "apply_update":
      if (args.approval !== requiredApprovalToken) {
        return {
          refused: true,
          reason: `apply_update is a destructive/write action and requires approval: ${requiredApprovalToken}`,
          wroteFiles: false
        };
      }
      return applyProposal(root, argString(args, "patchId"), {
        commit: args.commit !== false,
        approval: String(args.approval)
      });

    case "create_adr":
      return createAdrProposal(root, {
        title: argString(args, "title"),
        context: argString(args, "context")
      });

    case "create_implementation_plan":
      return createImplementationPlanProposal(root, {
        title: argString(args, "title"),
        notes: argString(args, "notes")
      });

    case "create_state_diagram":
      return createStateDiagramProposal(root, { title: argString(args, "title") });

    case "rebuild_indexes":
      return rebuildIndexes(root);

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function handle(request: JsonRpcRequest): JsonRpcResponse | undefined {
  try {
    if (request.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: {
          protocolVersion: "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "ai-context-brain", version: "0.1.0" }
        }
      };
    }

    if (request.method === "notifications/initialized") {
      return undefined;
    }

    if (request.method === "tools/list") {
      return { jsonrpc: "2.0", id: request.id, result: { tools } };
    }

    if (request.method === "tools/call") {
      const params = request.params ?? {};
      const name = params.name;
      if (typeof name !== "string") throw new Error("tools/call missing tool name");
      const result = callTool(name, (params.arguments as Record<string, unknown> | undefined) ?? {});
      return { jsonrpc: "2.0", id: request.id, result: textResult(result) };
    }

    return {
      jsonrpc: "2.0",
      id: request.id,
      error: { code: -32601, message: `Method not found: ${request.method}` }
    };
  } catch (error) {
    return {
      jsonrpc: "2.0",
      id: request.id,
      error: { code: -32000, message: error instanceof Error ? error.message : String(error) }
    };
  }
}

function writeMessage(message: JsonRpcResponse): void {
  const body = JSON.stringify(message);
  process.stdout.write(`Content-Length: ${Buffer.byteLength(body, "utf8")}\r\n\r\n${body}`);
}

let buffer = Buffer.alloc(0);

process.stdin.on("data", (chunk: Buffer) => {
  buffer = Buffer.concat([buffer, chunk]);

  while (true) {
    const headerEnd = buffer.indexOf("\r\n\r\n");
    if (headerEnd === -1) return;

    const header = buffer.slice(0, headerEnd).toString("utf8");
    const lengthMatch = header.match(/Content-Length:\s*(\d+)/i);
    if (!lengthMatch) {
      buffer = buffer.slice(headerEnd + 4);
      continue;
    }

    const length = Number(lengthMatch[1]);
    const messageStart = headerEnd + 4;
    const messageEnd = messageStart + length;
    if (buffer.length < messageEnd) return;

    const body = buffer.slice(messageStart, messageEnd).toString("utf8");
    buffer = buffer.slice(messageEnd);
    const response = handle(JSON.parse(body) as JsonRpcRequest);
    if (response) {
      writeMessage(response);
    }
  }
});
