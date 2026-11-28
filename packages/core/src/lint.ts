/**
 * Manifest lint: deterministic checks for what makes real prompts fail. A user names things by
 * their labels in their own language: an enum value without a German label ("today" instead of
 * "Heute") is invisible to a German prompt, and the model may refuse it. `defineSurface` already
 * rejects broken manifests; this finds the ones that work but will disappoint users.
 *
 * Run it with `patina lint`, or in a test: `expect(lintManifest(surface, { locales: ["de"] })
 * .filter((f) => f.severity !== "info")).toEqual([])`.
 */
import { BLOCK_COMPONENTS } from "./blocks.js";
import { fieldPrivacy, type SourceDef } from "./catalog.js";
import type { TypeDef } from "./dsl.js";
import { aliasList, type Text } from "./i18n.js";
import type { Manifest } from "./manifest.js";
import { itemNames, valueNames } from "./names.js";
import { normalizeText } from "./text.js";
import type { CollectionItem } from "./types.js";

export type LintSeverity = "warning" | "info";

export interface LintFinding {
  /** Stable rule id, e.g. "enum-value-label". */
  rule: string;
  severity: LintSeverity;
  /** Where, e.g. `Overview.defaultDateRange` or `catalog calls.summary`. */
  where: string;
  message: string;
  /** What to write, when it's mechanical. */
  fix?: string;
}

export interface LintOptions {
  /**
   * The languages your users write in. Default: every language that appears in the manifest's
   * labels (`{ en, de }`), or English if labels are plain strings.
   */
  locales?: string[];
}

/** Names that are usually personal data users don't see in the app (keep them sensitive). */
const PERSONAL =
  /phone|mobile|email|e_?mail|address|street|zip|postal|birth|dob|iban|bic|ssn|tax|passport|password|secret|token|salary|credit|card/i;

/**
 * Lints one surface. Takes the manifest from `defineSurface` (before `restrict`), so every
 * label any user could see is checked.
 */
export function lintManifest(m: Manifest<unknown>, options: LintOptions = {}): LintFinding[] {
  const locales = options.locales?.length ? options.locales : manifestLocales(m);
  const out: LintFinding[] = [];
  const push = (f: LintFinding) => out.push(f);

  /** A label that exists in every locale (a plain string counts for all). */
  const missingIn = (t: Text | undefined): string[] => {
    // Without a label, the ID is shown in words ("noShow" → "No show"): readable in English.
    if (t === undefined) return locales.filter((l) => !l.startsWith("en"));
    if (typeof t === "string") return [];
    return locales.filter((l) => !t[l] && !t[l.split("-")[0] ?? l]);
  };
  const labelFix = (missing: string[], hint: string) =>
    missing.length === locales.length && locales.length === 1
      ? `${hint}: "…"`
      : `${hint}: { ${missing.map((l) => `${l}: "…"`).join(", ")} }`;

  // Nodes users can see and name: everything the base spec renders except the root.
  for (const id of Object.keys(m.base.nodes)) {
    if (id === m.base.root) continue;
    const missing = missingIn(m.labels[id]);
    if (missing.length)
      push({
        rule: "node-label",
        severity: "warning",
        where: `node ${id}`,
        message: `"${id}" has no label${missing.length < locales.length ? ` in ${missing.join(", ")}` : ""}. Users name parts of the page by what they read on it.`,
        fix: labelFix(missing, `labels.${id}`),
      });
  }

  for (const [name, comp] of Object.entries(m.components)) {
    if (!comp.description && Object.keys(comp.props).length)
      push({
        rule: "component-description",
        severity: "info",
        where: name,
        message: `${name} has no description: the model only sees its name.`,
      });
    for (const [prop, def] of Object.entries(comp.props)) lintProp(name, prop, def);
  }

  function lintProp(comp: string, prop: string, def: TypeDef) {
    const where = `${comp}.${prop}`;
    if (def.kind === "query") return; // data blocks: labelled by Patina
    const missing = missingIn(def.label);
    if (missing.length)
      push({
        rule: "prop-label",
        severity: "warning",
        where,
        message: `${where} has no label${missing.length < locales.length ? ` in ${missing.join(", ")}` : ""}: users can't name the setting, and previews show "${prop}".`,
        fix: labelFix(missing, "label"),
      });
    if (def.kind === "enum") {
      for (const v of def.values) {
        const miss = missingIn(def.labels?.[v]);
        if (miss.length)
          push({
            rule: "enum-value-label",
            severity: "warning",
            where: `${where} = "${v}"`,
            message: `The value "${v}" has no label${miss.length < locales.length ? ` in ${miss.join(", ")}` : ""}. Users write the word they see, and may be refused.`,
            fix: labelFix(miss, `labels.${v}`),
          });
      }
      lintAliasClash(where, Object.fromEntries(def.values.map((v) => [v, valueNames(m, def, v)])));
    }
    if (def.kind === "collection") {
      for (const k of def.keys) {
        const miss = missingIn(def.labels?.[k]);
        if (miss.length)
          push({
            rule: "item-label",
            severity: "warning",
            where: `${where} "${k}"`,
            message: `The item "${k}" has no label${miss.length < locales.length ? ` in ${miss.join(", ")}` : ""}.`,
            fix: labelFix(miss, `labels.${k}`),
          });
      }
      lintAliasClash(
        where,
        Object.fromEntries(
          def.keys.map((k) => [k, inLocales((lm) => itemNames(lm, m.base, def, k))]),
        ),
      );
      if (!def.source) lintKeysFrom(where, def.keys);
    }
  }

  /** Names in every language the users write in. */
  function inLocales(names: (lm: Manifest<unknown>) => string[]): string[] {
    return [...new Set(locales.flatMap((l) => names({ ...m, locale: l })))];
  }

  function lintAliasClash(where: string, names: Record<string, string[]>) {
    const owner = new Map<string, string>();
    for (const [key, list] of Object.entries(names))
      for (const n of list) {
        const k = normalizeText(n);
        const prev = owner.get(k);
        if (prev && prev !== key)
          push({
            rule: "alias-clash",
            severity: "warning",
            where,
            message: `"${n}" names both "${prev}" and "${key}": Patina can't tell which one a user means.`,
          });
        else owner.set(k, key);
      }
  }

  /** A fixed list of columns that mirrors a catalog source: keysFrom keeps them in sync. */
  function lintKeysFrom(where: string, keys: string[]) {
    for (const [sid, s] of Object.entries(m.catalog?.sources ?? {})) {
      const shared = keys.filter((k) => s.fields[k]);
      if (shared.length >= 2 && shared.length * 2 >= keys.length)
        push({
          rule: "keys-from",
          severity: "info",
          where,
          message: `${shared.length} of its ${keys.length} keys are fields of "${sid}". With keysFrom, every field of "${sid}" can be shown as a column (hidden until asked for).`,
          fix: `t.collection({ keysFrom: { catalog, source: "${sid}" }, … })`,
        });
    }
  }

  for (const [sid, s] of Object.entries(m.catalog?.sources ?? {})) lintSource(sid, s);

  function lintSource(sid: string, s: SourceDef) {
    const missing = missingIn(s.label);
    if (missing.length && missing.length < locales.length)
      push({
        rule: "source-label",
        severity: "warning",
        where: `catalog ${sid}`,
        message: `The source "${sid}" has no label in ${missing.join(", ")}.`,
      });
    for (const [fid, fd] of Object.entries(s.fields)) {
      const where = `catalog ${sid}.${fid}`;
      const privacy = fieldPrivacy(fd);
      if (privacy === "never") {
        // Hiding what users already see only gets their requests refused.
        if (!PERSONAL.test(fid))
          push({
            rule: "sensitive-display",
            severity: "info",
            where,
            message: `"${fid}" is sensitive (never shown in new views). If users already see it in your app, use privacy: "display": it can be a column, but is never filtered, grouped or sent to the model.`,
            fix: `privacy: "display"`,
          });
        continue;
      }
      const miss = missingIn(fd.label);
      if (miss.length)
        push({
          rule: "field-label",
          severity: "warning",
          where,
          message: `The field "${fid}" has no label${miss.length < locales.length ? ` in ${miss.join(", ")}` : ""}.`,
          fix: labelFix(miss, "label"),
        });
      if (fd.kind === "enum" && privacy === "full")
        for (const v of fd.values ?? []) {
          const mv = missingIn(fd.valueLabels?.[v]);
          if (mv.length)
            push({
              rule: "field-value-label",
              severity: "warning",
              where: `${where} = "${v}"`,
              message: `The value "${v}" has no label${mv.length < locales.length ? ` in ${mv.join(", ")}` : ""}: filters on it ("only ${v}") are matched by what users read.`,
              fix: labelFix(mv, `valueLabels.${v}`),
            });
        }
    }
  }

  // A slot whose children all start hidden can't be found by name if they have no labels.
  for (const [id, node] of Object.entries(m.base.nodes))
    for (const [prop, def] of Object.entries(m.components[node.component]?.props ?? {}))
      if (def.kind === "slot" && def.hide)
        for (const it of (node.props[prop] ?? []) as unknown as CollectionItem[])
          if (it.hidden && !m.labels[it.key] && !aliasList(m.aliases?.[it.key]).length)
            push({
              rule: "hidden-unnamed",
              severity: "warning",
              where: `node ${it.key}`,
              message: `"${it.key}" starts hidden in ${id}.${prop} and has no label: users can't ask for it by name.`,
            });

  return out;
}

/** The languages a manifest's labels are written in, or ["en"]. */
export function manifestLocales(m: Manifest<unknown>): string[] {
  const found = new Set<string>();
  const visit = (t: unknown) => {
    if (t && typeof t === "object" && !Array.isArray(t))
      for (const [k, v] of Object.entries(t))
        if (typeof v === "string" && /^[a-z]{2}(-[A-Za-z]{2})?$/.test(k)) found.add(k);
  };
  for (const t of Object.values(m.labels)) visit(t);
  for (const [name, c] of Object.entries(m.components)) {
    // Patina's own data blocks come labelled in every built-in language: not the host's choice.
    if ((BLOCK_COMPONENTS as readonly string[]).includes(name)) continue;
    visit(c.label);
    for (const d of Object.values(c.props)) {
      visit(d.label);
      if (d.kind === "enum") for (const t of Object.values(d.labels ?? {})) visit(t);
      if (d.kind === "collection") for (const t of Object.values(d.labels ?? {})) visit(t);
    }
  }
  for (const s of Object.values(m.catalog?.sources ?? {})) {
    visit(s.label);
    for (const f of Object.values(s.fields)) visit(f.label);
  }
  return found.size ? [...found].sort() : ["en"];
}

/** Findings as text, one per line, grouped by severity. */
export function renderLint(findings: LintFinding[], surfaceId?: string): string {
  if (!findings.length) return `${surfaceId ? `${surfaceId}: ` : ""}no findings.`;
  const lines = findings.map(
    (f) =>
      `${f.severity === "warning" ? "warning" : "info   "} ${f.where}: ${f.message}${f.fix ? `\n          fix: ${f.fix}` : ""}  [${f.rule}]`,
  );
  return `${surfaceId ? `${surfaceId}\n` : ""}${lines.join("\n")}`;
}
