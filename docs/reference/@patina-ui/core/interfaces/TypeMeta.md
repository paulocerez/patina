[Patina API reference](../../../README.md) / [@patina-ui/core](../README.md) / TypeMeta

# Interface: TypeMeta

The closed type DSL used to declare what may be customized.

There is deliberately no URL, HTML, CSS, script or open-object type: a manifest built
from these types cannot open those doors even by mistake.

## Extended by

- [`CollectionDef`](CollectionDef.md)
- [`SlotDef`](SlotDef.md)

## Properties

### aliases?

> `optional` **aliases?**: [`Aliases`](../type-aliases/Aliases.md)

Other words users use for this setting ("Zeitraum", "date filter").

***

### description?

> `optional` **description?**: [`Text`](../type-aliases/Text.md)

Written for the model: what this prop does.

***

### label?

> `optional` **label?**: [`Text`](../type-aliases/Text.md)

Short human name, used in previews and error messages ("Rows per page").
