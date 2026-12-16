/**
 * Every Mermaid diagram type Bento's Mermaid (12.3) draws, with what the AI
 * features need to know about it: the header words that start it, the
 * syntax card that teaches it (`src/system-prompts/mermaid/syntax/<id>.md`)
 * and the words people use when they describe one.
 *
 * Plain data and string work only — no Mermaid import — so the chat's
 * prompt builder can use it without loading Mermaid.
 */

export type MermaidType = {
  /** Card id: `src/system-prompts/mermaid/syntax/<id>.md`. */
  id: string;
  label: string;
  /** First line of a new diagram of this type. */
  header: string;
  /** Every first word that starts this type, lower case. */
  headers: readonly string[];
  /** Words and phrases that point at this type in a request, lower case. */
  keywords: readonly string[];
  /** Offered first in the type picker. */
  common?: boolean;
};

export const MERMAID_TYPES: readonly MermaidType[] = [
  {
    id: "flowchart",
    label: "Flowchart",
    header: "flowchart TD",
    headers: ["flowchart", "graph", "flowchart-elk", "flowchart-v2"],
    keywords: [
      "flowchart",
      "flow chart",
      "flow",
      "process",
      "steps",
      "workflow",
      "decision",
      "pipeline",
      "algorithm",
      "logic",
    ],
    common: true,
  },
  {
    id: "sequence",
    label: "Sequence",
    header: "sequenceDiagram",
    headers: ["sequencediagram"],
    keywords: [
      "sequence",
      "request",
      "response",
      "api call",
      "handshake",
      "message",
      "interaction",
      "between",
      "calls",
      "oauth",
      "login",
      "auth flow",
      "who calls whom",
    ],
    common: true,
  },
  {
    id: "class",
    label: "Class",
    header: "classDiagram",
    headers: ["classdiagram", "classdiagram-v2"],
    keywords: [
      "class diagram",
      "classes",
      "class",
      "inheritance",
      "interface",
      "uml",
      "object model",
      "methods",
      "extends",
    ],
    common: true,
  },
  {
    id: "state",
    label: "State",
    header: "stateDiagram-v2",
    headers: ["statediagram-v2", "statediagram"],
    keywords: [
      "state",
      "states",
      "state machine",
      "lifecycle",
      "transition",
      "status",
      "statuses",
      "fsm",
    ],
    common: true,
  },
  {
    id: "er",
    label: "Entity relationship",
    header: "erDiagram",
    headers: ["erdiagram"],
    keywords: [
      "erd",
      "er diagram",
      "entity",
      "entities",
      "database",
      "tables",
      "schema",
      "foreign key",
      "relationship",
      "data model",
      "primary key",
    ],
    common: true,
  },
  {
    id: "gantt",
    label: "Gantt",
    header: "gantt",
    headers: ["gantt"],
    keywords: [
      "gantt",
      "schedule",
      "project plan",
      "plan",
      "roadmap",
      "milestone",
      "deadline",
      "sprint",
      "weeks",
      "tasks",
    ],
    common: true,
  },
  {
    id: "mindmap",
    label: "Mind map",
    header: "mindmap",
    headers: ["mindmap"],
    keywords: [
      "mind map",
      "mindmap",
      "brainstorm",
      "ideas",
      "topics",
      "branches",
      "concepts",
      "overview of",
    ],
    common: true,
  },
  {
    id: "timeline",
    label: "Timeline",
    header: "timeline",
    headers: ["timeline"],
    keywords: [
      "timeline",
      "history",
      "chronology",
      "years",
      "eras",
      "evolution",
      "over time",
    ],
    common: true,
  },
  {
    id: "journey",
    label: "User journey",
    header: "journey",
    headers: ["journey"],
    keywords: [
      "user journey",
      "journey",
      "customer experience",
      "touchpoints",
      "satisfaction",
      "experience map",
      "customer journey",
      "pain points",
    ],
  },
  {
    id: "pie",
    label: "Pie chart",
    header: "pie",
    headers: ["pie"],
    keywords: [
      "pie",
      "share",
      "percentage",
      "breakdown",
      "proportion",
      "split",
    ],
  },
  {
    id: "quadrant",
    label: "Quadrant chart",
    header: "quadrantChart",
    headers: ["quadrantchart"],
    keywords: [
      "quadrant",
      "2x2",
      "matrix",
      "effort vs impact",
      "impact",
      "prioritization",
      "eisenhower",
      "priority matrix",
    ],
  },
  {
    id: "requirement",
    label: "Requirement",
    header: "requirementDiagram",
    headers: ["requirementdiagram"],
    keywords: [
      "requirement",
      "requirements",
      "traceability",
      "verify",
      "satisfies",
      "sysml",
      "compliance",
    ],
  },
  {
    id: "gitgraph",
    label: "Git graph",
    header: "gitGraph",
    headers: ["gitgraph"],
    keywords: [
      "git",
      "branch",
      "branches",
      "merge",
      "commit",
      "branching strategy",
      "gitflow",
      "release branch",
    ],
  },
  {
    id: "c4",
    label: "C4 architecture",
    header: "C4Context",
    headers: [
      "c4context",
      "c4container",
      "c4component",
      "c4dynamic",
      "c4deployment",
    ],
    keywords: [
      "c4",
      "system context",
      "containers",
      "software architecture",
      "context diagram",
      "deployment",
    ],
  },
  {
    id: "sankey",
    label: "Sankey",
    header: "sankey",
    headers: ["sankey", "sankey-beta"],
    keywords: [
      "sankey",
      "flows of",
      "energy flow",
      "budget flow",
      "money flow",
      "traffic flow",
    ],
  },
  {
    id: "xychart",
    label: "XY chart",
    header: "xychart",
    headers: ["xychart", "xychart-beta"],
    keywords: [
      "bar chart",
      "line chart",
      "xy chart",
      "graph of",
      "revenue",
      "sales",
      "per month",
      "trend",
    ],
  },
  {
    id: "block",
    label: "Block",
    header: "block",
    headers: ["block", "block-beta"],
    keywords: ["block diagram", "blocks", "grid of", "columns"],
  },
  {
    id: "packet",
    label: "Packet",
    header: "packet",
    headers: ["packet", "packet-beta"],
    keywords: [
      "packet",
      "bits",
      "protocol",
      "tcp",
      "bit layout",
      "header format",
    ],
  },
  {
    id: "kanban",
    label: "Kanban",
    header: "kanban",
    headers: ["kanban"],
    keywords: ["kanban", "board", "todo", "to do", "in progress", "backlog"],
  },
  {
    id: "architecture",
    label: "Architecture",
    header: "architecture-beta",
    headers: ["architecture-beta"],
    keywords: [
      "architecture",
      "cloud",
      "infrastructure",
      "services",
      "aws",
      "servers",
      "deployment diagram",
      "vpc",
    ],
  },
  {
    id: "radar",
    label: "Radar",
    header: "radar-beta",
    headers: ["radar-beta"],
    keywords: ["radar", "spider", "skills", "compare scores", "ratings"],
  },
  {
    id: "treemap",
    label: "Treemap",
    header: "treemap",
    headers: ["treemap", "treemap-beta"],
    keywords: [
      "treemap",
      "hierarchy sizes",
      "disk usage",
      "nested sizes",
      "part of whole",
    ],
  },
  {
    id: "ishikawa",
    label: "Fishbone",
    header: "ishikawa",
    headers: ["ishikawa", "ishikawa-beta"],
    keywords: [
      "fishbone",
      "ishikawa",
      "root cause",
      "cause and effect",
      "causes",
      "contributing factors",
    ],
  },
  {
    id: "usecase",
    label: "Use case",
    header: "usecase-beta",
    headers: ["usecase-beta"],
    keywords: ["use case", "use-case", "actors", "actor", "system boundary"],
  },
  {
    id: "swimlane",
    label: "Swimlane",
    header: "swimlane-beta LR",
    headers: ["swimlane-beta"],
    keywords: [
      "swimlane",
      "swim lane",
      "lanes",
      "departments",
      "who does what",
      "handoff",
      "cross-functional",
    ],
  },
  {
    id: "agentflow",
    label: "Agent flow",
    header: "agentflow-beta",
    headers: ["agentflow-beta"],
    keywords: [
      "agent",
      "agents",
      "llm",
      "ai agent",
      "tool call",
      "agentic",
      "multi-agent",
      "rag",
      "mcp",
      "prompt chain",
    ],
  },
  {
    id: "eventmodeling",
    label: "Event modeling",
    header: "eventmodeling",
    headers: ["eventmodeling"],
    keywords: [
      "event modeling",
      "event model",
      "event sourcing",
      "commands",
      "read model",
      "events",
      "cqrs",
      "domain events",
    ],
  },
  {
    id: "cynefin",
    label: "Cynefin",
    header: "cynefin-beta",
    headers: ["cynefin-beta"],
    keywords: ["cynefin", "sense-making", "disorder", "decision domains"],
  },
  {
    id: "venn",
    label: "Venn",
    header: "venn-beta",
    headers: ["venn-beta"],
    keywords: ["venn", "overlap", "intersection", "in common", "sets"],
  },
  {
    id: "wardley",
    label: "Wardley map",
    header: "wardley-beta",
    headers: ["wardley-beta"],
    keywords: ["wardley", "value chain", "commodity", "strategy map"],
  },
  {
    id: "treeview",
    label: "File tree",
    header: "treeView-beta",
    headers: ["treeview-beta"],
    keywords: [
      "file tree",
      "folder structure",
      "directory",
      "project structure",
      "folders",
    ],
  },
  {
    id: "railroad",
    label: "Railroad",
    header: "railroad-beta",
    headers: [
      "railroad-beta",
      "railroad-ebnf-beta",
      "railroad-abnf-beta",
      "railroad-peg-beta",
    ],
    keywords: ["railroad", "syntax diagram", "grammar", "ebnf", "bnf", "peg"],
  },
];

const BY_ID = new Map(MERMAID_TYPES.map((t) => [t.id, t]));
const BY_HEADER = new Map(
  MERMAID_TYPES.flatMap((t) => t.headers.map((h) => [h, t] as const)),
);

export const FLOWCHART = BY_ID.get("flowchart")!;

export function mermaidTypeById(id: string | null | undefined) {
  return id ? BY_ID.get(id) : undefined;
}

/**
 * The diagram's lines as Mermaid's parser counts them: frontmatter and
 * `%%` lines (comments, `%%{init}%%` directives) taken out. Each entry is
 * the line's number in `source` (1-based), so a parser's "line N" maps back.
 */
function parsedLines(source: string) {
  const lines = source.split(/\r?\n/);
  const kept: { line: number; text: string }[] = [];
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  if (lines[i]?.trim() === "---") {
    i++;
    while (i < lines.length && lines[i].trim() !== "---") i++;
    i++;
  }
  for (; i < lines.length; i++) {
    if (/^\s*%%/.test(lines[i])) continue;
    // Mermaid trims the text, so the header is its line 1.
    if (!kept.length && !lines[i].trim()) continue;
    kept.push({ line: i + 1, text: lines[i] });
  }
  return kept;
}

/** Type of a diagram from its header line; `undefined` when unknown. */
export function detectMermaidType(source: string): MermaidType | undefined {
  const header = parsedLines(source)[0]?.text.trim();
  if (!header) return undefined;
  const word = header.split(/[\s:{;]/)[0].toLowerCase();
  return BY_HEADER.get(word);
}

/** Whether `phrase` appears in `text` as whole words. */
function wordIn(text: string, phrase: string) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`).test(text);
}

/**
 * The type a request most likely wants, from the words in it (the type's
 * own name scores highest). Flowchart when nothing matches: it fits most
 * "draw this" requests.
 */
export function guessMermaidType(request: string): MermaidType {
  const text = request.toLowerCase().replace(/\s+/g, " ");
  let best = FLOWCHART;
  let bestScore = 0;
  for (const type of MERMAID_TYPES) {
    let score = 0;
    for (const keyword of type.keywords) {
      if (!wordIn(text, keyword)) continue;
      // Longer phrases are surer signs than one short word.
      score += keyword.includes(" ") ? 3 : 2;
    }
    if (wordIn(text, type.label.toLowerCase())) score += 4;
    if (score > bestScore) {
      best = type;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Mermaid source out of a model's reply: the first fenced block when there
 * is one, else the reply from its first header (or frontmatter) line on.
 */
export function extractMermaid(reply: string) {
  const fence = reply.match(
    /```[ \t]*(?:mermaid|mmd)?[^\n]*\n([\s\S]*?)(?:\n```|$)/i,
  );
  let source = fence ? fence[1] : reply;
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => {
    const t = line.trim();
    return (
      t === "---" ||
      t.startsWith("%%") ||
      BY_HEADER.has(t.split(/[\s:{;]/)[0].toLowerCase())
    );
  });
  if (start > 0) source = lines.slice(start).join("\n");
  return `${source.replace(/^\s*\n/, "").trimEnd()}\n`;
}

/**
 * A Mermaid parse error made short enough to send back to a model or show
 * in a status line: no caret drawing, the "Expecting" list cut to a few
 * tokens. `line` is the source line the error points at, when known.
 */
export function describeMermaidError(source: string, message: string) {
  const parts = message
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^[-^~.\s]+$/.test(l) && !l.startsWith("..."));
  let text = parts.join(" ").replace(/\s+/g, " ");
  text = text.replace(
    /Expecting ((?:'[^']*',\s*){3})(?:'[^']*',\s*)+/,
    "Expecting $1… ",
  );
  if (text.length > 280) text = `${text.slice(0, 280)}…`;
  const at = message.match(/line (\d+)/i);
  let line: { number: number; text: string } | undefined;
  if (at) {
    const lines = parsedLines(source);
    const hit = lines[Number(at[1]) - 1];
    if (hit) line = { number: hit.line, text: hit.text };
  }
  return { text, line };
}
