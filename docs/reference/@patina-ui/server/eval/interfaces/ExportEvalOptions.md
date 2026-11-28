[Patina API reference](../../../../README.md) / [@patina-ui/server/eval](../README.md) / ExportEvalOptions

# Interface: ExportEvalOptions

## Properties

### include?

> `optional` **include?**: [`ExportKind`](../type-aliases/ExportKind.md)[]

Which requests become cases. Default: applied, rescued, refused, answered.

***

### max?

> `optional` **max?**: `number`

At most this many cases. Default 200.

***

### redact?

> `optional` **redact?**: `false` \| ((`prompt`) => `string`)

Redacts each prompt. Default: emails, links, IBANs and numbers. `false` keeps them.

***

### since?

> `optional` **since?**: `string`

***

### surfaceId?

> `optional` **surfaceId?**: `string`

***

### tenantId?

> `optional` **tenantId?**: `string`

***

### until?

> `optional` **until?**: `string`
