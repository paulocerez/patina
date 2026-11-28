---

"@patina-ui/core": minor
"@patina-ui/server": minor
"@patina-ui/react": minor
"@patina-ui/cli": minor
---

Make it easier to get right on a new app, and to keep it right with real usage.

- **`patina lint` and `lintManifest`:** deterministic checks for what makes real prompts fail. They flag labels missing in your users' languages (an enum value without a German label is the "Heute" case), sections that start hidden without a name, aliases that name two things, and `sensitive` fields users probably already see (suggesting `privacy: "display"`). They also suggest `keysFrom` for columns that mirror a catalog source. `npx patina lint <file> --locale de,en --fail-on warning` loads TypeScript through your project's tsx; `lintManifest(surface)` works in a test.
- **Aliases:** the other words your users use. They go in `aliases` on nodes (in `defineSurface`), presets, settings and catalog fields, `valueAliases` on enum values and `keyAliases` on collection items, as one list or per language. The refusal guard and answer scoping match them like labels, and the model gets them in a `<vocabulary>` block (only what this user can see). `defineSurface` rejects aliases for things that don't exist.
- **`patina evals export` and `exportEvalCases`:** turn the request log into eval cases. Applied changes become cases that expect the same ops. Refusals the guard overrode become cases that replay the model's mistake. Refusals become regression cases to review, and answered questions become cases too. Each case keeps the user's language, their saved changes at the time and the clarification thread. Every case can replay in CI without an API key (`runEval(…, { scripted: true })`). Prompts are redacted, ids are never written, and re-running only appends new cases.
- The request log records the user's `locale` in `detail` for every request and apply.
- `EvalCase` gains `surface`, and a `patch` expectation without `ops` accepts any valid proposal.
- Patina's chart block labels its `bar` and `line` values in English and German.
