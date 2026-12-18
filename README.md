<p align="center">
    <img src="zodify-forms.svg" alt="Logo" height="300" />
</p>

# zodify-forms

Type-safe form tooling built on [Zod](https://zod.dev) schemas.

## Packages

| Package                                     | Status                                                                                                | Description                                             |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| [`zod-to-fields`](./packages/zod-to-fields) | [![npm](https://img.shields.io/npm/v/zod-to-fields.svg)](https://www.npmjs.com/package/zod-to-fields) | Turns a Zod schema into an array of form field configs. |
| [`zodify-forms`](./packages/zodify-forms)   | Work in progress, not published                                                                       | React form generator on top of `zod-to-fields`.         |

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

## License

[MIT](./LICENSE)
