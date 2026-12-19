import {
  IconCheck,
  IconChevronDown,
  IconPencil,
  IconPlus,
  IconSettings,
  IconSparkles,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { type ChatProvider, PROVIDERS } from "@/lib/chat-doc";
import { cn } from "@/lib/cn";
import type { AgentChoice } from "@/features/editors/use-agent-files";

/** Short label of an agent file: its folder, or "Workspace" at the root. */
function agentLabel(path: string) {
  const parts = path.split("/");
  return parts.length > 1 ? (parts.at(-2) ?? path) : "Workspace";
}

export type KeyChoice = { fileId: string; name: string; path: string };
const keyId = (k: { fileId: string; name: string }) => `${k.fileId}/${k.name}`;

/**
 * Everything a chat is set up with, behind one file-bar button that reads
 * `Provider · model`. The popover has two panes — provider, API key and
 * agent (an `agent.md` file whose rules the chat follows) as radio lists on
 * the left, the searchable model list on the right — over a slim footer
 * with the temperature.
 *
 * Styles: BEM block `chat-setup` (`src/styles/chat-pane.css`).
 *
 * @param props.provider - Current provider.
 * @param props.keys - Keys found for that provider; `null` while reading.
 * @param props.keyValue - The chosen key, if any.
 * @param props.model - Current model id (any id may be typed).
 * @param props.models - Listed model ids, as suggestions.
 * @param props.modelsLoading - The model list is being fetched.
 * @param props.agents - The workspace's `agent.md` files; `null` while read.
 * @param props.agentId - File id of the picked agent, if any.
 * @param props.temperature - Sampling temperature, 0–2.
 * @param props.busy - A reply is streaming: provider and key are locked.
 * @param props.onProvider - Provider picked.
 * @param props.onKey - Key picked.
 * @param props.onManageKeys - Open (or create) the key file.
 * @param props.onModel - Model picked or typed.
 * @param props.onAgent - Agent picked (a file id), or `null` for none.
 * @param props.onOpenAgent - Open an `agent.md` to edit it.
 * @param props.onNewAgent - Create `agent.md` at the root (offered while
 *   the workspace has none).
 * @param props.onTemperature - Temperature moved.
 *
 * Test ids: `chat-setup-trigger`, `chat-setup-content`,
 * `chat-setup-provider-<value>-item`, `chat-setup-key-<fileId>-<name>-item`,
 * `chat-setup-manage-keys-button`, `chat-setup-model-search-input`,
 * `chat-setup-model-list`, `chat-setup-model-custom-item`,
 * `chat-setup-agent-none-item`, `chat-setup-agent-<fileId>-item`,
 * `chat-setup-agent-<fileId>-edit-button`, `chat-setup-agent-new-button`,
 * `chat-setup-temperature-input`.
 */
export function ChatSetup({
  provider,
  keys,
  keyValue,
  model,
  models,
  modelsLoading,
  agents,
  agentId,
  temperature,
  busy,
  onProvider,
  onKey,
  onManageKeys,
  onModel,
  onAgent,
  onOpenAgent,
  onNewAgent,
  onTemperature,
}: {
  provider: ChatProvider;
  keys: KeyChoice[] | null;
  keyValue: { fileId: string; name: string } | undefined;
  model: string;
  models: string[];
  modelsLoading: boolean;
  agents: AgentChoice[] | null;
  agentId: string | undefined;
  temperature: number;
  busy: boolean;
  onProvider: (provider: ChatProvider) => void;
  onKey: (choice: KeyChoice) => void;
  onManageKeys: () => void;
  onModel: (model: string) => void;
  onAgent: (fileId: string | null) => void;
  onOpenAgent: (fileId: string) => void;
  onNewAgent: () => void;
  onTemperature: (temperature: number) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const searchRef = React.useRef<HTMLInputElement>(null);
  const typed = query.trim();
  const current = PROVIDERS.find((p) => p.value === provider) ?? PROVIDERS[0];
  const key = keys?.find((k) => keyValue && keyId(k) === keyId(keyValue));
  const agent = agents?.find((a) => a.fileId === agentId);
  const summary = `${current.label} · ${key?.name ?? "no key"} · ${model || "no model"}`;

  const pickModel = (next: string) => {
    onModel(next);
    setQuery("");
  };

  const radio = (
    selected: boolean,
    label: React.ReactNode,
    onSelect: () => void,
    props: { testId: string; title?: string; disabled?: boolean },
  ) => (
    <button
      key={props.testId}
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={props.disabled}
      title={props.title}
      className={cn(
        "chat-setup__choice",
        selected && "chat-setup__choice--selected",
      )}
      data-testid={props.testId}
      onClick={onSelect}
    >
      <span
        aria-hidden
        className={cn("chat-setup__radio", selected && "chat-setup__radio--on")}
      />
      <span className="chat-setup__choice-text">{label}</span>
    </button>
  );

  const manage = (label: string, testId: string, onClick: () => void) => (
    <button
      type="button"
      className="chat-setup__manage"
      data-testid={testId}
      onClick={() => {
        setOpen(false);
        onClick();
      }}
    >
      <IconSettings aria-hidden className="chat-setup__manage-icon" />
      {label}
    </button>
  );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="xs"
          className="chat-setup"
          aria-label={`Chat setup: ${summary}`}
          title={summary}
          data-testid="chat-setup-trigger"
        >
          <IconSparkles aria-hidden className="chat-setup__icon" />
          <span className="chat-setup__value">{current.label}</span>
          <span aria-hidden className="chat-setup__dot">
            ·
          </span>
          <span className="chat-setup__value chat-setup__value--mono">
            {model || "Pick a model"}
          </span>
          <IconChevronDown aria-hidden className="chat-setup__chevron" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="chat-setup__panel"
        data-testid="chat-setup-content"
        // Land in the model search, the thing most often changed.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          searchRef.current?.focus();
        }}
      >
        <div className="chat-setup__body">
          <div className="chat-setup__nav">
            <div
              role="radiogroup"
              aria-label="Provider"
              className="chat-setup__group"
            >
              <span className="chat-setup__heading">Provider</span>
              {PROVIDERS.map((p) =>
                radio(
                  p.value === provider,
                  p.label,
                  () => p.value !== provider && onProvider(p.value),
                  {
                    testId: `chat-setup-provider-${p.value}-item`,
                    disabled: busy,
                  },
                ),
              )}
            </div>
            <div
              role="radiogroup"
              aria-label="API key"
              className="chat-setup__group"
            >
              <span className="chat-setup__heading">Key</span>
              {keys === null ? (
                <span className="chat-setup__hint">Reading keys…</span>
              ) : keys.length ? (
                keys.map((k) =>
                  radio(k === key, k.name, () => onKey(k), {
                    testId: `chat-setup-key-${k.fileId}-${k.name}-item`,
                    title: k.path,
                    disabled: busy,
                  }),
                )
              ) : (
                <span className="chat-setup__hint">No keys yet</span>
              )}
              {manage(
                keys?.length ? "Manage keys" : "Add a key",
                "chat-setup-manage-keys-button",
                onManageKeys,
              )}
            </div>
            <div
              role="radiogroup"
              aria-label="Agent rules"
              className="chat-setup__group"
            >
              <span className="chat-setup__heading">Agent</span>
              {radio(!agent, "None", () => onAgent(null), {
                testId: "chat-setup-agent-none-item",
              })}
              {agents === null ? (
                <span className="chat-setup__hint">Reading agent.md…</span>
              ) : (
                agents.map((a) => (
                  <div key={a.fileId} className="chat-setup__row">
                    {radio(
                      a === agent,
                      agentLabel(a.path),
                      () => onAgent(a.fileId),
                      {
                        testId: `chat-setup-agent-${a.fileId}-item`,
                        title: a.path,
                      },
                    )}
                    <button
                      type="button"
                      className="chat-setup__edit"
                      aria-label={`Edit ${a.path}`}
                      title={`Edit ${a.path}`}
                      data-testid={`chat-setup-agent-${a.fileId}-edit-button`}
                      onClick={() => {
                        setOpen(false);
                        onOpenAgent(a.fileId);
                      }}
                    >
                      <IconPencil
                        aria-hidden
                        className="chat-setup__manage-icon"
                      />
                    </button>
                  </div>
                ))
              )}
              {agents?.length === 0 ? (
                <button
                  type="button"
                  className="chat-setup__manage"
                  title="Create agent.md at the workspace root and open it"
                  data-testid="chat-setup-agent-new-button"
                  onClick={() => {
                    setOpen(false);
                    onNewAgent();
                  }}
                >
                  <IconPlus aria-hidden className="chat-setup__manage-icon" />
                  New agent.md
                </button>
              ) : null}
            </div>
          </div>

          <Command className="chat-setup__models">
            <CommandInput
              ref={searchRef}
              value={query}
              onValueChange={setQuery}
              placeholder="Search or type a model id…"
              data-testid="chat-setup-model-search-input"
            />
            <CommandList
              className="chat-setup__list"
              data-testid="chat-setup-model-list"
            >
              <CommandEmpty className="chat-setup__empty">
                {modelsLoading ? "Loading models…" : "No listed model matches."}
              </CommandEmpty>
              {models.length ? (
                <CommandGroup className="chat-setup__options">
                  {models.map((m) => (
                    <CommandItem
                      key={m}
                      value={m}
                      className="chat-setup__option"
                      onSelect={() => pickModel(m)}
                    >
                      <span className="chat-setup__option-text">{m}</span>
                      {m === model ? (
                        <IconCheck aria-hidden className="chat-setup__check" />
                      ) : null}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
              {typed && !models.includes(typed) ? (
                <CommandGroup className="chat-setup__options">
                  <CommandItem
                    value={`__custom__${typed}`}
                    className="chat-setup__option"
                    data-testid="chat-setup-model-custom-item"
                    onSelect={() => pickModel(typed)}
                  >
                    Use “{typed}”
                  </CommandItem>
                </CommandGroup>
              ) : null}
            </CommandList>
          </Command>
        </div>

        <div className="chat-setup__footer">
          <div className="chat-setup__field">
            <span className="chat-setup__field-label">Temp</span>
            <Slider
              size="sm"
              aria-label="Temperature"
              className="chat-setup__slider"
              data-testid="chat-setup-temperature-input"
              min={0}
              max={2}
              step={0.1}
              value={temperature}
              onValueChange={onTemperature}
            />
            <span className="chat-setup__readout">
              {temperature.toFixed(1)}
            </span>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
