/** A workspace file attached to a planner item by stable id. */
export type FileAttachment = {
  fileId: string;
  /** Last known path, used if the file is moved to Trash or removed. */
  path: string;
};

/** Safely reads optional file references from a planner document. */
export function parseFileAttachments(value: unknown): FileAttachment[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set<string>();
  const attachments: FileAttachment[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const attachment = item as Record<string, unknown>;
    if (
      typeof attachment.fileId !== "string" ||
      !attachment.fileId ||
      typeof attachment.path !== "string" ||
      seen.has(attachment.fileId)
    )
      continue;
    seen.add(attachment.fileId);
    attachments.push({ fileId: attachment.fileId, path: attachment.path });
  }
  return attachments.length ? attachments : undefined;
}
