export type CandidateCategory =
  | "stable_user_preference"
  | "architecture_principle"
  | "feature_specific_context"
  | "domain_architecture"
  | "planned_future_system"
  | "major_decision"
  | "lifecycle_flow"
  | "reusable_ai_instruction"
  | "session_summary"
  | "unresolved_question"
  | "old_behavior";

export interface KnowledgeCandidate {
  category: CandidateCategory;
  text: string;
  reason: string;
  confidence: number;
}

export interface ClassifiedConversation {
  candidates: KnowledgeCandidate[];
  summary: string;
}

const routeRules: Array<{ pattern: RegExp; target: string }> = [
  { pattern: /\b(notification|notifications)\b/i, target: "domains/flutter/notification_architecture.md" },
  { pattern: /\b(cache|caching|invalidation)\b/i, target: "domains/flutter/cache_architecture.md" },
  { pattern: /\b(media|upload|playback|image|video)\b/i, target: "domains/flutter/media_architecture.md" },
  { pattern: /\b(route|routing|navigation|deeplink|deep link)\b/i, target: "domains/flutter/routing_architecture.md" },
  { pattern: /\b(flutter|mobile|widget|provider|bloc|riverpod)\b/i, target: "domains/flutter/platform_architecture.md" },
  { pattern: /\b(rbac|permission|permissions|role|roles|authorization)\b/i, target: "domains/backend/rbac_permissions.md" },
  { pattern: /\b(security|auth|authentication|csrf|secret|secrets)\b/i, target: "domains/backend/security_architecture.md" },
  { pattern: /\b(bff|backend for frontend)\b/i, target: "domains/backend/bff_strategy.md" },
  { pattern: /\b(realtime|websocket|websockets|sse|subscription|event)\b/i, target: "domains/backend/realtime_architecture.md" },
  { pattern: /\b(api|contract|contracts|endpoint|database|backend)\b/i, target: "domains/backend/api_contracts.md" },
  { pattern: /\b(admin|dashboard)\b/i, target: "domains/web/admin_panel_architecture.md" },
  { pattern: /\b(ssr|csr|rendering|hydration)\b/i, target: "domains/web/ssr_csr_strategy.md" },
  { pattern: /\b(session|cookie)\b/i, target: "domains/web/auth_session.md" },
  { pattern: /\b(web|frontend)\b/i, target: "domains/web/frontend_architecture.md" },
  { pattern: /\b(prompt|chatgpt|claude|cursor|codegen)\b/i, target: "prompts/chatgpt_project_instructions.md" },
  { pattern: /\b(agent|mcp|context pack|retrieval)\b/i, target: "domains/ai/agent_workflows.md" }
];

const rules: Array<{
  category: CandidateCategory;
  reason: string;
  confidence: number;
  pattern: RegExp;
}> = [
  {
    category: "stable_user_preference",
    reason: "Contains preference language that should survive across sessions.",
    confidence: 0.8,
    pattern: /\b(prefer|preference|always|never|should not|do not|must not|approval|approve)\b/i
  },
  {
    category: "architecture_principle",
    reason: "States an architecture principle or source-of-truth rule.",
    confidence: 0.85,
    pattern: /\b(architecture principle|source of truth|portable|versioned|git|markdown|derived index|local-first|repo-first)\b/i
  },
  {
    category: "feature_specific_context",
    reason: "Describes project or feature behavior.",
    confidence: 0.65,
    pattern: /\b(project|product|feature|screen|workflow|api|ui|client|admin)\b/i
  },
  {
    category: "domain_architecture",
    reason: "Mentions a technical domain that should live under domains/.",
    confidence: 0.7,
    pattern: /\b(flutter|backend|frontend|web|ai|cache|notification|security|rbac|realtime|routing|auth)\b/i
  },
  {
    category: "planned_future_system",
    reason: "Describes future implementation work.",
    confidence: 0.75,
    pattern: /\b(plan|planned|future|implement|build|phase|roadmap|desired state|not implemented)\b/i
  },
  {
    category: "major_decision",
    reason: "Uses decision language that may require an ADR.",
    confidence: 0.75,
    pattern: /\b(decision|decide|adr|accepted|irreversible|tradeoff|consequence)\b/i
  },
  {
    category: "lifecycle_flow",
    reason: "Mentions state, flow, or lifecycle behavior.",
    confidence: 0.75,
    pattern: /\b(state diagram|state machine|lifecycle|flow|transition|mermaid)\b/i
  },
  {
    category: "reusable_ai_instruction",
    reason: "Mentions a reusable prompt or agent instruction.",
    confidence: 0.8,
    pattern: /\b(prompt|claude|chatgpt|cursor|codegen|assistant instruction|ai should|agent should)\b/i
  },
  {
    category: "unresolved_question",
    reason: "Contains unresolved question or TODO language.",
    confidence: 0.7,
    pattern: /\b(unresolved|open question|question|todo|tbd|unknown)\b/i
  },
  {
    category: "old_behavior",
    reason: "Mentions legacy or preserved behavior.",
    confidence: 0.75,
    pattern: /\b(old behavior|legacy|preserve|must be preserved|backwards compatible|migration)\b/i
  }
];

function splitCandidateBlocks(text: string): string[] {
  return text
    .split(/\r?\n+/)
    .map((line) => line.trim().replace(/^[-*]\s+/, "").replace(/^#+\s+/, ""))
    .filter((line) => line.length > 12)
    .slice(0, 200);
}

function cleanCandidateText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function classifyConversation(text: string): ClassifiedConversation {
  const blocks = splitCandidateBlocks(text);
  const seen = new Set<string>();
  const candidates: KnowledgeCandidate[] = [];

  for (const block of blocks) {
    const clean = cleanCandidateText(block);
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;

    for (const rule of rules) {
      if (rule.pattern.test(clean)) {
        candidates.push({
          category: rule.category,
          text: clean,
          reason: rule.reason,
          confidence: rule.confidence
        });
      }
    }

    seen.add(key);
  }

  const summarySource = blocks.slice(0, 8).map(cleanCandidateText);
  const summary = summarySource.length
    ? summarySource.join(" ")
    : "Conversation was ingested, but no high-confidence durable context candidates were detected.";

  if (candidates.length === 0 && summarySource.length > 0) {
    candidates.push({
      category: "session_summary",
      text: summarySource.join(" "),
      reason: "Fallback session summary for a conversation with no strong classifier hits.",
      confidence: 0.4
    });
  }

  return {
    candidates,
    summary
  };
}

export function targetForCategory(category: CandidateCategory, text = ""): string {
  switch (category) {
    case "stable_user_preference":
      return "memory/user_preferences.md";
    case "architecture_principle":
      return "memory/architecture_principles.md";
    case "feature_specific_context":
      return "projects/social_app/product_context.md";
    case "domain_architecture":
      for (const rule of routeRules) {
        if (rule.pattern.test(text)) {
          return rule.target;
        }
      }
      return "domains/ai/ai_context_strategy.md";
    case "planned_future_system":
      return "implementation_plans/";
    case "major_decision":
      return "adr/";
    case "lifecycle_flow":
      return "state_diagrams/";
    case "reusable_ai_instruction":
      return "prompts/chatgpt_project_instructions.md";
    case "old_behavior":
      return "projects/social_app/old_app_behavior.md";
    case "unresolved_question":
    case "session_summary":
    default:
      return "conversation_summaries/";
  }
}

export function targetForCandidate(candidate: KnowledgeCandidate): string {
  return targetForCategory(candidate.category, candidate.text);
}
