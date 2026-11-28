[Patina API reference](../../../../README.md) / [@patina-ui/server/eval](../README.md) / ExportedCase

# Interface: ExportedCase

## Extends

- [`EvalCase`](EvalCase.md)

## Properties

### accept?

> `optional` **accept?**: [`EvalKind`](../type-aliases/EvalKind.md)[]

Other outcomes that also count as a pass (e.g. refusal for an ambiguous prompt).

#### Inherited from

[`EvalCase`](EvalCase.md).[`accept`](EvalCase.md#accept)

***

### expect

> **expect**: \{ `alternatives?`: [`Op`](../../../core/type-aliases/Op.md)[][]; `kind`: `"patch"`; `ops?`: [`Op`](../../../core/type-aliases/Op.md)[]; \} \| \{ `category?`: `string`; `detail?`: \{ `node?`: `string`; `wanted?`: `string`; \}; `kind`: `"refusal"`; \} \| \{ `kind`: `"clarify"`; `optionsMax?`: `number`; `optionsMin?`: `number`; \} \| \{ `kind`: `"answer"`; `mentions?`: `string`[]; \}

For "patch": ops whose *result* the model's patch must reproduce.

#### Union Members

##### Type Literal

\{ `alternatives?`: [`Op`](../../../core/type-aliases/Op.md)[][]; `kind`: `"patch"`; `ops?`: [`Op`](../../../core/type-aliases/Op.md)[]; \}

##### alternatives?

> `optional` **alternatives?**: [`Op`](../../../core/type-aliases/Op.md)[][]

Other op lists that are also correct (e.g. using an existing preset instead).

##### kind

> **kind**: `"patch"`

##### ops?

> `optional` **ops?**: [`Op`](../../../core/type-aliases/Op.md)[]

Leave out to accept any valid proposal (e.g. cases exported from the request log).

***

##### Type Literal

\{ `category?`: `string`; `detail?`: \{ `node?`: `string`; `wanted?`: `string`; \}; `kind`: `"refusal"`; \}

##### category?

> `optional` **category?**: `string`

The refusal category it must have (e.g. "missing_field").

##### detail?

> `optional` **detail?**: `object`

Detail it must have (as stored in the request log), e.g. { node: "recentCalls", wanted: "summary" }.

###### detail.node?

> `optional` **node?**: `string`

###### detail.wanted?

> `optional` **wanted?**: `string`

##### kind

> **kind**: `"refusal"`

***

##### Type Literal

\{ `kind`: `"clarify"`; `optionsMax?`: `number`; `optionsMin?`: `number`; \}

##### kind

> **kind**: `"clarify"`

##### optionsMax?

> `optional` **optionsMax?**: `number`

At most this many options (every option offered must be possible).

##### optionsMin?

> `optional` **optionsMin?**: `number`

At least this many options.

***

##### Type Literal

\{ `kind`: `"answer"`; `mentions?`: `string`[]; \}

##### kind

> **kind**: `"answer"`

##### mentions?

> `optional` **mentions?**: `string`[]

Labels the answer must mention (e.g. column names).

#### Inherited from

[`EvalCase`](EvalCase.md).[`expect`](EvalCase.md#expect)

***

### from

> **from**: [`ExportKind`](../type-aliases/ExportKind.md)

What happened in production.

***

### history?

> `optional` **history?**: [`Op`](../../../core/type-aliases/Op.md)[][]

Patches already saved for the user before the prompt, oldest first.

#### Inherited from

[`EvalCase`](EvalCase.md).[`history`](EvalCase.md#history)

***

### id

> **id**: `string`

#### Inherited from

[`EvalCase`](EvalCase.md).[`id`](EvalCase.md#id)

***

### ignoreOrder?

> `optional` **ignoreOrder?**: `boolean`

Compare the result without caring about the order of items (when the prompt doesn't say where).

#### Inherited from

[`EvalCase`](EvalCase.md).[`ignoreOrder`](EvalCase.md#ignoreorder)

***

### locale?

> `optional` **locale?**: `string`

The user's language (sent as x-patina-locale), e.g. "de".

#### Inherited from

[`EvalCase`](EvalCase.md).[`locale`](EvalCase.md#locale)

***

### note?

> `optional` **note?**: `string`

#### Inherited from

[`EvalCase`](EvalCase.md).[`note`](EvalCase.md#note)

***

### prompt

> **prompt**: `string`

#### Inherited from

[`EvalCase`](EvalCase.md).[`prompt`](EvalCase.md#prompt)

***

### script?

> `optional` **script?**: `unknown`[]

Raw model outputs, one per call, for `runEval(…, { scripted: true })`: replays a model's
answers (good or bad) to test what Patina does with them, without an API key.

#### Inherited from

[`EvalCase`](EvalCase.md).[`script`](EvalCase.md#script)

***

### surface

> **surface**: `string`

The surface the request was made on (runEval runs one surface at a time).

#### Overrides

[`EvalCase`](EvalCase.md).[`surface`](EvalCase.md#surface)

***

### thread?

> `optional` **thread?**: `object`

The question this prompt answers: sent as `thread`, like the React client does.

#### prompt

> **prompt**: `string`

#### question

> **question**: `string`

#### Inherited from

[`EvalCase`](EvalCase.md).[`thread`](EvalCase.md#thread)

***

### user?

> `optional` **user?**: `string`

Key into `contexts`. Defaults to the first context.

#### Inherited from

[`EvalCase`](EvalCase.md).[`user`](EvalCase.md#user)
