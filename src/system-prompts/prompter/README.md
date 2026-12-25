# Prompter — file type prompt

**What this is:** what the AI needs to know about `.prompter` files. The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## When it is sent
- With the Ask AI panel, when the open file is a `.prompter` file.
- With a chat, only the `## Format` part, and only when the file is sent as a file (for example with `:ask`). A `.prompter` file added with `@` is sent as the finished prompt, so these rules are not needed there (see [`chat-pane`](../chat-pane/README.md)).

## What the AI knows
- The file is JSON: nodes on a board and the links between them. The app calls them "nodes"; the JSON calls them "notes".
- Linked nodes make a chain. The chain is read from its first node and becomes one Markdown prompt.
- A node that links to several nodes makes options (A, B, …).
- Variables, color and temp nodes give values. A prompt node writes `:name` and the prompt shows the value.
- A prompt file node brings in a prompt from another `.prompter` or `.prompt` file. It counts only while it is connected to a chain. Its text is not saved in this file: it is read from the other file each time, so it is always up to date. Files that import each other in a circle are cut off at that point.
- A preset node holds picks from an identity, character position, character expression, hands, lighting, camera, style or aspect ratio list. It is a step in a chain like a prompt node, and the node shows only the options' names. Their full text is not saved in the file; it shows in the prompt. An identity node says how closely the subject follows a reference image: exact, close or loose match. The image is not in the file: the user attaches it where they use the prompt. Identity and aspect ratio nodes hold one pick each. A character position node holds one pose, one facing direction and one place in the frame; a character expression node holds one expression, its strength and where the eyes look. A hands node holds one hand pose, which hand, and the side shown; it always adds rules for correct hands and fingers to the prompt, even when nothing is picked. Preset nodes linked straight to each other make one prompt: the same kind pools its picks (styles blend into one, with the first pick leading; the strongest identity match, the last aspect ratio and the last character pick of each group count), and different kinds become separate parts that are joined into one scene.

## How the AI should help
- Write, shorten and reorder the prompt text, and suggest missing steps.
- Suggest moving a repeated part to its own file and importing it.
- Give text to paste into a node. Do not rewrite the JSON.
