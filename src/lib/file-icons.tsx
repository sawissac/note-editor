import {
  IconWaveSine,
  IconBinaryTree,
  IconChartBar,
  IconBookmarks,
  IconBraces,
  IconPresentation,
  IconPrompt,
  IconInfoHexagon,
  IconCalendarEvent,
  IconBrandTypescript,
  IconDatabase,
  IconDevices,
  IconDice5,
  IconFileCode,
  IconKey,
  IconLockAccess,
  IconLayoutKanban,
  IconAlarm,
  IconMessageChatbot,
  IconPhoto,
  IconQrcode,
  IconColorSwatch,
  IconPalette,
  IconRegex,
  IconSettings,
  IconFileSpreadsheet,
  IconFileText,
  IconHistory,
  IconCloud,
  IconFileTypeCsv,
  IconFileTypeDocx,
  IconFileTypePdf,
  IconFolder,
  IconKeyboard,
  IconFolderOpen,
  IconGitCompare,
  IconWand,
  IconMarkdown,
  IconMathFunction,
  IconSchema,
  IconScissors,
  IconChalkboard,
  IconLayoutCollage,
  IconSitemap,
  type Icon,
} from "@tabler/icons-react";

import { type FileKind, kindOf } from "@/lib/file-types";

const KIND_ICON: Record<FileKind, Icon> = {
  markdown: IconMarkdown,
  csv: IconFileTypeCsv,
  pdf: IconFileTypePdf,
  chunkpdf: IconScissors,
  docx: IconFileTypeDocx,
  xlsx: IconFileSpreadsheet,
  schema: IconSchema,
  mermaid: IconSitemap,
  calendar: IconCalendarEvent,
  kanban: IconLayoutKanban,
  json: IconBraces,
  yaml: IconFileCode,
  toml: IconSettings,
  sql: IconDatabase,
  tsp: IconBrandTypescript,
  env: IconKey,
  apikeys: IconLockAccess,
  prompt: IconPrompt,
  regex: IconRegex,
  math: IconMathFunction,
  diff: IconGitCompare,
  link: IconWand,
  logger: IconHistory,
  storage: IconCloud,
  qr: IconQrcode,
  color: IconColorSwatch,
  theme: IconPalette,
  timer: IconAlarm,
  random: IconDice5,
  bookmark: IconBookmarks,
  pptx: IconPresentation,
  chat: IconMessageChatbot,
  canvas: IconChalkboard,
  moodboard: IconLayoutCollage,
  prompter: IconPrompt,
  responsive: IconDevices,
  chart: IconChartBar,
  appinfo: IconInfoHexagon,
  appstate: IconBinaryTree,
  keymap: IconKeyboard,
  image: IconPhoto,
  audio: IconWaveSine,
  text: IconFileText,
};

/**
 * One colour per file type — the "mixed" half of the light theme: the
 * surfaces stay neutral, so these are what tell files apart at a glance.
 * Hues follow each format's usual association (Word blue, Excel green,
 * PDF red) and are 600-weight so they hold contrast on white and grey.
 */
const KIND_TONE: Record<FileKind, string> = {
  markdown: "text-sky-600",
  csv: "text-teal-600",
  pdf: "text-red-600",
  chunkpdf: "text-red-700",
  docx: "text-blue-600",
  xlsx: "text-green-600",
  schema: "text-amber-600",
  mermaid: "text-fuchsia-600",
  calendar: "text-red-500",
  kanban: "text-violet-600",
  json: "text-yellow-600",
  yaml: "text-rose-600",
  toml: "text-orange-600",
  sql: "text-cyan-600",
  tsp: "text-blue-600",
  env: "text-lime-600",
  apikeys: "text-indigo-600",
  prompt: "text-pink-600",
  regex: "text-violet-600",
  math: "text-sky-500",
  diff: "text-emerald-600",
  link: "text-fuchsia-600",
  logger: "text-slate-600",
  storage: "text-cyan-500",
  qr: "text-zinc-700",
  color: "text-rose-500",
  theme: "text-teal-700",
  timer: "text-orange-500",
  random: "text-amber-500",
  bookmark: "text-blue-500",
  pptx: "text-orange-700",
  chat: "text-purple-600",
  canvas: "text-indigo-500",
  moodboard: "text-rose-700",
  prompter: "text-violet-700",
  responsive: "text-lime-700",
  chart: "text-cyan-700",
  appinfo: "text-sky-700",
  appstate: "text-emerald-700",
  keymap: "text-slate-700",
  image: "text-pink-600",
  audio: "text-purple-500",
  text: "text-slate-500",
};

export function FileIcon({
  name,
  className,
  unsized = false,
  plain = false,
}: {
  name: string;
  className?: string;
  /** Skip the default `size-4`, so the caller's CSS sets the size. */
  unsized?: boolean;
  /**
   * Skip the per-kind colour: the glyph draws in `currentColor`, so the
   * caller's CSS sets it (single-hue surfaces such as the /welcome page).
   */
  plain?: boolean;
}) {
  const kind = kindOf(name);
  const Glyph = KIND_ICON[kind];
  const tone = plain ? "" : `${KIND_TONE[kind]} `;
  return (
    <Glyph
      aria-hidden
      className={`${unsized ? "" : "size-4 "}shrink-0 ${tone}${className ?? ""}`}
    />
  );
}

export function FolderIcon({ open }: { open: boolean }) {
  const Glyph = open ? IconFolderOpen : IconFolder;
  return <Glyph aria-hidden className="text-app-warn size-4 shrink-0" />;
}
