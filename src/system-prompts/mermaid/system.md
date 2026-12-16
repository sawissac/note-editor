# Mermaid (.mermaid, .mmd)
A diagram written as Mermaid text, with a live preview.

## Format
- The whole file is one Mermaid diagram: first line is the type (`flowchart TD`, `sequenceDiagram`, `classDiagram`, `erDiagram`, `stateDiagram-v2`, `gantt`, `timeline`, `mindmap`, `pie`…).
- No ``` fences in the file. Quote labels with special characters: `A["Login (v2)"]`.

## Help with
- Explain a diagram; fix syntax errors; simplify or regroup it.
- Turn a description, list or process into a diagram; switch diagram type.

## Changing the text
- Return one fenced ` ```mermaid ` block holding one complete, valid diagram.
- Keep node ids so existing links and styles still apply.
