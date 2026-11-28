[Patina API reference](../../../README.md) / [@patina-ui/core](../README.md) / lintManifest

# Function: lintManifest()

> **lintManifest**(`m`, `options?`): [`LintFinding`](../interfaces/LintFinding.md)[]

Lints one surface. Takes the manifest from `defineSurface` (before `restrict`), so every
label any user could see is checked.

## Parameters

### m

[`Manifest`](../interfaces/Manifest.md)\<`unknown`\>

### options?

[`LintOptions`](../interfaces/LintOptions.md) = `{}`

## Returns

[`LintFinding`](../interfaces/LintFinding.md)[]
