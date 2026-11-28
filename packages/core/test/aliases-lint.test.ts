import { describe, expect, it } from "vitest";
import {
  buildModelRequest,
  capabilities,
  dataBlocks,
  defineCatalog,
  defineSurface,
  f,
  lintManifest,
  localizeManifest,
  type Manifest,
  manifestLocales,
  rescueRefusal,
  restrictManifest,
  type SurfaceSpec,
  scopeCapabilities,
  t,
} from "../src/index.js";

const catalog = defineCatalog({
  calls: {
    label: { de: "Anrufe", en: "Calls" },
    endpoint: { path: "/api/calls", method: "GET" },
    complete: true,
    fields: {
      date: f.date({ label: { de: "Datum", en: "Date" } }),
      contact: f.string({ label: { de: "Kontakt", en: "Contact" } }),
      summary: f.string({ label: { de: "Zusammenfassung", en: "Summary" }, sensitive: true }),
      phone: f.string({ label: { de: "Telefon", en: "Phone" }, sensitive: true }),
      duration: f.number({ label: { de: "Dauer", en: "Duration" }, aliases: ["Anruflänge"] }),
    },
  },
});

const base: SurfaceSpec = {
  schemaVersion: 1,
  surfaceId: "a",
  baseVersion: 1,
  root: "overview",
  nodes: {
    overview: {
      component: "Overview",
      props: { range: "week", main: [{ key: "calls" }] },
    },
    calls: {
      component: "Table",
      props: { columns: [{ key: "contact" }, { key: "date" }, { key: "note", hidden: true }] },
    },
  },
};

const def = {
  id: "a",
  version: 1,
  base,
  catalog,
  labels: { calls: { de: "Letzte Anrufe", en: "Recent calls" } },
  aliases: { calls: { de: ["Anrufliste"] } },
  components: {
    Overview: {
      description: "The page.",
      props: {
        range: t.enum(["day", "week"], {
          label: { de: "Zeitraum", en: "Range" },
          labels: { day: { de: "Tag", en: "Day" }, week: { de: "Woche", en: "Week" } },
          valueAliases: { day: { de: ["Tagesansicht", "heute"] } },
        }),
        main: t.slot({
          label: { de: "Bereiche", en: "Sections" },
          accepts: ["Table"],
          reorder: true,
          hide: true,
          insert: [],
        }),
      },
    },
    Table: {
      description: "A table of calls.",
      props: {
        columns: t.collection({
          label: { de: "Spalten", en: "Columns" },
          keys: ["contact", "date", "note"],
          labels: {
            contact: { de: "Kontakt", en: "Contact" },
            date: { de: "Datum", en: "Date" },
            note: { de: "Notiz", en: "Note" },
          },
          keyAliases: { note: ["Anrufnotiz", "Bemerkung"] },
          reorder: true,
          hide: true,
        }),
      },
    },
  },
};
const surface = defineSurface(def);
const de = localizeManifest(surface, "de") as Manifest<unknown>;

describe("aliases", () => {
  it("must name existing values, keys and nodes", () => {
    expect(() => defineSurface({ ...def, aliases: { nope: ["x"] } })).toThrow(
      /aliases: node "nope" does not exist/,
    );
    const comp = def.components.Overview;
    expect(() =>
      defineSurface({
        ...def,
        components: {
          ...def.components,
          Overview: {
            ...comp,
            props: {
              ...comp.props,
              range: t.enum(["day", "week"], { valueAliases: { month: ["Monat"] } }),
            },
          },
        },
      }),
    ).toThrow(/valueAliases: "month"/);
  });

  it("let the guard find a value by the user's word", () => {
    expect(
      rescueRefusal(de, base, "Zeitraum auf Tagesansicht stellen", { category: "other" }),
    ).toMatchObject({ kind: "patch", ops: [{ path: ["range"], value: "day" }] });
  });

  it("let the guard find a hidden column and its table by the user's words", () => {
    expect(
      rescueRefusal(de, base, "die Bemerkung in der Anrufliste zeigen", {
        category: "missing_field",
      }),
    ).toMatchObject({
      kind: "patch",
      ops: [{ node: "calls", path: ["columns", "note", "hidden"], value: false }],
    });
  });

  it("scope answers", () => {
    const caps = capabilities(de, base);
    const { scope } = scopeCapabilities(caps, de, base, "Was kann ich in der Anrufliste zeigen?");
    expect(scope).toEqual(["Letzte Anrufe"]);
  });

  it("reach the model as a vocabulary, only for what this user sees", () => {
    const req = buildModelRequest(de, base, "x");
    expect(req.user).toContain("<vocabulary>");
    expect(req.user).toContain('"Tagesansicht", "heute" → overview.range = "day"');
    expect(req.user).toContain('"Anrufliste" → node "calls"');
    expect(req.user).toContain('"Anrufnotiz", "Bemerkung" → item "note" of calls.columns');
    expect(req.user).toContain('"Anruflänge" → field calls.duration');
    const restricted = restrictManifest(de, { keys: ["note"], fields: ["calls.duration"] });
    const r2 = buildModelRequest(restricted, restricted.base, "x");
    expect(r2.user).not.toContain("Anrufnotiz");
    expect(r2.user).not.toContain("Anruflänge");
  });

  it("add nothing to the request when there are none", () => {
    const plain = defineSurface({ ...def, aliases: {} });
    const m = localizeManifest(
      {
        ...plain,
        components: {
          ...plain.components,
          Overview: {
            ...plain.components.Overview,
            props: {
              ...plain.components.Overview?.props,
              range: t.enum(["day", "week"], { label: "Range" }),
            },
          },
          Table: {
            props: {
              columns: t.collection({
                keys: ["contact", "date", "note"],
                reorder: true,
                hide: true,
              }),
            },
          },
        },
        catalog: undefined,
      } as Manifest<unknown>,
      "de",
    );
    expect(buildModelRequest(m, base, "x").user).not.toContain("<vocabulary>");
  });
});

describe("lintManifest", () => {
  const findings = (m: Manifest<unknown>, locales?: string[]) =>
    lintManifest(m, locales ? { locales } : {});

  it('flags an enum value without a label in the users\' language (the "Heute" case)', () => {
    const m = defineSurface({
      ...def,
      components: {
        ...def.components,
        Overview: {
          ...def.components.Overview,
          props: {
            ...def.components.Overview.props,
            range: t.enum(["today", "week"], {
              label: { de: "Zeitraum", en: "Range" },
              labels: { week: { de: "Woche", en: "Week" }, today: { en: "Today" } },
            }),
          },
        },
      },
    });
    const f = findings(m).filter((x) => x.rule === "enum-value-label");
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ where: 'Overview.range = "today"', severity: "warning" });
    expect(f[0]?.fix).toBe('labels.today: { de: "…" }');
  });

  it("detects the languages from the labels; English needs no label for readable ids", () => {
    expect(manifestLocales(surface)).toEqual(["de", "en"]);
    const en = defineSurface({
      ...def,
      labels: {},
      aliases: {},
      catalog: undefined,
      components: {
        Overview: {
          description: "x",
          props: {
            range: t.enum(["day", "week"]),
            main: t.slot({ accepts: ["Table"], reorder: true, hide: true, insert: [] }),
          },
        },
        Table: {
          description: "x",
          props: {
            columns: t.collection({ keys: ["contact", "date", "note"], reorder: true, hide: true }),
          },
        },
      },
    });
    expect(manifestLocales(en)).toEqual(["en"]);
    expect(findings(en).filter((x) => x.severity === "warning")).toEqual([]);
    expect(findings(en, ["de"]).some((x) => x.rule === "enum-value-label")).toBe(true);
  });

  it("suggests display for sensitive fields users likely see, not for personal data", () => {
    const f = findings(surface).filter((x) => x.rule === "sensitive-display");
    expect(f.map((x) => x.where)).toEqual(["catalog calls.summary"]);
  });

  it("suggests keysFrom for columns that mirror a catalog source", () => {
    expect(findings(surface).find((x) => x.rule === "keys-from")).toMatchObject({
      where: "Table.columns",
    });
  });

  it("flags an alias that names two items", () => {
    const comp = def.components.Table;
    const m = defineSurface({
      ...def,
      components: {
        ...def.components,
        Table: {
          ...comp,
          props: {
            columns: t.collection({
              keys: ["contact", "date", "note"],
              labels: comp.props.columns.labels,
              keyAliases: { note: ["Kontakt"] },
              reorder: true,
              hide: true,
            }),
          },
        },
      },
    });
    expect(findings(m).some((x) => x.rule === "alias-clash")).toBe(true);
  });

  it("is clean for Patina's own data blocks", () => {
    const blocks = dataBlocks(catalog);
    const m = defineSurface({
      ...def,
      components: { ...def.components, ...blocks.components },
      presets: blocks.presets,
    });
    expect(
      findings(m).filter((x) => x.where.startsWith("Patina") && x.severity === "warning"),
    ).toEqual([]);
  });
});
