# Contributing to zodify-forms

Code contributions are very welcome, so if you decide to help improve the library code, thank you! First of all, though, please read the guidelines below.

## Information about the project

This is a monorepo that uses:

- [Bun](https://bun.sh/) as package manager and test runner;
- [Turborepo](https://turbo.build/repo) as build system;
- [TypeScript](https://www.typescriptlang.org/) as primary language;
- [tsdown](https://tsdown.dev/) as library bundler;
- [Biome](https://biomejs.dev/) as linter and formatter;
- [Lefthook](https://lefthook.dev/) as Git hooks manager;
- [Commitlint](https://commitlint.js.org/) as commit message linter;
- [Changesets](https://changesets.dev/) as release manager.

### What you need to install

- `git`;
- [`bun`](https://bun.sh/docs/installation), in the version from the `packageManager` field of [package.json](./package.json);
- Node.js 22 or newer (the TypeScript compiler and the bundler run on Node.js).

### Repository structure

- [`packages/zod-to-fields`](./packages/zod-to-fields): describes Zod schemas as trees of form fields;
- [`packages/zodify-forms`](./packages/zodify-forms): React forms generated from Zod schemas, on top of `zod-to-fields`;
- [`examples`](./examples): the same form in React, Vue, Svelte and with `zodify-forms`.

## How to contribute

### Getting started

Before opening a pull request, please follow the general rule of **opening an issue or discussion first**, using the [issue templates](https://github.com/paxcode-it/zodify-forms/issues/new/choose), that will guide you through the process. You can avoid opening a new issue or discussion if:

- You're correcting a trivial error, like a typo;
- The issue or discussion for the bug you're fixing/feature you're implementing with the PR is already open.

### Development setup

After forking and cloning the repository, create a branch from `main` and install the dependencies in the project root directory:

```sh
bun install
```

This also installs the Git hooks. Useful commands, all run from the root:

```sh
bun run test       # run all tests
bun run typecheck  # typecheck all packages
bun run build      # build all packages
bun run check      # lint and check formatting
bun run format     # fix lint and formatting issues
```

### Committing changes

Each commit message **must** follow the [Conventional Commits](https://www.conventionalcommits.org/) format, for example `fix(zod-to-fields): handle optional enums`. The message is validated by `commitlint` in a `commit-msg` hook, and staged files are formatted by Biome in a `pre-commit` hook.

### Adding a changeset

If your change affects a published package, add a changeset that describes it:

```sh
bun changeset
```

Pick the affected packages and the bump type (`patch` for fixes, `minor` for features, `major` for breaking changes; while a package is below 1.0.0, breaking changes are `minor`), write a short summary for the changelog and commit the generated file with your change. Changes that do not affect users (tests, CI, internal tooling) do not need a changeset.

### Opening a pull request

Open the pull request against `main`. CI runs linting, typechecking, tests and the build on every pull request.

## How releases work

1. Pull requests with changesets are merged into `main`.
2. The Release workflow opens (or updates) a **Version Packages** pull request that bumps versions and updates changelogs.
3. Merging that pull request publishes the changed packages to npm through [trusted publishing](https://docs.npmjs.com/trusted-publishers), tags the release and creates a GitHub release.

Only packages with a changeset are published.
