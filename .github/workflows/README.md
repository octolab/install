# GitHub Actions

| Workflow | Name | Runs on | Does |
| --- | --- | --- | --- |
| [scripts](#scripts) | Continuous delivery | PR and push to main (`dist/`, `docs/`, `README.md`, `Taskfile`, `bin/lib/`, `.github/` workflows, actions, scripts and settings), manual | Check the catalog, build the page, add the scripts, deploy both to Pages from main, smoke-test them, check descriptions, links and releases |
| ci.\<script\> | Continuous integration (\<script\>) | push to main (the script), weekly, manual | Install the script on Linux and compare the version with the latest release |
| ci.vendor | Continuous integration (vendored tools) | PR and push to main (`dist/vendor/`), manual | Install atlas, gh, gum and jq on Linux and macOS, amd64 and arm64, also without a directory under macOS bash 3.2, and compare each version with its pin |
| [runs](#runs) | Workflow runs cleanup | monthly, manual | Delete completed runs, with a dry run |

Schedules are in UTC. `cd.scripts` has none on purpose: GitHub disables a
scheduled workflow after 60 days without activity in the repository, and a
disabled workflow ignores pushes as well. Every workflow ends with a `notify`
job that posts to Slack; `SLACK_WEBHOOK` is optional, and an empty value
skips the notification. Every external action is pinned to the full commit SHA of
its release tag, with the tag in a trailing comment, as in
octomation/maintainer: `uses: owner/action@<sha> # v1.2.3`. A moved tag cannot
change what builds the scripts; `workflows.test.mjs` stops the build on a tag,
and `.github/settings.json` declares `sha_pinning_required`, which
`site.mjs doctor` compares with the repository's setting. Every workflow declares its permissions, and
the repository's default token is read-only. Dependabot checks the
`github-actions` ecosystem of the workflows and of `.github/actions/notify`,
and the npm packages of `docs/`, daily; it moves a SHA and its comment
together.

The checks of godownloader, goimports, golangci-lint and sparkle are off:
those projects stay at their last release. The checks of service and tool are
off too: their scripts install nothing until the templates have a release,
and their cards say so. `.github/settings.json` records all six, so
`node .github/scripts/site.mjs doctor` does not report them.

```mermaid
flowchart LR
  release([a project's release]) -- dist/name --> main[(main)]
  dev([maintainer]) -- PR / push --> main
  main --> scripts
  cron([schedule]) --> runs & ci.maintainer
  scripts --> pages[(GitHub Pages: install.octolab.org)]
```

## scripts

[cd.scripts.yml](cd.scripts.yml) builds the Nextra site in `docs/`, adds the
scripts of `dist/` to it and deploys both to GitHub Pages.

```mermaid
flowchart LR
  tests[script tests] --> catalog[catalog check: entries valid, README block current]
  catalog --> pages[Pages URL and settings: domain, Actions source, Enforce HTTPS]
  pages --> build[npm ci, static export] --> assemble[assemble: dist/ next to the page]
  assemble --> deploy{main, not a PR?}
  deploy -- yes --> site[(GitHub Pages)] --> smoke[smoke test: page, assets, og:image, 404, each card, every script byte for byte, http→https, default domain redirect]
  deploy -- no --> skip([artifact only])
  describe[describe: every script has an entry] --> notify[notify]
  links[links and releases: sites, repositories, catalogs, archives of the latest releases] --> notify
  smoke --> notify
```

- The site is the channel the scripts are installed from. A script without an
  entry in `docs/catalog.json` is therefore deployed all the same, and shown
  as just published; the `describe` job fails until the entry is added
  ([AGENTS.md](../../AGENTS.md#add-a-script)). A broken `docs/catalog.json`
  stops the build: the previous deployment stays online.
- `assemble` refuses a script whose path the site already has (`index.html`,
  `404.html`, `_next/`, `icons/`), so a script never hides a page or the
  reverse.
- The build needs the full history (`fetch-depth: 0`) for the date of each
  script.
- `Check the Pages settings` reads the Pages configuration with the workflow
  token (`pages: read`) and fails when the source, the domain or Enforce HTTPS
  differ from `.github/settings.json`. After the deployment, the smoke test
  checks the same from outside: `http://install.octolab.org/` and the plain
  address of a script must answer with a permanent redirect to `https://`.
- The smoke test downloads every file of `dist/` from the site and compares
  it with the repository, byte for byte: a deployment older than the commit
  fails it. It retries for five minutes while Pages switches deployments.
- The links job fails on a site, release note, repository or catalog that
  does not answer twice, 5 seconds apart; it asks four at a time. A link with
  a fragment, as `https://brew.octolab.org/#maintainer`, also needs its element
  on that page. Its second
  step compares the latest release of each script of release archives with
  the archives the script asks for; a card with a notice is expected to
  fail, and a notice that no longer holds fails the step. Neither blocks the
  deployment; their failure reaches the notification.
- PRs build a preview artifact and get no notification.
- Between pushes nothing runs: a project site that goes down, a release that
  renames its archives or a Pages setting that changes is found by the next
  push, or by hand with `node .github/scripts/site.mjs doctor`,
  `node .github/scripts/catalog.mjs links` and
  `node .github/scripts/catalog.mjs releases`.

### Set up GitHub

Already done for octolab/install; a fresh repository or a fork needs it once:

1. Settings → Pages → Source: **GitHub Actions**; the `github-pages`
   environment must allow deployments from main. Custom domain:
   `install.octolab.org`, declared as `pages.cname` in `.github/settings.json`,
   with Enforce HTTPS on once the certificate is issued.
2. Settings → Actions → Workflow permissions: read repository contents only,
   and do not let workflows approve pull requests.
3. Enable the workflows that GitHub disabled for inactivity:
   `cd.scripts.yml`, `ci.maintainer.yml` and `cleanup.runs.yml`, with
   `gh workflow enable <file> -R octolab/install`. The last two have a
   schedule, so a quiet repository disables them again after 60 days; the
   doctor reports it.
4. Once the SHA-pinned workflows are on main, require SHA pins for the
   repository, as `.github/settings.json` declares:
   `gh api -X PUT repos/octolab/install/actions/permissions -F enabled=true -f allowed_actions=all -F sha_pinning_required=true`.
   Before that push the workflows on main still use tags, and the setting
   would stop them.
5. Dispatch the delivery (`gh workflow run cd.scripts.yml -f reason="first deployment"`),
   then run `node .github/scripts/site.mjs doctor`.

## runs

[cleanup.runs.yml](cleanup.runs.yml) deletes completed workflow runs, without
age or count retention. Scheduled runs target all workflows; a manual run
targets the one selected, `Workflow runs cleanup` by default. Try `dry_run`
first: it deletes nothing.

## Local checks

```sh
node --test .github/scripts/*.test.mjs
node .github/scripts/catalog.mjs check --strict
node .github/scripts/catalog.mjs links
node .github/scripts/catalog.mjs releases
actionlint
```
