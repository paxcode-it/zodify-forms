# Working in this repository

Notes for coding agents (and people) changing this repo. Users of the library
should read [`packages/zod-to-fields/README.md`](./packages/zod-to-fields/README.md)
or [`llms.txt`](./packages/zod-to-fields/llms.txt) instead.

## What this is

A monorepo for form tooling built on Zod 4 schemas.

| Path                     | What                                                                    | Published            |
| ------------------------ | ----------------------------------------------------------------------- | -------------------- |
| `packages/zod-to-fields` | Framework-agnostic core: schema to field nodes, form state, parsing.    | npm, `zod-to-fields` |
| `packages/zodify-forms`  | React layer: generated forms, typed slots, your components.             | npm, `zodify-forms`  |
| `examples`               | One schema rendered in React, Vue, Svelte and with `zodify-forms`.      | no                   |
| `demo`                   | The site: docs, playground, shadcn/ui demo with render counters.        | GitHub Pages         |
| `docs`                   | Architecture, decisions, releasing, roadmap. Start at `docs/README.md`. | no                   |

## Commands

Run from the repo root. Bun has to be the version in `packageManager`
(`package.json`); older versions cannot read `bun.lock`.

```sh
bun install          # also installs the git hooks
bun run test         # all tests (bun test in packages, Vitest in examples)
bun run typecheck    # tsc, vue-tsc and svelte-check
bun run build        # tsdown build with publint and attw; Vite build of examples
bun run check        # Biome lint and format check (what CI runs)
bun run format       # Biome with fixes
bun run changeset    # describe a change to a published package
```

One package only: `bun test` and `bun run typecheck` inside a package;
`bunx vitest run` inside `examples`. `packages/zodify-forms` tests run in
happy-dom (`__tests__/setup.ts`).

`examples` and `zodify-forms` import the built `dist` of the packages they
depend on. After changing a package, run `bun run build` (or any root
command, Turborepo builds first) before running the tests of its dependents.

## Rules

1. **Test first.** Write the failing test, watch it fail, then write the code.
   Tests show intended use, so prefer the public API over internals.
2. **A change to the public API is four changes:** code with JSDoc and an
   `@example`, the package README, `llms.txt`, and a changeset. A test fails
   when an export is missing from the README or `llms.txt`.
3. **Keep the API small.** One documented way to do each thing. Prefer Zod's
   own features (`.meta()`, `z.discriminatedUnion()`) over new options.
4. **Errors say what to do.** Name the path of the field, the cause and the
   fix.
5. **Library source imports from `zod/v4/core`**, never from `zod`, and tells
   schemas apart with `schema._zod.def.type`. That keeps `zod/mini` working.
   Tests may import `zod`.
6. **No runtime dependencies** in `zod-to-fields`.
7. **Exports need explicit types** (`isolatedDeclarations` is on).
8. **Commits** follow Conventional Commits with a scope: `zod-to-fields`,
   `zodify-forms` or `project`. A hook checks the message and runs Biome on
   staged files.
9. **Never publish by hand.** Releases happen when the "Version Packages"
   pull request is merged. See [`docs/releasing.md`](./docs/releasing.md).

## Things that have gone wrong before

- **Biome and front matter.** `markdown.parser.frontmatter` in `biome.json`
  has to stay on, or Biome rewrites the front matter of changesets and issue
  templates into headings.
- **Biome and `.vue` / `.svelte`.** Biome only sees the script block, so
  unused-variable rules are off for those files. Do not "fix" such warnings
  by deleting imports that the template uses.
- **TypeScript versions.** Packages use TypeScript 7. `examples` pins
  TypeScript 6, because `vue-tsc` does not run on 7 yet.
- **Deprecations do not fail the build.** TypeScript reports deprecated APIs
  only as editor hints. When using a type from `@types/react` or another
  fast-moving package, check its declaration for `@deprecated`.
- **`workspace:` in published packages.** Changesets does not resolve it for
  Bun. A published package depends on a sibling with a plain semver range.
  The private `examples` workspace may use `workspace:*`.
- **Checking lint output.** Look at the exit code of `bunx biome ci`, not
  only at its last line.
- **`Register` is program-wide.** Augmenting `Register` in `zodify-forms`
  types `.meta({ component })` for every file TypeScript checks together.
  The test for it lives in its own project (`__tests__/register`).
- **Exports from test files.** `isolatedDeclarations` rejects an exported
  schema without a type. `zodify-forms` checks tests with a separate
  tsconfig (`__tests__/tsconfig.json`) where the option is off.
- **Components made in factories.** Biome's `noComponentHookFactories` is
  right in general. The suppressions in `zodify-forms/src/create.tsx`
  are for functions that run once per app or once per form.
- **`defaultValue` of a node is a getter.** Spreading a node, or
  `JSON.stringify(node)`, calls the default function of the schema. Compare
  nodes without that key, and read a default through `readDefault`
  (`zod-to-fields/src/form/formValues.ts`), which notices computed ones.
- **A file input cannot be controlled.** The form empties it or hands it a
  file through the element from `field.ref` (`useFileInput`); a component
  that does not pass `ref` on keeps showing a dropped file.
- **React Hook Form hands out new objects.** `useWatch` returns a new value
  whenever the form reports anything, not only when the value changed. An
  effect that depends on it has to compare by content (`useRevalidation`).
- **Zod reports a list that is too long before its items.** With
  `.max(2)` and three rows, the only issue is the one of the array; the
  messages of the rows appear once the list is short enough.
- **A test that submits a form has to fill every required field**, or the
  message it waits for comes with a `Required` it did not expect.
- **The site shows the READMEs.** `demo` renders `packages/*/README.md`
  and publishes `packages/*/llms.txt`, so a change to those files changes
  the site. Relative links in a README are turned into pages of the site or
  files on GitHub (`demo/src/site/markdown.ts`).
- **Tailwind owns short class names.** A wrapper with the class `table` got
  `display: table` from Tailwind. Name your own classes for what they do
  (`table-scroll`).
- **Changesets for private packages** are never consumed, and a leftover
  changeset stops the Release workflow from publishing anything. Both
  packages are public now; this applies to any new package until its first
  publish.
- **Recursive schemas** are rejected on purpose (`Recursive schema at ...`).
  Cycle detection lives in `src/describe/unwrap.ts` and `describeSchema.ts`.

## Where things are

```
packages/zod-to-fields/
  src/index.ts                  the public entry: six functions and the node types
  src/describe/describeSchema.ts schema -> FieldNode tree
  src/describe/types.ts         node types and the Zod GlobalMeta augmentation
  src/describe/unwrap.ts        looking through optional/default/pipe/lazy wrappers
  src/form/formValues.ts        values -> form state
  src/form/parseForm.ts         form state or FormData -> validated result (sync and async)
  src/form/text.ts              text of an input <-> value
  examples/html.ts              framework-free renderer shown in the README
  __tests__/                    bun test; docs.test.ts keeps docs in step with exports
packages/zodify-forms/
  src/index.ts                  Form and useForm bound to plain HTML, createZodifyForms
  src/create.tsx                createZodifyForms, useForm, the slot components
  src/render.tsx                renders a field node with React Hook Form
  src/resolver.ts               resolver on parseFormValuesAsync; where a message is shown
  src/paths.ts                  finds the node for a dot path, through unions
  src/html.tsx                  the built-in plain HTML components
  src/types.ts                  public types, Register, typed paths
  __tests__/readme.test.tsx     the README examples as running code
examples/
  src/schema.ts                 the schema every example renders
  src/shared/form-state.ts      path helpers shared by the three frameworks
  src/{react,vue,svelte}/       the form components
  src/zodify-forms/             the same form with zodify-forms
  tests/scenario.ts             one behaviour spec, run against each framework
demo/
  src/forms.tsx                 shadcn/ui bound to zodify-forms; published as a registry item
  registry.json                 the registry item (`shadcn build` writes public/r)
  src/components/ui, src/lib    generated by the shadcn CLI; Biome skips them
  src/site/                     the pages: Overview, Playground, Docs (READMEs from packages/)
  src/site/presets.ts           schemas of the playground; a test renders each of them
  src/inspector/                render counters, event log, frames around fields
  src/tour.ts                   the scripted walk-through the video is recorded from
  vite.config.ts                emits llms.txt, llms-full.txt and <package>/llms.txt
```
