import { IconCheck, IconSettings } from "@tabler/icons-react";
import * as React from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { setAiChoice } from "@/lib/ai-choice";
import { type ChatProvider, PROVIDERS, providerInfo } from "@/lib/chat-doc";
import { listModels } from "@/lib/chat-providers";
import { cn } from "@/lib/cn";
import type { AiKeyOption } from "@/features/editors/use-ai-key";

/** Model lists already fetched this session, by provider + key. */
const MODELS = new Map<string, string[]>();

/** The listed models for a key, fetched once per session. */
function useModels(provider: ChatProvider, apiKey: string | undefined) {
  const id = `${provider}/${apiKey ?? ""}`;
  const [state, setState] = React.useState<{
    id: string;
    models: string[];
    loading: boolean;
  }>(() => ({ id, models: MODELS.get(id) ?? [], loading: false }));
  React.useEffect(() => {
    const known = MODELS.get(id);
    if (known) {
      setState({ id, models: known, loading: false });
      return;
    }
    // Gemini lists models per key; OpenRouter's list is public.
    if (!apiKey && provider === "gemini") {
      setState({ id, models: [], loading: false });
      return;
    }
    const controller = new AbortController();
    setState({ id, models: [], loading: true });
    listModels(provider, apiKey ?? "", controller.signal)
      .then((models) => {
        MODELS.set(id, models);
        setState({ id, models, loading: false });
      })
      .catch(() => {
        // Suggestions only — typing a model id still works.
        if (!controller.signal.aborted) {
          setState({ id, models: [], loading: false });
        }
      });
    return () => controller.abort();
  }, [id, provider, apiKey]);
  const known = MODELS.get(id);
  if (known) return { models: known, loading: false };
  return state.id === id ? state : { models: [], loading: true };
}

/**
 * Provider, API key and model for the app's small AI actions (Ask AI in
 * every editor, Mermaid AI, prompt writing): radio lists on the left, a
 * searchable model list on the right (any id may be typed). Every pick is
 * saved at once with `setAiChoice`, so all panes follow; picking a model
 * also calls `onDone`.
 *
 * Styles: BEM block `ai-picker` (`src/styles/ai-picker.css`).
 *
 * @param props.keys - Every key in the workspace; `null` while reading.
 * @param props.value - The key and model in use, if any.
 * @param props.testIdPrefix - Prefix for the test ids below.
 * @param props.onManageKeys - Open (or create) the provider's key file.
 * @param props.onDone - A model was picked.
 *
 * Test ids: `<prefix>-picker`, `<prefix>-picker-provider-<value>-item`,
 * `<prefix>-picker-key-<fileId>-<name>-item`,
 * `<prefix>-picker-manage-keys-button`, `<prefix>-picker-model-search-input`,
 * `<prefix>-picker-model-list`, `<prefix>-picker-model-custom-item`.
 */
export function AiPicker({
  keys,
  value,
  testIdPrefix,
  onManageKeys,
  onDone,
}: {
  keys: AiKeyOption[] | null;
  value: {
    provider: ChatProvider;
    fileId: string;
    name: string;
    model: string;
  } | null;
  testIdPrefix: string;
  onManageKeys: (provider: ChatProvider) => void;
  onDone: () => void;
}) {
  const id = `${testIdPrefix}-picker`;
  // The provider being looked at; a provider with no key can be looked at
  // (to add one) but not picked.
  const [provider, setProvider] = React.useState<ChatProvider>(
    value?.provider ?? "gemini",
  );
  const [query, setQuery] = React.useState("");
  const searchRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => searchRef.current?.focus(), []);

  const providerKeys = keys?.filter((k) => k.provider === provider) ?? [];
  const inUse =
    value && value.provider === provider
      ? providerKeys.find(
          (k) => k.fileId === value.fileId && k.name === value.name,
        )
      : undefined;
  // The key a model pick goes with: the one in use, else this provider's first.
  const target = inUse ?? providerKeys[0];
  const model =
    inUse && value ? value.model : providerInfo(provider).defaultModel;
  const { models, loading } = useModels(provider, target?.key);
  const typed = query.trim();

  const choose = (key: AiKeyOption, nextModel: string) =>
    setAiChoice({
      provider: key.provider,
      fileId: key.fileId,
      name: key.name,
      model: nextModel,
    });
  const pickModel = (next: string) => {
    if (!target) return;
    choose(target, next);
    setQuery("");
    onDone();
  };

  const radio = (
    selected: boolean,
    label: React.ReactNode,
    onSelect: () => void,
    props: { testId: string; title?: string },
  ) => (
    <button
      key={props.testId}
      type="button"
      role="radio"
      aria-checked={selected}
      title={props.title}
      className={cn(
        "ai-picker__choice",
        selected && "ai-picker__choice--selected",
      )}
      data-testid={props.testId}
      onClick={onSelect}
    >
      <span
        aria-hidden
        className={cn("ai-picker__radio", selected && "ai-picker__radio--on")}
      />
      <span className="ai-picker__choice-text">{label}</span>
    </button>
  );

  return (
    <div className="ai-picker" data-testid={id}>
      <div className="ai-picker__nav">
        <div
          role="radiogroup"
          aria-label="Provider"
          className="ai-picker__group"
        >
          <span className="ai-picker__heading">Provider</span>
          {PROVIDERS.map((p) => {
            const count = keys?.filter((k) => k.provider === p.value).length;
            return radio(
              p.value === provider,
              p.label,
              () => {
                setProvider(p.value);
                // Switch to it right away when it has a key.
                const first = keys?.find((k) => k.provider === p.value);
                if (first && value?.provider !== p.value) {
                  choose(first, providerInfo(p.value).defaultModel);
                }
              },
              {
                testId: `${id}-provider-${p.value}-item`,
                title: count ? undefined : `No ${p.label} key yet`,
              },
            );
          })}
        </div>
        <div
          role="radiogroup"
          aria-label="API key"
          className="ai-picker__group"
        >
          <span className="ai-picker__heading">Key</span>
          {keys === null ? (
            <span className="ai-picker__hint">Reading keys…</span>
          ) : providerKeys.length ? (
            providerKeys.map((k) =>
              radio(
                k === inUse,
                k.name,
                () => k !== inUse && choose(k, model),
                {
                  testId: `${id}-key-${k.fileId}-${k.name}-item`,
                  title: k.path,
                },
              ),
            )
          ) : (
            <span className="ai-picker__hint">No keys yet</span>
          )}
          <button
            type="button"
            className="ai-picker__manage"
            data-testid={`${id}-manage-keys-button`}
            onClick={() => onManageKeys(provider)}
          >
            <IconSettings aria-hidden className="ai-picker__manage-icon" />
            {providerKeys.length ? "Manage keys" : "Add a key"}
          </button>
        </div>
      </div>

      <Command className="ai-picker__models">
        <CommandInput
          ref={searchRef}
          value={query}
          onValueChange={setQuery}
          disabled={!target}
          placeholder={
            target ? "Search or type a model id…" : "Add a key first"
          }
          data-testid={`${id}-model-search-input`}
        />
        <CommandList
          className="ai-picker__list"
          data-testid={`${id}-model-list`}
        >
          <CommandEmpty className="ai-picker__empty">
            {!target
              ? `Add a ${providerInfo(provider).label} key to pick a model.`
              : loading
                ? "Loading models…"
                : "No listed model matches."}
          </CommandEmpty>
          {target && models.length ? (
            <CommandGroup className="ai-picker__options">
              {models.map((m) => (
                <CommandItem
                  key={m}
                  value={m}
                  className="ai-picker__option"
                  onSelect={() => pickModel(m)}
                >
                  <span className="ai-picker__option-text">{m}</span>
                  {m === model ? (
                    <IconCheck aria-hidden className="ai-picker__check" />
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
          {target && typed && !models.includes(typed) ? (
            <CommandGroup className="ai-picker__options">
              <CommandItem
                value={`__custom__${typed}`}
                className="ai-picker__option"
                data-testid={`${id}-model-custom-item`}
                onSelect={() => pickModel(typed)}
              >
                Use “{typed}”
              </CommandItem>
            </CommandGroup>
          ) : null}
        </CommandList>
      </Command>
    </div>
  );
}
