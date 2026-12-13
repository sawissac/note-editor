/**
 * File templates: reusable starter files. A few are built in; the user's
 * own are saved from any file ("Save as template") and kept in the `meta`
 * store under {@link TEMPLATES_KEY} — content as stored (text or bytes),
 * so any file type can be a template.
 *
 * Text templates may hold placeholders, filled when a file is made:
 * `{{title}}` (the new file's name without extension), `{{date}}`
 * (2026-12-12), `{{time}}` (14:05), `{{weekday}}` (Saturday).
 */
import { format } from "date-fns";

import { baseNameLength, extensionOf } from "@/lib/file-types";
import { type FileContent, storage } from "@/lib/storage";
import type { AppThunk } from "@/store";
import { addFileWithContent } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";

export const TEMPLATES_KEY = "templates";

export type Template = {
  id: string;
  name: string;
  /** One line under the name. */
  description: string;
  /** Extension of files made from it, without the dot. */
  ext: string;
  content: FileContent;
  builtin: boolean;
  createdAt: number;
};

type StoredTemplate = Omit<Template, "builtin">;

const md = (lines: string[]) => `${lines.join("\n")}\n`;

export const BUILTIN_TEMPLATES: Template[] = [
  {
    id: "builtin:meeting",
    name: "Meeting notes",
    description: "Attendees, agenda, decisions and action items",
    ext: "md",
    builtin: true,
    createdAt: 0,
    content: md([
      "# {{title}}",
      "",
      "**Date:** {{date}} {{time}}",
      "**Attendees:** ",
      "",
      "## Agenda",
      "",
      "1. ",
      "",
      "## Notes",
      "",
      "## Decisions",
      "",
      "- ",
      "",
      "## Action items",
      "",
      "- [ ] Owner — task — due date",
    ]),
  },
  {
    id: "builtin:journal",
    name: "Daily journal",
    description: "Today's focus, notes and a short review",
    ext: "md",
    builtin: true,
    createdAt: 0,
    content: md([
      "# {{weekday}}, {{date}}",
      "",
      "## Top three",
      "",
      "- [ ] ",
      "- [ ] ",
      "- [ ] ",
      "",
      "## Notes",
      "",
      "## What went well",
      "",
      "## What to change tomorrow",
    ]),
  },
  {
    id: "builtin:brief",
    name: "Project brief",
    description: "Problem, goals, scope, milestones and risks",
    ext: "md",
    builtin: true,
    createdAt: 0,
    content: md([
      "# {{title}}",
      "",
      "_Drafted {{date}}_",
      "",
      "## Problem",
      "",
      "## Goals",
      "",
      "- ",
      "",
      "## Out of scope",
      "",
      "## Milestones",
      "",
      "| Milestone | Date | Owner |",
      "| --- | --- | --- |",
      "|  |  |  |",
      "",
      "## Risks",
      "",
      "- ",
    ]),
  },
  {
    id: "builtin:decision",
    name: "Decision record",
    description: "Context, options considered and the decision",
    ext: "md",
    builtin: true,
    createdAt: 0,
    content: md([
      "# {{title}}",
      "",
      "**Status:** Proposed · **Date:** {{date}}",
      "",
      "## Context",
      "",
      "## Options",
      "",
      "1. ",
      "2. ",
      "",
      "## Decision",
      "",
      "## Consequences",
    ]),
  },
  {
    id: "builtin:reading",
    name: "Reading list",
    description: "Title, author, status and rating as a table",
    ext: "csv",
    builtin: true,
    createdAt: 0,
    content: "Title,Author,Status,Rating,Added\n,,To read,,{{date}}\n",
  },
  {
    id: "builtin:flowchart",
    name: "Flowchart",
    description: "A small Mermaid flowchart to start from",
    ext: "mermaid",
    builtin: true,
    createdAt: 0,
    content: md([
      "flowchart TD",
      "  start([Start]) --> step[Do the thing]",
      "  step --> check{Done?}",
      "  check -- yes --> finish([Finish])",
      "  check -- no --> step",
    ]),
  },
  {
    id: "builtin:config",
    name: "Config",
    description: "A JSON settings file with a name and version",
    ext: "json",
    builtin: true,
    createdAt: 0,
    content: `${JSON.stringify(
      {
        name: "{{title}}",
        version: "1.0.0",
        created: "{{date}}",
        settings: {},
      },
      null,
      2,
    )}\n`,
  },
];

/** The user's saved templates, newest first. */
export async function listUserTemplates(): Promise<Template[]> {
  const saved = await storage
    .getMeta<StoredTemplate[]>(TEMPLATES_KEY)
    .catch(() => null);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((t) => t && typeof t.id === "string" && t.content != null)
    .map((t) => ({ ...t, builtin: false }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

async function writeUserTemplates(list: Template[]) {
  const stored: StoredTemplate[] = list.map(({ builtin: _b, ...rest }) => {
    void _b;
    return rest;
  });
  await storage.setMeta(TEMPLATES_KEY, stored);
}

/** Saves `file`'s current content as a new template named `name`. */
export async function saveTemplateFromFile(
  file: FsNode,
  name: string,
  description = "",
): Promise<Template> {
  const content = (await storage.getContent(file.id)) ?? "";
  const template: Template = {
    id: crypto.randomUUID(),
    name: name.trim() || file.name,
    description: description.trim() || `From ${file.name}`,
    ext: extensionOf(file.name) || "md",
    content,
    builtin: false,
    createdAt: Date.now(),
  };
  await writeUserTemplates([template, ...(await listUserTemplates())]);
  return template;
}

export async function deleteUserTemplate(id: string) {
  await writeUserTemplates(
    (await listUserTemplates()).filter((t) => t.id !== id),
  );
}

/** Fills the placeholders of a text template. */
export function fillPlaceholders(
  text: string,
  title: string,
  now = new Date(),
) {
  return text
    .replaceAll("{{title}}", title)
    .replaceAll("{{date}}", format(now, "yyyy-MM-dd"))
    .replaceAll("{{time}}", format(now, "HH:mm"))
    .replaceAll("{{weekday}}", format(now, "EEEE"));
}

/** `notes` + md → `notes.md`; a name that already ends in `.md` stays. */
export function templateFileName(rawName: string, ext: string) {
  const name = rawName.trim();
  return extensionOf(name) === ext.toLowerCase() ? name : `${name}.${ext}`;
}

/** Why a typed name can't be used, or null. */
export function templateNameError(rawName: string) {
  const name = rawName.trim();
  if (!name) return "A name is required.";
  if (/[\\/:*?"<>|]/.test(name))
    return 'Names cannot contain \\ / : * ? " < > |';
  if (name === "." || name === "..") return "That name is reserved.";
  return null;
}

/**
 * Makes a new file from `template` in `parentId` (a free name is found if
 * this one is taken) and opens it. Bytes are copied, so the template
 * never changes.
 */
export function createFromTemplate(
  template: Template,
  rawName: string,
  parentId: string | null,
): AppThunk<Promise<FsNode>> {
  return (dispatch) => {
    const name = templateFileName(rawName, template.ext);
    const title = name.slice(0, baseNameLength(name));
    const content: FileContent =
      typeof template.content === "string"
        ? fillPlaceholders(template.content, title)
        : template.content.slice(0);
    return dispatch(addFileWithContent(name, parentId, content));
  };
}
