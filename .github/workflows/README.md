# GitHub Actions

| Workflow | Name | Runs on | Does |
| --- | --- | --- | --- |
| [scripts](#scripts) | Continuous delivery | PR and push to main (`catalog/`, `history/`, `dist/`, `hugs.json`, `.github/` workflows, actions, scripts and settings), manual | Check `dist/` and the incoming records, check and build the site with Hugs, deploy it to Pages from main, smoke-test it against the manifest of the build |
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
weekly; it moves a SHA and its comment together, `octolab/hugs` included.
The check of `cd.scripts.yml` runs install-action by
`npx …#<sha> # vX.Y.Z`, pinned the same way; `workflows.test.mjs` holds an
`npx` pin and a `uses:` of the same action to one commit. Dependabot does
not move an `npx` pin (AGENTS.md, Move to another version of install-action
or of Hugs). A pin not written yet is forty zeros with `# vX.Y.Z`: it names
no commit, so the workflow fails at that step until the real commit is
written; `workflows.test.mjs` lets it pass only until then, and the commit
that writes the real pins drops that exception.

The checks of godownloader, goimports, golangci-lint and sparkle are off:
those projects stay at their last release. The checks of service and tool are
off too: their scripts install nothing until the templates have a release,
and nothing on the page offers them: they are only served at their
addresses. `.github/settings.json` records all six, so
`node .github/scripts/site.mjs doctor` does not report them.

```mermaid
flowchart LR
  release([a project's release, cd.hub.yml]) -- publish: catalog/name/ and history/name/ --> main[(main)]
  dev([maintainer]) -- PR / push --> main
  main --> scripts
  scripts --> pages[(GitHub Pages: install.octolab.org)]
```

## scripts

[cd.scripts.yml](cd.scripts.yml) checks the showcase, builds its site with
the action of [Hugs](https://github.com/octolab/hugs) and deploys it to
GitHub Pages.

```mermaid
flowchart LR
  check[job check: dist/, then the check of install-action; fixes the commit] --> tests[tests of .github/scripts/]
  tests --> pages[Pages URL, settings and the site of hugs.json]
  pages --> hugs[Hugs: check, then build with its manifest]
  hugs --> inventory[the build against the repository]
  inventory --> names[admitted names against the paths of the build]
  names --> deploy{main, not a PR?}
  deploy -- yes --> site[(GitHub Pages)] --> smoke[smoke test: every file of the manifest] --> notify[notify]
  deploy -- no --> skip([artifact only])
```

- **The check runs in a job of its own**, `check`, with a read-only token:
  the package `npx` fetches never shares a workspace with the artifact of
  Pages. It fixes the commit of the run; `build` checks it out, and `deploy`
  smoke-tests against it, not against the head of main at that moment.
- **The scripts of `dist/`**: a release script that does not check its
  archive, or a vendored tool without its pin, its sums or
  `curl --proto '=https' -sSfL`, stops the build
  (`.github/scripts/dist.mjs`). It runs first, in the job `check`.
- **The check of the records** is install-action's ([its reference, The check](https://install-action.octolab.org/reference/#the-check)):
  `npx -y github:octomation/install-action#<sha> check --root .`, with
  `--gate required` on main. A refusal stops the build and the previous
  deployment stays online. That includes a record whose name `PUB_INSTALL` no
  longer admits: revoked the name, delete `catalog/<name>/` and
  `history/<name>/` in the same change; the skill `revoke` of install-action
  does both (AGENTS.md, End a publisher).
- **Hugs** (`uses: octolab/hugs@<sha>`): `check` holds the showcase to its
  contract, `build` writes the site into `_site` and its manifest, the
  SHA-256 of every file by its address. A card or a file of `dist/` on a path
  the site writes for itself, a card on a folder of `dist/` or on a file the
  showcase keeps as its own, a file of history whose installer is missing:
  each stops it. The neighbours come from the field `neighbors` of each card
  and the lock of the family Hugs carries: no record is fetched; Hugs
  downloads the `cue` it checks with, pinned by its SHA-256.
- **The build against the repository** (`site.mjs inventory`): the manifest
  must hold the installer of every card at `/<name>`, every saved installer
  of `history/` and every served file of `dist/` with the SHA-256 of the file
  here, and the page of every card. The build does not vouch for itself.
- **The admitted names** are compared with the paths of that build
  (`.github/scripts/names.mjs`) in every build that has `PUB_INSTALL`: a name
  admitted over `vendor/`, `dotfiles` or `index.json` fails at once, before
  its card arrives.
- `Check the Pages settings` reads the Pages configuration with the workflow
  token (`pages: read`) and fails when the source, the domain or Enforce HTTPS
  differ from `.github/settings.json`; `Check the site of the showcase`, on
  pull requests too, fails when the site of `hugs.json`, which the commands
  of the pages name, differs from it. After the deployment, the smoke test checks the same from outside:
  `http://install.octolab.org/` and the plain address of a script must
  answer with a permanent redirect to `https://`.
- The smoke test downloads every file of the manifest, which the job
  `build` uploads as the artifact `manifest`, and compares it with the build,
  byte for byte: the pages, every installer of `catalog/` and `history/` and
  every served file of `dist/`; not the files whose name starts with a dot,
  which the artifact of Pages leaves out. A deployment older than the commit fails it.
  It retries for five minutes while Pages switches deployments.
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
   then run `node .github/scripts/site.mjs doctor`, with `--manifest` of a
   local build to compare the files too.

## runs

[cleanup.runs.yml](cleanup.runs.yml) deletes completed workflow runs, without
age or count retention. Scheduled runs target all workflows; a manual run
targets the one selected, `Workflow runs cleanup` by default. Try `dry_run`
first: it deletes nothing.

## Local checks

```sh
node --test --test-concurrency=1 .github/scripts/*.test.mjs
HUGS=../hugs ./Taskfile site
actionlint
```
