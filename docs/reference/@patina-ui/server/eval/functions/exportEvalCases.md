[Patina API reference](../../../../README.md) / [@patina-ui/server/eval](../README.md) / exportEvalCases

# Function: exportEvalCases()

> **exportEvalCases**(`storage`, `options?`): `Promise`\<\{ `cases`: [`ExportedCase`](../interfaces/ExportedCase.md)[]; `considered`: `number`; \}\>

Builds eval cases from the request log (and history, for the ops users applied).

## Parameters

### storage

[`StorageAdapter`](../../interfaces/StorageAdapter.md)

### options?

[`ExportEvalOptions`](../interfaces/ExportEvalOptions.md) = `{}`

## Returns

`Promise`\<\{ `cases`: [`ExportedCase`](../interfaces/ExportedCase.md)[]; `considered`: `number`; \}\>
