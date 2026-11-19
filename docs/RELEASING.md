# Releasing

## Artifact policy

- dist/ contains the current public installation artifact and development
  outputs.
- The primary installation file is `dist/milky-way-idle-guild-assistant.user.js`.
  Every build also writes `dist/milky-way-idle-guild-credit-optimizer.user.js`
  as a byte-identical compatibility copy for existing links and sync sources.
  Both files are release inputs; repository and release checks reject divergence.
- Keep the existing script identity, Greasy Fork script ID `586873`, update and
  download URLs, and storage keys when changing artifact names. The GitHub
  repository URL and development loader filename remain unchanged.
- releases/vMAJOR.MINOR/ contains every retained historical userscript.
- The historical filename is
  银河奶牛公会信用点性价比-vMAJOR.MINOR.PATCH.user.js.
- Historical artifacts are immutable. Rebuilding the same version with
  different bytes is an error, not an overwrite.
- releases/manifest.json records the semantic-version order, byte size, and
  SHA-256 digest of every retained artifact.
- A normal npm run build never writes to releases/.

## Dry run

Before a release:

```bash
npm run release:dry-run
```

The dry run checks the branch, locally cached upstream state, repository identity,
release whitelist, and ignored local work without changing files or using the
network. It does not prove the current remote state and is not a code handoff gate.

## Release

After explicit approval:

```bash
npm run release
```

The release workflow increments or validates the version, updates the
changelog, runs the full check, creates the one new immutable archive, stages
only allowlisted paths, commits, pushes main, verifies the remote commit, and
waits for Greasy Fork synchronization.

The built-in full check uses compact stage summaries and retains complete
logs under `.workbench/check-*`. Do not manually run each constituent check
again after it succeeds. The release gate still runs after version/changelog
updates and inherits `MWI_ARCHIVE_RELEASE=1`; quick checks and previous local
passes never bypass it. Browser/game verification remains a separate requirement
when the change affects those boundaries.

Never use git add . in this repository.

## Version consistency and interrupted releases

The release script updates `package.json` and both root version fields in
`package-lock.json` together, preserving dependency records. Repository verification
rejects version mismatches. A manually chosen higher package version is synchronized
with the lockfile when the authorized release starts.

Recovery accepts exactly one unpushed commit with a higher version than the local
upstream reference, a package version update, and its corresponding archive. All
changed commit paths must be release-eligible. Tracked working changes and new
publishable files block recovery; unrelated local untracked drafts remain excluded.
Multiple commits or a requested replacement version require manual review.

Before pushing a recoverable commit, the script reruns `check:ci` with archival
disabled, checks current/compatibility/archive bytes and versions, and confirms
that HEAD and the relevant working files did not change during verification.
Any failure prevents push. A recovery dry run only describes this plan; it neither
runs these checks nor pushes. Remote and Greasy Fork verification still follow
an authorized successful push.

## Rollback

Do not rewrite an existing historical artifact. If a published version is
faulty, restore the source in a new commit and publish a higher patch version.
The earlier file remains in releases/ as an accurate record of what was
released.

## Statistics removal

Version 1.2.82 removes installation/activity reporting, its settings, dedicated
permissions and tracking metadata. Publish `docs/GREASY_FORK_DESCRIPTION.md` as
the public introduction alongside the script so it no longer describes reporting
as enabled. The receiver, historical statistics and other assistants are unchanged.

Existing game tabs must reload after upgrading to stop the old script. Automatic
installation still follows the user's script-manager settings; do not promise
silent updates for every installation.

Local analysis artifacts under `output/` are not release inputs or formatting
inputs. Keep them on disk; do not reformat or publish them to pass a code release.
