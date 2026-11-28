import { describe, expect, it } from "vitest";
import { exportEvalCases, runEval } from "../src/eval.js";
import { createPatinaHandler, memoryStorage } from "../src/index.js";
import { scriptedModel } from "../src/testing.js";
import { type CallsCtx, callsContexts, callsDashboard } from "./fixtures/calls-dashboard.js";

const FALSE_CLAIM =
  "Der Standard-Zeitraum kann nur auf Letzte 7 Tage oder Letzte 30 Tage gesetzt werden.";

/** Production, in miniature: four requests through the real handler. */
async function production() {
  const storage = memoryStorage();
  const model = scriptedModel((_req, prompt) => {
    if (prompt.startsWith("Heatmap"))
      return {
        kind: "patch",
        message: "ok",
        ops: [
          {
            op: "setItem",
            node: "overview",
            prop: "sections",
            key: "heatmap",
            field: "hidden",
            value: true,
          },
        ],
      };
    if (prompt.startsWith("Standard"))
      return { kind: "refusal", message: FALSE_CLAIM, category: "other", ops: [] };
    return {
      kind: "refusal",
      message: "Die Anzahl der Zeilen lässt sich nicht einstellen.",
      category: "missing_setting",
      detail: { node: "recentCalls", wanted: "rowLimit" },
      ops: [],
    };
  });
  const handler = createPatinaHandler<CallsCtx>({
    surfaces: [callsDashboard],
    storage,
    model,
    getContext: () => callsContexts.after ?? null,
    limits: { proposalsPerMinute: 0 },
  });
  const post = async (path: string, body?: unknown) =>
    (
      await handler(
        new Request(`http://t/surfaces/calls.dashboard${path}`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-patina-locale": "de" },
          body: JSON.stringify(body ?? {}),
        }),
      )
    ).json() as Promise<{ kind?: string; proposalId?: string }>;
  const p = await post("/proposals", { prompt: "Heatmap entfernen, Anruf von +49 171 1234567" });
  await post(`/proposals/${p.proposalId}/commit`);
  await post("/proposals", { prompt: "Standard-Zeitraum auf Heute setzen" });
  await post("/proposals", { prompt: "Letzte Anrufe -> hier 10 Elemente anzeigen" });
  await post("/proposals", { prompt: "Was kann ich bei den letzten Anrufen anzeigen?" });
  return storage;
}

describe("exportEvalCases", () => {
  it("turns logged requests into eval cases, redacted and without ids", async () => {
    const storage = await production();
    const { cases } = await exportEvalCases(storage);
    const by = Object.fromEntries(cases.map((c) => [c.from, c]));
    expect(Object.keys(by).sort()).toEqual(["answered", "applied", "refused", "rescued"]);

    expect(by.applied).toMatchObject({
      surface: "calls.dashboard",
      locale: "de",
      prompt: "Heatmap entfernen, Anruf von [number]",
      expect: {
        kind: "patch",
        ops: [
          { op: "set", node: "overview", path: ["sections", "heatmap", "hidden"], value: true },
        ],
      },
    });
    expect(by.rescued).toMatchObject({
      prompt: "Standard-Zeitraum auf Heute setzen",
      expect: { kind: "patch" },
      script: [
        { kind: "refusal", category: "other" },
        { kind: "refusal", category: "other" },
      ],
    });
    // The applied change is history for the requests after it.
    expect(by.rescued?.history).toHaveLength(1);
    expect(by.refused).toMatchObject({
      expect: {
        kind: "refusal",
        category: "missing_setting",
        detail: { node: "recentCalls", wanted: "rowLimit" },
      },
    });
    expect(by.answered).toMatchObject({ expect: { kind: "answer" } });
    expect(JSON.stringify(cases)).not.toMatch(/"u1"|"t1"|userId|tenantId/);
  });

  it("produces cases that replay in CI (scripted), and stable ids", async () => {
    const storage = await production();
    const { cases } = await exportEvalCases(storage);
    const { results } = await runEval(cases, {
      surface: callsDashboard,
      contexts: callsContexts,
      scripted: true,
    });
    for (const r of results) expect(r.pass ? "pass" : `${r.id}: ${r.detail}`).toBe("pass");
    const again = await exportEvalCases(storage);
    expect(again.cases.map((c) => c.id).sort()).toEqual(cases.map((c) => c.id).sort());
  });

  it("filters by kind and can keep prompts as they are", async () => {
    const storage = await production();
    const { cases } = await exportEvalCases(storage, { include: ["applied"], redact: false });
    expect(cases.map((c) => c.from)).toEqual(["applied"]);
    expect(cases[0]?.prompt).toContain("+49 171 1234567");
  });

  it("fails a case meant for another surface instead of running it", async () => {
    const { results } = await runEval(
      [{ id: "x", surface: "other", prompt: "x", expect: { kind: "answer" } }],
      { surface: callsDashboard, contexts: callsContexts, scripted: true },
    );
    expect(results[0]?.detail).toMatch(/surface "other"/);
  });
});
