/**
 * Eval cases from the request log: what real users asked, with what should happen, so an eval
 * set grows from production instead of from guesses.
 *
 * - applied: the user applied the proposal. Expect the same change (ops from history).
 * - rescued: the model refused something the manifest allows and the refusal guard proposed it.
 *   A model mistake: the case replays the refusal (`script`), so CI checks the guard catches it,
 *   and without the script it checks the model.
 * - refused: the model refused. Expect the same category, as a regression test. Review these:
 *   if the request should have worked, change `expect` and fix the manifest.
 * - answered / clarified: expect the same kind.
 *
 * Prompts are redacted (emails, numbers, links) unless you pass `redact: false`. User and
 * tenant ids are never written.
 */
import { type Anchor, effectivePatches, type Op } from "@patina-ui/core";
import type { EvalCase } from "./eval.js";
import { redact as defaultRedact } from "./followups.js";
import { normalizePrompt } from "./insights.js";
import type { Entry, HistoryKey, RequestEvent, StorageAdapter } from "./storage.js";

export type ExportKind = "applied" | "rescued" | "refused" | "answered" | "clarified";

export interface ExportEvalOptions {
  since?: string;
  until?: string;
  surfaceId?: string;
  tenantId?: string;
  /** Which requests become cases. Default: applied, rescued, refused, answered. */
  include?: ExportKind[];
  /** Redacts each prompt. Default: emails, links, IBANs and numbers. `false` keeps them. */
  redact?: ((prompt: string) => string) | false;
  /** At most this many cases. Default 200. */
  max?: number;
}

export interface ExportedCase extends EvalCase {
  /** The surface the request was made on (runEval runs one surface at a time). */
  surface: string;
  /** What happened in production. */
  from: ExportKind;
}

const PRIORITY: Record<ExportKind, number> = {
  applied: 5,
  rescued: 4,
  answered: 3,
  refused: 2,
  clarified: 1,
};

/** FNV-1a as 8 hex chars: stable ids, so re-exporting doesn't duplicate cases. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/** Ops in the model's answer format, so an applied change can be replayed as a `script`. */
export function toModelOps(ops: Op[]): Record<string, unknown>[] {
  const where = (t: Anchor) => {
    if (t === "start" || t === "end") return { position: t, anchor: "" };
    return "before" in t
      ? { position: "before", anchor: t.before }
      : { position: "after", anchor: t.after };
  };
  return ops.map((op) => {
    switch (op.op) {
      case "set":
        return op.path.length === 1
          ? { op: "set", node: op.node, prop: op.path[0], value: op.value }
          : {
              op: "setItem",
              node: op.node,
              prop: op.path[0],
              key: op.path[1],
              field: op.path[2],
              value: op.value,
            };
      case "move":
        return { op: "move", node: op.node, prop: op.prop, key: op.key, ...where(op.to) };
      case "insert":
        return {
          op: "insert",
          node: op.node,
          prop: op.prop,
          preset: op.preset,
          ...where(op.to),
          ...(op.props ? { props: op.props } : {}),
        };
      default:
        return { op: "remove", node: op.node, prop: op.prop, key: op.key };
    }
  });
}

/** Builds eval cases from the request log (and history, for the ops users applied). */
export async function exportEvalCases(
  storage: StorageAdapter,
  options: ExportEvalOptions = {},
): Promise<{ cases: ExportedCase[]; considered: number }> {
  if (!storage.listRequests)
    throw new Error("This storage adapter doesn't keep a request log (listRequests).");
  const include = new Set(options.include ?? ["applied", "rescued", "refused", "answered"]);
  const clean = options.redact === false ? (s: string) => s : (options.redact ?? defaultRedact);
  const events = (
    await storage.listRequests({
      ...(options.since ? { since: options.since } : {}),
      ...(options.until ? { until: options.until } : {}),
      ...(options.surfaceId ? { surfaceId: options.surfaceId } : {}),
      ...(options.tenantId ? { tenantId: options.tenantId } : {}),
      limit: 10_000,
    })
  ).sort((a, b) => a.at.localeCompare(b.at));

  const proposedBy = new Map<string, RequestEvent>();
  const appliedIds = new Set<string>();
  for (const e of events) {
    if (!e.proposalId) continue;
    if (e.outcome === "proposed") proposedBy.set(e.proposalId, e);
    if (e.outcome === "applied") appliedIds.add(e.proposalId);
  }

  const histories = new Map<string, Promise<Entry[]>>();
  const historyOf = (e: RequestEvent) => {
    const key: HistoryKey = {
      tenantId: e.tenantId,
      layer: "user",
      subjectId: e.userId,
      surfaceId: e.surfaceId,
    };
    const k = JSON.stringify(key);
    if (!histories.has(k)) histories.set(k, storage.list(key));
    return histories.get(k) as Promise<Entry[]>;
  };
  /** The user's saved changes in effect when they asked (their own layer). */
  const historyAt = async (e: RequestEvent, at: string): Promise<Op[][]> =>
    effectivePatches((await historyOf(e)).filter((x) => x.createdAt < at)).map((p) => p.ops);
  /** The change the user applied for this request: the patch saved with its prompt. */
  const appliedOps = async (e: RequestEvent, after: string): Promise<Op[] | null> => {
    const match = (await historyOf(e))
      .filter((x) => x.kind === "patch" && x.prompt === e.prompt && x.createdAt >= after)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    return match?.kind === "patch" ? match.patch.ops : null;
  };

  type Candidate = { kind: ExportKind; event: RequestEvent; make: () => Promise<ExportedCase> };
  const best = new Map<string, Candidate>();
  for (const e of events) {
    if (!e.prompt) continue; // redacted by retention
    const asked = e.outcome === "applied" && e.proposalId ? proposedBy.get(e.proposalId) : e;
    if (!asked) continue;
    const rescued = asked.source === "guard" && asked.reason?.startsWith("rescued:");
    let kind: ExportKind | null = null;
    if (e.outcome === "applied") kind = rescued ? "rescued" : "applied";
    else if (e.outcome === "proposed" && rescued && !appliedIds.has(e.proposalId ?? ""))
      kind = "rescued";
    else if (e.outcome === "refused" && e.source === "model" && e.reason !== "safety")
      kind = "refused";
    else if (e.outcome === "answered") kind = "answered";
    else if (e.outcome === "clarified") kind = "clarified";
    if (!kind || !include.has(kind)) continue;

    const thread = asked.detail?.thread ?? null;
    const dedupe = `${e.surfaceId}|${normalizePrompt(e.prompt)}|${thread ? normalizePrompt(thread.question) : ""}`;
    const prev = best.get(dedupe);
    if (prev && PRIORITY[prev.kind] > PRIORITY[kind]) continue;

    const k = kind;
    best.set(dedupe, {
      kind: k,
      event: e,
      make: async () => {
        const prompt = clean(e.prompt as string);
        const history = await historyAt(e, asked.at);
        const locale = asked.detail?.locale ?? e.detail?.locale;
        const base = {
          id: `log-${hash(dedupe)}`,
          surface: e.surfaceId,
          from: k,
          prompt,
          ...(locale ? { locale } : {}),
          ...(history.length ? { history } : {}),
          ...(thread
            ? { thread: { prompt: clean(thread.prompt), question: thread.question } }
            : {}),
        };
        const day = e.at.slice(0, 10);
        if (k === "applied") {
          const ops = await appliedOps(e, asked.at);
          return {
            ...base,
            expect: ops ? { kind: "patch", ops } : { kind: "patch" },
            ...(ops ? { script: [{ kind: "patch", message: "", ops: toModelOps(ops) }] } : {}),
            note: `from the request log (${day}): applied`,
          };
        }
        if (k === "rescued") {
          const category = (asked.reason as string).slice("rescued:".length);
          const ops = e.outcome === "applied" ? await appliedOps(e, asked.at) : null;
          const refusal = {
            kind: "refusal",
            message: `(recorded: the model refused this as ${category})`,
            category,
            detail: { node: asked.detail?.node ?? "", wanted: asked.detail?.wanted ?? "" },
            ops: [],
          };
          return {
            ...base,
            expect: ops ? { kind: "patch", ops } : { kind: "patch" },
            script: [refusal, refusal],
            note: `from the request log (${day}): the model refused this (${category}) although the manifest allows it; the refusal guard proposed it`,
          };
        }
        if (k === "refused") {
          const refusal = {
            kind: "refusal",
            message: e.message ?? "",
            category: e.reason ?? "other",
            detail: { node: e.detail?.node ?? "", wanted: e.detail?.wanted ?? "" },
            ops: [],
          };
          return {
            ...base,
            script: [refusal, refusal],
            expect: {
              kind: "refusal",
              ...(e.reason ? { category: e.reason } : {}),
              ...(e.detail?.node || e.detail?.wanted
                ? {
                    detail: {
                      ...(e.detail?.node ? { node: e.detail.node } : {}),
                      ...(e.detail?.wanted ? { wanted: e.detail.wanted } : {}),
                    },
                  }
                : {}),
            },
            note: `from the request log (${day}): refused as ${e.reason ?? "?"}. Review: if it should work, change expect and fix the manifest.`,
          };
        }
        if (k === "answered")
          return {
            ...base,
            expect: { kind: "answer" },
            script: [{ kind: "answer", message: "", detail: null, ops: [] }],
            note: `from the request log (${day})`,
          };
        return {
          ...base,
          expect: { kind: "clarify" },
          accept: ["patch"],
          note: `from the request log (${day}): asked back`,
        };
      },
    });
  }

  const picked = [...best.values()]
    .sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind] || b.event.at.localeCompare(a.event.at))
    .slice(0, options.max ?? 200);
  const cases = await Promise.all(picked.map((c) => c.make()));
  return { cases, considered: events.length };
}
