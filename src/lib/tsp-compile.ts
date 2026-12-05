import * as monaco from "monaco-editor";

/**
 * Compiles an open `.tsp` playground with the TypeScript worker that already
 * types it in the editor, so a run sees exactly the compiler options and
 * errors the editor shows. Imported lazily by TspPane on Run; Monaco is
 * loaded by then (the editor is on screen).
 */
export async function compileTsp(path: string) {
  const uri = monaco.Uri.parse(path);
  const getWorker = await monaco.typescript.getTypeScriptWorker();
  const worker = await getWorker(uri);
  const output = await worker.getEmitOutput(uri.toString());
  const js = output.outputFiles.find((f) => f.name.endsWith(".js"));
  const map = output.outputFiles.find((f) => f.name.endsWith(".js.map"));
  if (!js) throw new Error("TypeScript produced no JavaScript.");
  return { js: js.text, map: map?.text ?? null };
}

/** The TypeScript version behind the playground, e.g. `5.9.3`. */
export const typescriptVersion = monaco.typescript.typescriptVersion;
