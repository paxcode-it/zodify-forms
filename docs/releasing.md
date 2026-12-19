# Releasing

Releases are automatic. Nobody runs `npm publish`.

## The normal flow

1. A pull request that changes a published package includes a changeset
   (`bun run changeset`).
2. When it is merged into `main`, the Release workflow
   (`.github/workflows/release.yml`) opens or updates the **Version
   Packages** pull request. It bumps versions, writes changelogs, removes the
   used changesets and updates `bun.lock`.
3. Merging the Version Packages pull request makes the same workflow run the
   checks, pack the changed packages, publish them to npm with provenance,
   tag them and create GitHub releases.

Several changesets for one package are combined into one version. Only
packages with a changeset are published. Private packages are skipped.

## How the workflow is put together

| Job           | Permissions                       | What it does                                         |
| ------------- | --------------------------------- | ---------------------------------------------------- |
| `select-mode` | read                              | Decides between "version" and "publish".             |
| `version`     | contents and pull requests: write | Maintains the Version Packages pull request.         |
| `pack`        | read                              | Lint, typecheck, test, build, then `changeset pack`. |
| `publish`     | contents: write, id-token: write  | Publishes the packed tarballs through npm OIDC.      |

Only `publish` can mint an npm token, and it does not build anything: it
publishes the tarballs that `pack` produced.

## Trusted publishing

npm trusts this repository's workflow instead of a stored token. On
npmjs.com, each published package needs: Settings → Trusted Publisher →
GitHub Actions, with organization `paxcode-it`, repository `zodify-forms` and
workflow file `release.yml`. Leave "Environment name" empty and tick "Allow
`npm publish`": the workflow publishes directly, and without that the
publisher may only stage a version. After "Set up connection", reload the
page and check that the connection is listed; an unsaved form looks the same
as a saved one until then.

A new connection is "Pending validation" and expires unless it publishes
within two days. The first version published through it was held by npm as a
staged version (2026-12-19, `zod-to-fields@0.2.0`): the workflow reported
success, and the version went live only after it was approved under "Staged
Packages" on npmjs.com, which needs a person and 2FA.

Rules that keep it working:

- Do not add `NPM_TOKEN` or `NODE_AUTH_TOKEN` to the workflow. A token takes
  precedence over OIDC.
- Do not set `registry-url` in `setup-node`.
- `repository.url` in the package's `package.json` has to point at this
  repository.

## Publishing a new package for the first time

A trusted publisher can only be configured for a package that exists on npm.
For a new package (for example `zodify-forms`):

1. In its `package.json`: remove `"private": true`, set `"version"` to the
   first version (for example `0.1.0`), and replace `"workspace:*"`
   dependencies on sibling packages with a semver range (for example
   `"zod-to-fields": "^0.2.0"`). The sibling version has to be on npm
   already.
2. Publish that version by hand, once, from a clean build
   (`bun run build`, then `npm publish --provenance=false` in the package
   folder). Provenance needs CI, so it is off for this one publish; every
   later release from the workflow has it.
3. Configure the trusted publisher for it as above.
4. From then on the normal flow applies, with changesets.

Do not add a changeset for a package while it is private. Changesets skips
private packages and leaves such a changeset in place, and while any
changeset is left the Release workflow keeps preparing a version instead of
publishing.

## If a release fails

- **`ENEEDAUTH` in `publish`**: npm refused the OIDC exchange. The step
  "Show npm authentication log" prints why. `404 ... package not found`
  from `/oidc/token/exchange/` means there is no trusted publisher for the
  package, or its organization, repository or workflow name does not match.
- **`409 ... Cannot publish over previously staged version`**: the version
  is waiting under "Staged Packages" on npmjs.com. Approve it there, then
  re-run the job.
- **The job passed but npm shows the old version**: the version was staged
  (see above), or the registry is still catching up. After an approval the
  tarball took about three minutes to become downloadable.
- **The Version Packages pull request is not updated**: check that the
  `version` job ran, and that Actions are allowed to create pull requests in
  the repository settings.
- **A package was skipped**: it has no changeset, or it is private.

The workflow can be re-run. Publishing a version that already exists on npm
is skipped.

## The site

`.github/workflows/site.yml` builds `demo/` and publishes it to GitHub Pages
on every push to `main`: https://paxcode-it.github.io/zodify-forms/. It needs Pages to be set to "GitHub
Actions" as its source (Settings, Pages), which is done once. The site is
not tied to package versions: it shows the READMEs and `llms.txt` files of
`main`, so merge documentation of a feature together with its release.
