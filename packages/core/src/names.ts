/**
 * Every name a user might use for a part of the manifest: its label in the user's language and
 * in English, a readable form of its ID, and the host's aliases. Shared by the refusal guard,
 * answer scoping and the model's vocabulary, so all three agree on what a prompt names.
 */
import type { CollectionDef, SlotDef, TypeDef } from "./dsl.js";
import { aliasList, tx } from "./i18n.js";
import { type Manifest, nodeLabel } from "./manifest.js";
import { identifierWords } from "./text.js";
import type { SurfaceSpec, Value } from "./types.js";
import { formatValue } from "./values.js";

const uniq = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))];

/** A node: its label (unless it's just the ID), its ID in words, and its aliases. */
export function nodeNames(m: Manifest<unknown>, spec: SurfaceSpec, id: string): string[] {
  const label = nodeLabel(m, spec, id);
  const preset = spec.nodes[id]?.preset;
  return uniq([
    label === id ? undefined : label,
    identifierWords(id),
    ...aliasList(m.aliases?.[id]),
    ...(preset ? aliasList(m.presets[preset]?.aliases) : []),
  ]);
}

/** A prop (setting or list): its label, its name in words, and its aliases. */
export function propNames(m: Manifest<unknown>, def: TypeDef, prop: string): string[] {
  return uniq([
    tx(def.label, m.locale),
    tx(def.label, "en"),
    identifierWords(prop),
    ...aliasList(def.aliases),
  ]);
}

/** A value of an enum or date-range setting. */
export function valueNames(
  m: Manifest<unknown>,
  def: Extract<TypeDef, { kind: "enum" | "relativeDateRange" }>,
  v: Value,
): string[] {
  const raw = def.kind === "enum" ? String(v) : String((v as { relative: string }).relative);
  return uniq([
    formatValue(def, v, m.locale),
    formatValue(def, v, "en"),
    identifierWords(raw),
    ...(def.kind === "enum" ? aliasList(def.valueAliases?.[raw]) : []),
  ]);
}

/** An item of a list: a collection key (column, card) or a slot's child node. */
export function itemNames(
  m: Manifest<unknown>,
  spec: SurfaceSpec,
  def: CollectionDef | SlotDef,
  key: string,
): string[] {
  if (def.kind === "slot") return nodeNames(m, spec, key);
  return uniq([
    tx(def.labels?.[key], m.locale),
    tx(def.labels?.[key], "en"),
    identifierWords(key),
    ...aliasList(def.keyAliases?.[key]),
  ]);
}
