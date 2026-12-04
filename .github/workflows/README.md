# GitHub Actions

| Workflow | Name | Runs on | Does |
| --- | --- | --- | --- |
| [scripts](#scripts) | Continuous delivery | PR and push to main (`catalog/`, `history/`, `dist/`, `hub/`, `.github/` workflows, actions, scripts and settings), manual | Check the incoming records, build the site and the page of each project from the records, their files of history and `dist/`, deploy it to Pages from main, smoke-test it |
| ci.\<script\> | Continuous integration (\<script\>) | push to main (the script), weekly, manual | Install the script on Linux and compare the version with the latest release |
| ci.vendor | Continuous integration (vendored tools) | PR and push to main (`dist/vendor/`), manual | Install atlas, gh, gum and jq on Linux and macOS, amd64 and arm64, also without a directory under macOS bash 3.2, and compare each version with its pin |
| [runs](#runs) | Workflow runs cleanup | monthly, manual | Delete completed runs, with a dry run |

Schedules are in UTC. `cd.scripts` has none on purpose: GitHub disables a
scheduled workflow after 60 days without activity in the repository, and a
disabled workflow ignores pushes as well. A publication of a project pushes
with the token of the App, and that push runs `cd.scripts`; nothing else
wakes it, and no other catalog is asked. Every workflow ends with a `notify`
job that posts to Slack, under `!cancelled()`; `SLACK_WEBHOOK` is optional,
and an empty value skips the notification. Every external action is pinned
to the full commit SHA of its release tag, with the tag in a trailing
comment, as in octomation/maintainer: `uses: owner/action@<sha> # v1.2.3`. A
moved tag cannot change what builds the scripts; `workflows.test.mjs` stops
the build on a tag, and `.github/settings.json` declares
`sha_pinning_required`, which `site.mjs doctor` compares with the
repository's setting. Every workflow declares its permissions, and the
repository's default token is read-only. Dependabot checks the
`github-actions` ecosystem of the workflows and of `.github/actions/notify`,
weekly; it moves a SHA and its comment together. The check of
`cd.scripts.yml` runs install-action by `npx …#<sha> # vX.Y.Z`, pinned the
same way; `workflows.test.mjs` holds an `npx` pin and a `uses:` of the same
action to one commit. Dependabot does not move an `npx` pin (AGENTS.md, Move
to another version of install-action).

The checks of godownloader, goimports, golangci-lint and sparkle are off:
those projects stay at their last release. The checks of service and tool are
off too: their scripts install nothing until the templates have a release,
and nothing on the page offers them: their names are only listed under
"Older addresses still answer". `.github/settings.json` records all six, so
`node .github/scripts/site.mjs doctor` does not report them.

```mermaid
flowchart LR
  release([a project's release, cd.hub.yml]) -- publish: catalog/name/ and history/name/ --> main[(main)]
  dev([maintainer]) -- PR / push --> main
  main --> scripts
  scripts --> pages[(GitHub Pages: install.octolab.org)]
```

## scripts

[cd.scripts.yml](cd.scripts.yml) builds the site with `hub/build.mjs` and
deploys it to GitHub Pages.

```mermaid
flowchart LR
  check[job check: names, then the check of install-action; fixes the commit] --> tests[tests of hub/ and .github/scripts/]
  tests --> pages[Pages URL and settings]
  pages --> build[hub/build.mjs: page, pages of projects, installers, history/, dist/]
  build --> deploy{main, not a PR?}
  deploy -- yes --> site[(GitHub Pages)] --> smoke[smoke test] --> notify[notify]
  deploy -- no --> skip([artifact only])
```

- **The check runs in a job of its own**, `check`, with a read-only token:
  the package `npx` fetches never shares a workspace with the artifact of
  Pages. It fixes the commit of the run; `build` checks it out, and `deploy`
  smoke-tests against it, not against the head of main at that moment.
- **The admitted names** are compared with the site's own paths
  (`hub/names.mjs`) in every build that has `PUB_INSTALL`: a name admitted
  over `vendor/`, `dotfiles` or `index.json` fails at once. A record under
  such a name stops the build too.
- **The check of the records** is install-action's ([its reference, The check](https://install-action.octolab.org/reference/#the-check)):
  `npx -y github:octomation/install-action#v0.3.3 check --root . --catalog-url https://install.octolab.org`
  (CI pins the commit of that tag), with
  `--gate required` on main. A refusal stops the build and the previous
  deployment stays online. That includes a record whose name `PUB_INSTALL` no
  longer admits: revoked the name, delete `catalog/<name>/` and
  `history/<name>/` in the same change; the skill `revoke` of install-action
  does both (AGENTS.md, End a publisher).
- **The scripts of `dist/`**: a release script that does not check its
  archive, or a vendored tool without its pin, its sums or
  `curl --proto '=https' -sSfL`, stops the build (`hub/dist.mjs`); a file of
  `dist/` on a path the site has itself (`index.html`, `index.json`,
  `404.html`, `hub.css`, `hub.js`, `icon.svg`, `icons/`, `catalog/`,
  `history/`) stops it too. So does a file of history whose installer is
  missing.
- **The neighbours** come from the field `neighbors` of each record, as the
  project passed them at its publication: nothing is fetched. A bad link is a
  warning in the log and no block of that neighbour.
- `Check the Pages settings` reads the Pages configuration with the workflow
  token (`pages: read`) and fails when the source, the domain or Enforce HTTPS
  differ from `.github/settings.json`. After the deployment, the smoke test
  checks the same from outside: `http://install.octolab.org/` and the plain
  address of a script must answer with a permanent redirect to `https://`.
- The smoke test asks the page of every project for the version of its
  record, and downloads every installer of `catalog/`, every installer of an
  earlier layout of `history/` and every served file of `dist/` and compares
  them with the repository, byte for byte: a deployment older than the commit
  fails it. It retries for five minutes while Pages switches deployments.
- PRs build a preview artifact and get no notification.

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
4. Require SHA pins for the repository, as `.github/settings.json` declares:
   `gh api -X PUT repos/octolab/install/actions/permissions -F enabled=true -f allowed_actions=all -F sha_pinning_required=true`.
   Every `uses:` of the workflows and of `.github/actions` is pinned by SHA
   already (`.github/scripts/workflows.test.mjs` refuses a tag), so the
   setting stops nothing that runs here.
5. Dispatch the delivery (`gh workflow run cd.scripts.yml -f reason="first deployment"`),
   then run `node .github/scripts/site.mjs doctor`.

## runs

[cleanup.runs.yml](cleanup.runs.yml) deletes completed workflow runs, without
age or count retention. Scheduled runs target all workflows; a manual run
targets the one selected, `Workflow runs cleanup` by default. Try `dry_run`
first: it deletes nothing.

## Local checks

```sh
node --test --test-concurrency=1 hub/*.test.mjs .github/scripts/*.test.mjs
node hub/scenarios.mjs all
actionlint
```
