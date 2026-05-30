import { z } from "zod";
import {
  documentStatuses,
  documentTypes,
  requiredOwner,
  requiredSource,
  type BrainFrontmatter
} from "./types.js";

const listSchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") {
    return [];
  }

  if (Array.isArray(value)) {
    return value.map(String);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return value;
}, z.array(z.string()));

const dateStringSchema = z.preprocess((value) => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  return value;
}, z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

export const frontmatterSchema = z
  .object({
    id: z.string().min(1),
    type: z.enum(documentTypes),
    status: z.enum(documentStatuses),
    owner: z.literal(requiredOwner),
    github_owner: z.literal(requiredOwner),
    source: z.literal(requiredSource),
    domain: listSchema.default([]),
    tags: listSchema.default([]),
    related: listSchema.default([]),
    depends_on: listSchema.default([]),
    supersedes: listSchema.default([]),
    last_reviewed: dateStringSchema
  })
  .passthrough();

export function parseFrontmatter(data: unknown): BrainFrontmatter {
  return frontmatterSchema.parse(data) as BrainFrontmatter;
}
