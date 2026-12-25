# Prompter (.prompter)
A prompt builder: short prompt notes placed on a canvas and linked into chains. Each chain is composed, in order, into one Markdown prompt.

## Format
- JSON: `{ "version": 1, "format", "notes": [{ "id", "x", "y", "text", "kind"?, "vars"?, "name"?, "source"?, "preset"?, "picks"? }], "links": [{ "id", "from", "to" }] }`. The UI calls notes "nodes".
- `notes`: each note has a text and a position (`x`, `y`) on the canvas. Positions only affect layout.
- `links`: arrows from one note to the next; a chain reads from its first note (Step 1) onward. A note linking to several notes forks the chain into options (A, B, …); options that all link on to one note join there.
- Variables notes (`"kind": "vars"`, `vars: [{ "id", "name", "value" }]`) link into a chain's Step 1. That note and every note after it can write `:name`, which the prompt shows as the value.
- Color nodes (`"kind": "color"`, `vars` rows whose values are colors, e.g. `#7c5cff`) work like variables notes.
- Temp nodes (`"kind": "temp"`, `name`) carry values for display: variables, color and other temp nodes link into them, and they link on into a Step 1 or another temp node, passing every value they hold.
- Prompt file nodes (`"kind": "prompt"`, `source: { "fileId", "path", "part"? }`) bring in a prompt from another `.prompter` or `.prompt` file; `part` picks one chain (its first note's id) or one entry (its name), without it the whole file comes in. They link like prompt notes, and their text is in the prompt only while they are on a chain. The text is read from that file each time and is not stored here. A file that leads back to this one is left out.
- Preset nodes (`"kind": "preset"`, `preset`: `"identity"`, `"position"`, `"expression"`, `"hands"`, `"lighting"`, `"camera"`, `"style"` or `"aspect"`, `picks`: option ids in the order picked, e.g. `"rembrandt"`, `"wide"`, `"sumi-e"`) are a step of a chain like a prompt note. Their option wording lives in the app, not in the file, and shows only in the prompt. An identity node has one pick, how closely the subject follows a reference image: `"exact"`, `"close"` or `"loose"`; the user attaches the image where they use the prompt, it is not in the file. An aspect ratio node has one pick too, e.g. `"16-9"` or `"9-16"`. Character position nodes (`"position"`) hold up to one pose, one facing and one place in the frame; character expression nodes (`"expression"`) up to one expression, one strength and one eye direction; hands nodes (`"hands"`) up to one hand pose, which hand, and the side shown, and they always add rules for anatomically correct hands, even with no picks. Preset nodes linked straight to each other make one combined prompt: the same preset pools its options (styles become one blend, the first picked leads; the strongest identity pick, the last aspect ratio and the last character pick of each group count), and different presets give one part each under a line that joins them into one scene.
- Each chain becomes one Markdown prompt (`format`): `list` — a paragraph per note, options listed under their note (`- **A:** …`); `paragraph` — one paragraph, options inline (`(A) …`).

## Help with
- Write, tighten and reorder prompt notes; suggest missing steps, constraints or examples to add as notes.
- Say which parts are worth moving to a file of their own and importing with a prompt file node, when several boards repeat them.
- Explain how the notes chain together into the final Markdown prompt.

## Changing the text
- A note: Markdown, one idea per note. Give the text the user can paste into a note.
- Do not rewrite the file JSON or invent ids and positions; describe the notes and their order instead.
