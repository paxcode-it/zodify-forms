# Changesets

Every pull request that changes a published package needs a changeset: a small
markdown file that says which packages change, how (patch / minor / major) and
why. Add one with:

```sh
bun changeset
```

Commit the generated file together with your change. After the pull request is
merged, a "Version Packages" pull request collects all pending changesets,
bumps versions and updates changelogs. Merging that pull request publishes the
changed packages to npm.

See the [Changesets docs](https://changesets.dev) for details.
