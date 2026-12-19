<p align="center">
    <img src="zodify-forms.svg" alt="Logo" height="300" />
</p>

# zodify-forms

Type-safe form tooling built on [Zod](https://zod.dev) schemas.

## Packages

| Package                                     | Status                                                                                                | Description                                                                       |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [`zod-to-fields`](./packages/zod-to-fields) | [![npm](https://img.shields.io/npm/v/zod-to-fields.svg)](https://www.npmjs.com/package/zod-to-fields) | Describes a Zod schema as a tree of form fields.                                  |
| [`zodify-forms`](./packages/zodify-forms)   | [![npm](https://img.shields.io/npm/v/zodify-forms.svg)](https://www.npmjs.com/package/zodify-forms)   | React forms generated from Zod schemas, with typed slots and your own components. |

<p align="center">
    <img src="docs/media/zodify-forms-demo.gif" alt="A Zod schema, the shadcn/ui form generated from it, and counters showing that typing renders only the field that is typed in" />
</p>

## Demo

[`demo/`](./demo) is the form in the animation: `zodify-forms` with [shadcn/ui](https://ui.shadcn.com) components and a counter of renders on every field. Run `bun run --cwd demo dev`. The video is in [`docs/media`](./docs/media).

## Examples

[`examples/`](./examples) renders the same schema as a form in React, Vue and Svelte and with `zodify-forms`, with conditional fields, array rows and validation. Run `bun run --cwd examples dev` to see them side by side.

## Development

This is a [Bun](https://bun.sh) workspace orchestrated with [Turborepo](https://turbo.build/repo).

```sh
bun install        # install dependencies and git hooks
bun run test       # run all tests
bun run typecheck  # typecheck all packages
bun run build      # build all packages (also runs publint and attw)
bun run check      # lint and check formatting with Biome
bun run format     # fix lint and formatting issues
```

Releases are managed with [Changesets](https://changesets.dev). See [CONTRIBUTING.md](./CONTRIBUTING.md) for the full workflow.

Project documentation (architecture, decisions, releasing, roadmap) is in [`docs/`](./docs). Coding agents should start with [`AGENTS.md`](./AGENTS.md).

## License

[MIT](./LICENSE)
