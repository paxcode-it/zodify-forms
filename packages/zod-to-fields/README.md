<h1 align="center">
    Zod To Fields
</h1>
<p align="center">
    <img src="https://raw.githubusercontent.com/paxcode-it/zodify-forms/main/packages/zod-to-fields/zod-to-fields.svg" alt="Logo" height="300" />
</p>

> **<p align="center">
> Automate your form field generation with type safety.
> </br> </br>
> Zod To Fields is a utility that effortlessly creates form fields from Zod schemas, ensuring TypeScript type safety and developer-friendly code completion.</p>**

<p align="center">
    <a href="https://www.npmjs.com/package/zod-to-fields">
        <img src="https://img.shields.io/npm/l/zod-to-fields.svg" alt="License" />
    </a>
    <a href="https://npmjs.org/package/zod-to-fields">
        <img src="https://img.shields.io/npm/dm/zod-to-fields.svg" alt="Downloads" />
    </a>
    <a href="https://npmjs.org/package/zod-to-fields">
        <img src="https://img.shields.io/npm/v/zod-to-fields.svg" alt="Version" />
    </a>
    <a href="https://github.com/paxcode-it/zodify-forms/actions/workflows/ci.yml?query=branch%3Amain">
        <img src="https://img.shields.io/github/actions/workflow/status/paxcode-it/zodify-forms/ci.yml?branch=main" alt="Status" />
    </a>
</p>

## 📚 Table of Contents

1. [Introduction](#introduction)
2. [Features](#features)
3. [Installation](#installation)
4. [Usage](#usage)
   - [Basic Example](#basic-example)
   - [Advanced Usage](#advanced-usage)
5. [API Reference](#api-reference)
6. [Contributing](#contributing)
7. [License](#license)

## 📑 Introduction

This library helps you convert Zod schemas to form fields, reducing boilerplate code and enforcing type safety.

## ⭐ Features

### 🛡️ Strong Type Safety with Zod and TypeScript

Eradicate runtime errors and ensure robust code with our TypeScript-based utility that flawlessly integrates with Zod schemas. Enjoy the benefits of type inference and static type checking in your form fields.

### 🧠 Intelligent Code Completion and Intellisense

Developer-friendly is our middle name! With strong typing, your IDE will become your best friend, providing invaluable code completion and Intellisense suggestions, making your development process faster and error-free.

#### 🎓 Example for Code Completion

With a Zod schema like this:

```typescript
const schema = z.object({
  name: z.string(),
  age: z.number(),
  isActive: z.boolean(),
})
```

The function `createOptions` will offer real-time attribute suggestions based on your Zod schema types.

```typescript
const options = createOptions(schema)
  .withFieldOptions({
    // IDE suggestions here
  })
  .build()
```

## 💻 Installation

Ensure you have the power of Zod To Fields in your project by installing it via your preferred package manager:

```bash
# With npm
npm install zod-to-fields zod

# With Bun
bun add zod-to-fields zod

# With pnpm
pnpm add zod-to-fields zod

# With Yarn
yarn add zod-to-fields zod
```

### Requirements

- **Zod 4.** Schemas from `zod` v4 and `zod/mini` are supported. If you are still on `zod@^3.25`, import your schemas from `zod/v4`. Zod 3 schemas are not supported; use `zod-to-fields@0.1` for those.
- **ESM only.** The package ships ECMAScript modules and requires Node.js 22 or newer (or any modern bundler).
- **TypeScript users** should have `@types/react` installed, because field attributes are typed with React's HTML attribute types. React itself is not required at runtime.

## 🚀 Usage

### 🌱 Basic Example

Generate form fields effortlessly:

```typescript
import { z } from 'zod'
import { ztf } from 'zod-to-fields'

const schema = z.object({
  name: z.string(),
  age: z.number(),
  isActive: z.boolean(),
})

const options = ztf
  .createOptions(schema)
  .withFieldOptions({
    name: { label: 'Full Name' },
    age: { label: 'Your Age', type: 'number' },
    isActive: { label: 'Active Status', type: 'checkbox' },
  })
  .build()

const formFields = ztf.generateFields(schema, options)
// [
//   { id: 'name', name: 'name', label: 'Full Name', tag: 'input', type: 'text' },
//   { id: 'age', name: 'age', label: 'Your Age', tag: 'input', type: 'number', inputMode: 'numeric' },
//   { id: 'isActive', name: 'isActive', label: 'Active Status', tag: 'input', type: 'checkbox' },
// ]
```

Options are optional: `ztf.generateFields(schema)` returns fields with sensible defaults.

## 🧙 Advanced Usage

### Nested Schemas

For nested schemas, you can define a Zod schema as follows:

```typescript
const schema = z.object({
  name: z.string(),
  lastName: z.string(),
  isAdult: z.boolean(),
  phoneNumber: z.string(),
  currency: z.enum(['USD', 'EUR', 'GBP']),
  colors: z.nativeEnum(Colors),
  email: z.string(),
  address: z.object({
    location: z.object({
      longitude: z.number(),
      latitude: z.number(),
    }),
    street: z.string(),
    city: z.string(),
    zip: z.string(),
  }),
})
```

A nested object becomes `{ [key]: { fields, description } }` in the generated array. The description comes from `.describe()` or `.meta({ description })` on the nested object.

### Supported Types

| Zod type                                           | Generated field                             |
| -------------------------------------------------- | ------------------------------------------- |
| `z.string()`                                       | `<input type="text">`                       |
| `z.number()`                                       | `<input type="number" inputMode="numeric">` |
| `z.boolean()`                                      | `<input type="checkbox">`                   |
| `z.enum([...])`, `z.enum({...})`, `z.nativeEnum()` | `<select>` with one option per enum member  |
| `z.object({...})`                                  | Nested `fields` array                       |

Any other type throws an `Unsupported Zod type` error. Recursive object schemas (an object that contains itself, directly or through `z.lazy()`) are not supported and throw a `Recursive schema` error.

Wrappers are looked through, so the field is generated from the underlying type: `.optional()`, `.nullable()`, `.nullish()`, `.default()`, `.prefault()`, `.catch()`, `.readonly()`, `.refine()`, `.transform()`, `.pipe()`, `z.preprocess()` and `z.lazy()`.

### Enums and Native Enums

Enums render as a `select` by default. Option labels are the capitalized enum keys and option values are the enum values. Array enums (`z.enum(['USD', 'EUR'])`), object enums (`z.enum({ small: 's' })`) and native TypeScript enums (`z.nativeEnum(Colors)`) are all supported. Pass your own `options` to override the generated ones.

## 📖 API Reference

### `createOptions`

```typescript
/**
 * Creates and manages field options based on a Zod schema.
 * @param schema The object schema the options belong to.
 * @returns An object containing methods for manipulating field options.
 */
```

#### Usage

```typescript
const options = createOptions(schema)
```

#### Parameters

- `schema`: Your Zod object schema. It is only used to infer the option types.

#### Returns

- `withFieldOptions`: Method for setting field options.
- `build`: Method for building the final options object.

### `withFieldOptions`

```typescript
/**
 * Merges the provided field options with existing options.
 * @param fieldOptions The field options to merge.
 * @returns An object containing methods for further manipulation or to build the options. Chainable.
 */
```

#### Usage

```typescript
const { withFieldOptions, build } = createOptions(schema)
withFieldOptions({
  /* field options */
}).build()
```

#### Parameters

- `fieldOptions`: Object containing the attributes you want to customize.

#### Returns

- Chainable methods for further manipulation.

#### Type Behavior

- `z.string()` will generate field options of type `InputStringFieldOptions`, which is narrowed to allow string types like `text`, `password`, etc. You can override these settings with any other property which is a subset of `Partial<InputHTMLAttributes<HTMLInputElement>>`.

- `z.enum()` and `z.nativeEnum()` will generate field options of type `InputEnumFieldOptions`, allowing you to specify options either as a select dropdown or as radio buttons.

### `build`

```typescript
/**
 * Builds the final options object.
 * @returns The built options object.
 */
```

#### Usage

```typescript
const { build } = createOptions(schema).withFieldOptions({
  /* field options */
})
const finalOptions = build()
```

### `generateFields`

```typescript
/**
 * Generates an array of form elements based on the given Zod schema and options.
 * @param schema The Zod object schema.
 * @param options Additional field options, mirroring the shape of the schema.
 * @returns An array of form fields.
 */
```

#### Usage

```typescript
const fields = generateFields(schema, options)
```

### Other exports

- `zodKeys(schema)`: returns the dot-separated keys of a schema, for example `['name', 'address.city']`.
- `unwrapZodType(schema)`: strips wrappers such as `.optional()` and returns the underlying schema.
- `checkIfFieldsOverlapWithSchema(schemaKeys, fields)`: throws when generated fields and schema keys do not match.
- Type guards for generated fields: `isFormFieldsArray`, `isNestedObjectFieldOptions`, `isInputStringFieldOptions`, `isInputNumberFieldOptions`, `isInputBooleanFieldOptions`, `isInputEnumFieldOptions`.

## 🤝 Contributing

We love community contributions! For guidelines on how to contribute, please see [CONTRIBUTING.md](https://github.com/paxcode-it/zodify-forms/blob/main/CONTRIBUTING.md).

## 📜 License

This project is under the MIT License. See the [LICENSE](LICENSE) file for more details.
