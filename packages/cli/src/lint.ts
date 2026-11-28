/**
 * `patina lint`: loads the files that define your surfaces and lints every manifest they export
 * (see `lintManifest` in @patina-ui/core).
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type LintFinding, lintManifest, type Manifest } from "@patina-ui/core";

/** Something `defineSurface` returned. */
export function isManifest(v: unknown): v is Manifest<unknown> {
  const m = v as Partial<Manifest<unknown>> | null;
  return (
    !!m &&
    typeof m === "object" &&
    typeof m.id === "string" &&
    typeof m.version === "number" &&
    !!m.base &&
    !!m.components
  );
}

/**
 * Imports a module. TypeScript files go through tsx when the project has it (resolved from the
 * project, not from Patina), otherwise through Node's own type stripping.
 */
export async function importModule(file: string, root: string): Promise<Record<string, unknown>> {
  const url = pathToFileURL(file).href;
  if (/\.[cm]?tsx?$/.test(file)) {
    let tsxApi: string | null = null;
    try {
      tsxApi = createRequire(join(root, "package.json")).resolve("tsx/esm/api");
    } catch {
      tsxApi = null;
    }
    if (tsxApi) {
      const { tsImport } = (await import(pathToFileURL(tsxApi).href)) as {
        tsImport(specifier: string, parent: string): Promise<Record<string, unknown>>;
      };
      return tsImport(url, pathToFileURL(join(root, "index.js")).href);
    }
  }
  return (await import(url)) as Record<string, unknown>;
}

/** Every manifest a module exports: directly, or in an exported array or object. */
export function manifestsIn(mod: Record<string, unknown>): Manifest<unknown>[] {
  const found = new Map<string, Manifest<unknown>>();
  const visit = (v: unknown, depth: number) => {
    if (isManifest(v)) found.set(v.id, v);
    else if (depth < 2 && Array.isArray(v)) for (const x of v) visit(x, depth + 1);
    else if (depth < 2 && v && typeof v === "object")
      for (const x of Object.values(v)) visit(x, depth + 1);
  };
  for (const v of Object.values(mod)) visit(v, 0);
  return [...found.values()];
}

export interface LintRun {
  surfaces: { id: string; file: string; findings: LintFinding[] }[];
  errors: string[];
}

export async function lintFiles(
  files: string[],
  root: string,
  options: { locales?: string[] } = {},
): Promise<LintRun> {
  const run: LintRun = { surfaces: [], errors: [] };
  for (const f of files) {
    const file = resolve(root, f);
    if (!existsSync(file)) {
      run.errors.push(`${f}: no such file`);
      continue;
    }
    let mod: Record<string, unknown>;
    try {
      mod = await importModule(file, root);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      run.errors.push(
        `${f}: couldn't import it (${msg.split("\n")[0]}).${/\.tsx?$/.test(f) ? " For TypeScript, add tsx to the project (npm i -D tsx) or point to compiled JavaScript." : ""}`,
      );
      continue;
    }
    const manifests = manifestsIn(mod);
    if (!manifests.length) run.errors.push(`${f}: exports no surface (defineSurface(…))`);
    for (const m of manifests)
      run.surfaces.push({ id: m.id, file: f, findings: lintManifest(m, options) });
  }
  return run;
}
