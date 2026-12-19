import * as React from "react";

import {
  AGENT_FILE_NAME,
  AGENT_STARTER,
  isAgentFileName,
} from "@/lib/agent-file";
import { addFileWithContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import { useFileEntries } from "@/features/editors/use-prompts";

/** An `agent.md` file of the workspace, with its current text. */
export type AgentChoice = { fileId: string; path: string; text: string };

const readAgent = (text: string) => [{ text }];

/**
 * Every `agent.md` in the workspace with its text (re-read when a file
 * changes, so a reply always sends the latest rules), and `create`, which
 * adds one at the root from the starter and opens it. `agents` is `null`
 * while the files are read.
 */
export function useAgentFiles() {
  const dispatch = useAppDispatch();
  const { entries } = useFileEntries(isAgentFileName, readAgent);
  const create = React.useCallback(
    () =>
      dispatch(addFileWithContent(AGENT_FILE_NAME, null, AGENT_STARTER)).then(
        (node) => node.id,
      ),
    [dispatch],
  );
  return { agents: entries as AgentChoice[] | null, create };
}
