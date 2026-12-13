import { parseCreateCommand } from "@/features/workspace/create-command";
import {
  createLinkFile,
  type Entry,
  type LinkCommand,
  type LinkPick,
  type LinkPlan,
  parseLinkCommand,
  planLink,
} from "@/features/workspace/link-command";
import type { AppThunk } from "@/store";
import { createAtPath, planCreate } from "@/store/actions";
import type { FsNode, NodeType } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";

/**
 * The `:cmd` command of quick open — runs several commands in one line,
 * joined by `and`, left to right:
 *
 *     :cmd create money.json and link money.json with money.yml
 *
 * Each step may start with `:` (`and :link …`). A step sees what the steps
 * before it make, so a link can use a file created earlier in the line.
 * `and` splits only where a command follows, so `pros and cons.md` stays
 * one name. Supported steps: `create` and `link`; `create` takes a
 * comma list (`create a.md, a.json, a.yml`), one entry per name.
 */

export type ChainStep =
  | { kind: "create"; text: string; items: CreateItem[] }
  | { kind: "link"; text: string; cmd: LinkCommand }
  | { kind: "unknown"; text: string };

type CreateItem = { path: string; type: NodeType };

const COMMANDS = ["create", "link"] as const;
const SPLIT = new RegExp(`\\s+and\\s+(?=:?(?:${COMMANDS.join("|")})\\b)`, "i");

/** `cmd a and b` → its steps; null when it is not `cmd …`. */
export function parseChainCommand(term: string): ChainStep[] | null {
  const match = /^cmd(?:\s+([\s\S]*))?$/i.exec(term);
  if (!match) return null;
  const rest = (match[1] ?? "").trim();
  if (!rest) return [];
  return rest.split(SPLIT).map((raw): ChainStep => {
    const text = raw.trim().replace(/^:/, "");
    const names = parseCreateCommand(text);
    if (names !== null)
      return {
        kind: "create",
        text,
        items: names
          .split(",")
          .map((n) => n.trim())
          .filter(Boolean)
          .map((path) => ({
            path,
            type: path.endsWith("/") ? "folder" : "file",
          })),
      };
    const cmd = parseLinkCommand(text);
    if (cmd) return { kind: "link", text, cmd };
    return { kind: "unknown", text };
  });
}

export type StepPlan = {
  step: ChainStep;
  /** What the step does, e.g. `money.json → money.yml (new)`. */
  summary: string;
  error: string | null;
};

function entriesOf(nodes: Record<string, FsNode>): Entry[] {
  return Object.values(nodes).map((node) => ({
    node,
    path: getPath(nodes, node.id).join("/"),
  }));
}

/** The link's picks, or why it can't run yet. */
function linkPicks(plan: LinkPlan, cmd: LinkCommand) {
  if (plan.sourceError || !plan.source)
    return { error: plan.sourceError ?? "Pick a source file." };
  if (cmd.stage !== "target") return { error: "Add `with` and a target." };
  const bad = plan.targets.find((t) => t.kind === "error");
  if (bad?.kind === "error") return { error: `${bad.text}: ${bad.message}` };
  const picks = plan.targets.flatMap((t): LinkPick[] =>
    t.kind === "existing"
      ? [{ id: t.node.id }]
      : t.kind === "new"
        ? [{ name: t.name }]
        : [],
  );
  if (!picks.length) return { error: "Add at least one target." };
  return { source: plan.source, picks };
}

let pendingSeq = 0;
function pendingNode(
  name: string,
  type: NodeType,
  parentId: string | null,
): FsNode {
  return {
    id: `pending-${++pendingSeq}`,
    name,
    type,
    parentId,
    createdAt: 0,
    updatedAt: 0,
  };
}

/**
 * Checks every step against the workspace as the steps before it leave it:
 * created files and folders are added as stand-ins, so later steps find them.
 */
export function planChain(
  nodes: Record<string, FsNode>,
  baseId: string | null,
  steps: ChainStep[],
): StepPlan[] {
  const sim: Record<string, FsNode> = { ...nodes };
  const add = (node: FsNode) => {
    sim[node.id] = node;
    return node;
  };
  return steps.map((step): StepPlan => {
    if (step.kind === "unknown")
      return {
        step,
        summary: step.text,
        error: `Unknown command — use ${COMMANDS.join(" or ")}.`,
      };

    if (step.kind === "create") {
      if (!step.items.length)
        return { step, summary: "create", error: "Type a name to create." };
      // Each name is checked after the ones before it, so `a.md, a.md`
      // keeps the second as already there instead of failing.
      const parts: string[] = [];
      let where = "";
      for (const item of step.items) {
        const plan = planCreate(sim, baseId, item.path, item.type);
        if (plan.error)
          return {
            step,
            summary: item.path,
            error: `${item.path}: ${plan.error}`,
          };
        where ||= plan.location || "workspace root";
        if (plan.existingId) {
          parts.push(`${plan.name} (exists, kept)`);
          continue;
        }
        let parentId = plan.parentId;
        for (const folder of plan.folders)
          parentId = add(pendingNode(folder, "folder", parentId)).id;
        add(pendingNode(plan.name, item.type, parentId));
        parts.push(plan.name);
      }
      return { step, summary: `${parts.join(", ")} in ${where}`, error: null };
    }

    const plan = planLink(sim, entriesOf(sim), step.cmd);
    const result = linkPicks(plan, step.cmd);
    if ("error" in result)
      return { step, summary: step.text, error: result.error ?? null };
    const names = result.picks.map((p) =>
      "id" in p ? (sim[p.id]?.name ?? "?") : `${p.name} (new)`,
    );
    for (const p of result.picks)
      if ("name" in p) add(pendingNode(p.name, "file", result.source.parentId));
    const base = result.source.name.replace(/\.[^.]*$/, "") || "link";
    add(pendingNode(`${base}.link`, "file", result.source.parentId));
    return {
      step,
      summary: `${result.source.name} → ${names.join(", ")}`,
      error: null,
    };
  });
}

/**
 * Runs the steps in order, each re-checked against the workspace as it is
 * by then. Stops at the first step that can't run.
 */
export function runChain(
  baseId: string | null,
  steps: ChainStep[],
): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    for (const step of steps) {
      const { nodes } = getState().fs;
      if (step.kind === "create") {
        for (const item of step.items) {
          const plan = planCreate(
            getState().fs.nodes,
            baseId,
            item.path,
            item.type,
          );
          if (plan.error) return;
          if (plan.existingId) continue;
          dispatch(createAtPath(baseId, item.path, item.type));
        }
      } else if (step.kind === "link") {
        const plan = planLink(nodes, entriesOf(nodes), step.cmd);
        const result = linkPicks(plan, step.cmd);
        if ("error" in result) return;
        await dispatch(createLinkFile(result.source.id, result.picks));
      } else {
        return;
      }
    }
  };
}
