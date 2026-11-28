[Patina API reference](../../../README.md) / [@patina-ui/core](../README.md) / CollectionDef

# Interface: CollectionDef

The closed type DSL used to declare what may be customized.

There is deliberately no URL, HTML, CSS, script or open-object type: a manifest built
from these types cannot open those doors even by mistake.

## Extends

- [`TypeMeta`](TypeMeta.md)

## Properties

### aliases?

> `optional` **aliases?**: [`Aliases`](../type-aliases/Aliases.md)

Other words users use for this setting ("Zeitraum", "date filter").

#### Inherited from

[`TypeMeta`](TypeMeta.md).[`aliases`](TypeMeta.md#aliases)

***

### description?

> `optional` **description?**: [`Text`](../type-aliases/Text.md)

Written for the model: what this prop does.

#### Inherited from

[`TypeMeta`](TypeMeta.md).[`description`](TypeMeta.md#description)

***

### hide

> **hide**: `boolean`

***

### item

> **item**: `Record`\<`string`, [`ScalarTypeDef`](../type-aliases/ScalarTypeDef.md)\>

Extra per-item fields the user may set.

***

### keyAliases?

> `optional` **keyAliases?**: `Record`\<`string`, [`Aliases`](../type-aliases/Aliases.md)\>

Other words users use for a key: `{ summary: ["Anrufzusammenfassung"] }`.

***

### keys

> **keys**: `string`[]

Every key that may appear. Fixed by the host.

***

### kind

> **kind**: `"collection"`

***

### label?

> `optional` **label?**: [`Text`](../type-aliases/Text.md)

Short human name, used in previews and error messages ("Rows per page").

#### Inherited from

[`TypeMeta`](TypeMeta.md).[`label`](TypeMeta.md#label)

***

### labels?

> `optional` **labels?**: `Record`\<`string`, [`Text`](../type-aliases/Text.md)\>

Human names for keys ("revenue" → "Revenue"). Trusted host copy.

***

### reorder

> **reorder**: `boolean`

***

### source?

> `optional` **source?**: `string`

Set by `keysFrom`: the catalog source whose fields are the keys.
