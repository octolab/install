# Agent guide

This repository is the hub of the install scripts of OctoLab: the site
[install.octolab.org](https://install.octolab.org/), the installers it serves
and the page that lists them. Two things are served:

- **the installer of a published tool**, `catalog/<name>/install.sh`, at
  `https://install.octolab.org/<name>`. It arrives with the project's release,
  written by [octomation/install-action](https://github.com/octomation/install-action),
  next to its record `catalog/<name>/index.json`; the installer of an earlier
  layout of its archives, kept in `history/<name>/`, at its path under
  `https://install.octolab.org/history/`;
- **the hub's own files of `dist/`**, each at its path: older release scripts,
  vendored tools, a setup script (`dist/vendor/gum` is
  `https://install.octolab.org/vendor/gum`).

The page and the page of each project, `https://install.octolab.org/catalog/<name>/`,
are built from the records, their files of history and the hub's own files.
Nothing on them about a tool is written here, and no other catalog is read.

## What writes what

| Path | Written by | Notes |
| --- | --- | --- |
| `catalog/<name>/` | install-action, in a project's release (`publish`) | Exactly `index.json`, the record, `install.sh`, the installer, and `icon.svg` when the record names it. The action owns their format and its check (its [reference](https://install-action.octolab.org/reference/), The record and The check). Never edited here, but to end a publisher. Absent today: no project publishes by the new contract yet |
| `history/<name>/` | install-action, in the same commit as the record | One file per version, `<tag>.json` (`#Version` of the action's schema): the tag, its commit, the day it came here, the slogan, the release and its note, the platforms, the layout and `installer`, the installer of that layout. `install.<layout>.sh`: the installer of an earlier layout, kept when the layout changed. Never edited here, but to end a publisher |
| `dist/<name>` of a release | godownloader, install-action v0.1.0–v0.2.0 | Replaceable: served while the name has no record. Once `catalog/<name>/` exists it is a leftover: not served, reported by the build until it is deleted |
| `dist/vendor/<tool>` | by hand | Installers of atlas, gh, gum and jq at a pinned version, for `tools install` of the OctoLab Taskfiles (`bin/lib/tools/tools.bash`, through `@install` of `bin/lib/tools/_.bash`; atlas for octomation/optflow). Each holds the file and the SHA-256 of every platform |
| `dist/dotfiles`, `dist/lookup` and other files | by hand | The site's own: served as they are |
| `hub/` | by hand | The build of the site: `read.mjs` reads the records with their field `neighbors`, the files of `history/` and `dist/`; `display.mjs` holds the rules of display; `render.mjs` writes the page and the page of each project; `build.mjs` writes the site; `dist.mjs` checks the scripts of `dist/`; `names.mjs` checks names before admission; `scenarios.mjs` builds the states of the redesign on stubs (`hub/stubs/`) |
| `.github/workflows/`, `.github/scripts/` | by hand | `cd.scripts.yml` checks, builds and deploys; `site.mjs` checks Pages, smoke-tests the site, serves it locally and reports what is off |
| `README.md` | by hand | How to install; the list of tools is the site's |

The card of a published tool comes from its record alone: the title, the
line and the description, the emoji or the icon, the site, the repository,
the release and its slogan, the platforms, the binaries, the checksum, the
oldest release the installer installs (`since`), the state of the project.
The links to Homebrew, to the agent skills, to the Go module and to the
release note come from the field `neighbors` of the record: what the project
passed when it published (below). The page of the project lists its versions
from `history/<name>/`. The page derives no value and corrects none: a wrong
one is fixed in the project (its README, its description and topics on
GitHub) and arrives with its next publication.

### The neighbours this catalog shows

Declared here, and in the contract of install-action (`#Neighbors`). A
catalog not in this table is not shown; a field not in it is dropped.

| Key of `neighbors` | Fields | On the page |
| --- | --- | --- |
| `brew` | `url`, `install[]`, `name`, `service` | a link "Homebrew", the command `brew`, `brew services start <name>` when `service` |
| `skills` | `url` | a link "Agent skills" |
| `vanity` | `url`, `install[]` | a link "Go module" and its commands `go install` or `go get` |
| `changelog` | `url`, `slogan` | the release note; the slogan of "what is new" when the record has none |

No key, no block: a missing link fails nothing. A link without a good https
`url` is dropped whole, a bad fact alone, each with a warning of the build.
The release on GitHub comes from `links.release` of the record, whatever the
changelog says. The address of a card here, for the other catalogs, is
`https://install.octolab.org/catalog/<name>/`; its command is
`curl -sSf https://install.octolab.org/<name> | sh -s -- -b ~/.local/bin`.

### What the catalog promises

1. It does not follow the repositories: a change of the description, topics,
   site, archived state, name or release text reaches the page only when the
   project publishes again (`cd.hub.yml` of the project, by hand: an empty tag
   is the latest stable release).
2. The links to the other catalogs are what the project passed at its
   publication. They may disagree with those catalogs (one publication
   passed, another failed; a neighbour was revoked). That is allowed; the next
   publication puts it right.
3. No link to a catalog, no block of it: never an error of a record, of the
   build or of a publication.
4. A revoked tool leaves this catalog; its installer leaves its address with
   the next deployment. A copy downloaded earlier is not called back: an
   installer is a plain script, and nothing here can reach it.
5. The token of the App in the publication of a project has every permission
   of the installation of the App, as reading `PUB_INSTALL` needs. The
   installation, the App and the projects that hold its credentials are all
   the owner's own.

## What the hub does itself

- **Builds the site** (`cd.scripts.yml`) on every push that changes
  `catalog/`, `history/`, `dist/`, `hub/`, or the workflows, actions, scripts
  or settings of `.github/`, and by hand. A publication pushes with the token
  of the App, and that push runs the build. The build:
  1. in a job of its own, with a read-only token and a workspace that never
     reaches the site, checks the admitted names against the site's own
     paths (`hub/names.mjs`) and the incoming records with the check of
     install-action:
     `npx -y github:octomation/install-action#v0.3.1 check --root . --gate required`
     (without `--gate` on a pull request). Only the directories of names,
     each a whole pair, valid by the schema, agreeing with its installer, and
     admitted by `PUB_INSTALL`. A refusal stops the build; the site keeps
     its last good deployment. A record whose name was revoked while its
     directory is still here is such a refusal, by design: this channel serves
     executable scripts, and only the owner revokes. That job fixes the
     commit the later jobs build, deploy and smoke-test;
  2. runs the tests of `hub/` and `.github/scripts/`;
  3. builds the page, the page of each project with its versions, the
     installer of each record at `/<name>`, each installer of an earlier
     layout at its path under `history/`, and every served file of `dist/`
     (`hub/build.mjs`). Nothing is fetched. A script of `dist/` that does not
     check what it downloads stops it (`hub/dist.mjs`,
     [Kinds of scripts](#kinds-of-scripts-of-dist)), and so does a file of
     history whose installer is missing; a file of history the site cannot
     read is a warning, and so is a record whose tag has no file;
  4. deploys to Pages from `main` and smoke-tests the site.
- **Runs nothing on a schedule.** No daily run, no event between the hubs,
  no token for them: the records carry what the page shows of the
  neighbours.

## Publications

A project joins this hub through install-action: its release workflow
publishes its record and installer here. How a project connects —
the workflow, the inputs, the block of its AGENTS.md — is the action's
skill, `skills/install-action/` in
[octomation/install-action](https://github.com/octomation/install-action),
and its reference at
[install-action.octolab.org](https://install-action.octolab.org/). This hub
writes none of it.

What the hub and a project share: the name of this repository as the
action's `catalog-repository`, the organization variable `PUB_INSTALL` (name
→ repository id), the schema of a record and of a file of history, and the
check. The check runs here before every build. The project passes the links
of its other catalogs to `publish` (input `links`, from the helper `link` of
each action it uses); install-action cuts them to the table above and writes
`neighbors`. A publication of a tag older than the record's writes the file
of that version only: the record, the installer and `/<name>` stay.

### Admit a name

The owner of octolab edits `PUB_INSTALL`, while no publication of the names
it changes runs. Before a name is admitted, the whole candidate value is
compared with this site's own paths:

```sh
v="$(gh variable get PUB_INSTALL --org octolab)"
PUB_INSTALL="$(printf '%s' "$v" | jq -c --arg p <name> '. + {($p): 1}')" node hub/names.mjs
```

A release script of `dist/` under the name is no collision: the record takes
its address. A collision means the name is taken here: the project sets the
action's `name` input to another one. When it passes, the owner runs the
command the action printed in the failed job of the project, which adds the
real repository id, and reruns that job.

### End a publisher, revoke a name

**The skill of install-action revokes** (`revoke`, run by the owner through an
agent, with the owner's `gh`; its token may write the variables of the
organization). Given the name and the reason, it removes the name from
`PUB_INSTALL` first, so no new publication passes; then, in one commit here,
removes `catalog/<name>/` and `history/<name>/`, runs the same check as the
build, and names what was revoked and why in the message: the commit is the
audit. Run again, it finishes what an interrupted run left. In this order
when done by hand:

1. Remove the name from `PUB_INSTALL`.
2. In one commit here: remove `catalog/<name>/` and `history/<name>/`, and
   `dist/<name>` if a leftover of an older script is still there: without a
   record it is served again at `/<name>`.
3. Check the working copy with the value the variable has now:

   ```sh
   PUB_INSTALL="$(gh variable get PUB_INSTALL --org octolab)" npx -y github:octomation/install-action#v0.3.1 check --root . --gate required
   ```

4. Push. Until step 2 is on `main`, every build of the site stops at its
   check, names the record and keeps the last deployment: the signal goes to
   the owner, who revoked.

The links the other catalogs hold to the revoked tool stay until their next
publication (promise 2). To give a name to another repository: the same,
with the new id added after step 1; the new repository's first publication
writes the rest.

### Move to another version of install-action

The hub moves first, the projects after it. The check of `cd.scripts.yml`
runs the action by `npx`, pinned by the commit of its tag; Dependabot does
not move an `npx` pin, so this is by hand:

1. If the version brings a new `schema` number of a record or of a file of
   history, teach `hub/read.mjs` that number, with a test of its values; a
   record of a number the hub does not read stops the build.
2. Pin the commit of the new tag in the check of `cd.scripts.yml`, in one
   commit with step 1.
3. Deploy, and only then move the projects' workflows to that version.

## Kinds of scripts of dist/

`hub/dist.mjs` tells them apart by their content:

| Kind | Recognised by | Checked |
| --- | --- | --- |
| `release`, godownloader | `# Code generated by godownloader on …` | `OWNER` and `REPO`, at least one platform, the archive checked against its checksums |
| `release`, install-action v0.1.0–v0.2.0 | `# generator: octomation/install-action`, with or without `@<version>` | the same, with `CHECKSUM_ALGORITHM` sha256 or sha512 |
| `vendor` | a path under `vendor/` | the pin, one SHA-256 of 64 hex digits per platform, `curl --proto '=https' -sSfL` |
| `script` | any other file that starts with `#!` | nothing: read it before you change it |

A failed check stops the build. A file of `dist/` may not take a path the
site has itself (`RESERVED` of `hub/build.mjs`: `index.html`, `index.json`,
`404.html`, `hub.css`, `hub.js`, `icon.svg`, `icons`, `catalog`, `history`).
No name of a record may be one of them either. A record takes the
address of a release script only: a record under the name of a vendored
tool, a setup script or another file the site keeps stops the build. The
page lists the
names of the served scripts under "Older addresses still answer" until
their project publishes a record.

## curl and redirects

A script's address answers 200 itself: the commands of the page, the README
and `@install` of the Taskfiles use `curl -sSf`, and `@install` refuses any
answer but 200, so a redirect of install.octolab.org reaches nobody. A
download from a GitHub release inside a script uses
`curl --proto '=https' -sSfL`: GitHub redirects it to its storage, and without
`-L` curl saves the empty body of the redirect and exits 0. The build refuses
a vendored script without both.

## Vendored tools

`dist/vendor/<tool>` is written by hand, in the shape of `dist/vendor/gum`:
`local version=… tag=… src=https://github.com/<owner>/<repo>`, one line
`<os>/<arch>) file=<asset> sum=<sha256> ;;` per platform, the download into a
temporary directory, the comparison with the sum, then the install. A tool
that is not released on GitHub, as atlas, has `local version=… src=https://<server>`
without a tag, and downloads `${src}/${file}`. The scripts take `[-f] [dir]`
and refuse any other option. To move a tool to another release:

1. Take the asset names and their SHA-256 from the checksum file of the
   release (`gh release download <tag> -R <owner>/<repo> -p '*checksums*'`),
   or from the `.sha256` file the server publishes next to the binary, never
   from a download of your own.
2. Change the version in the header, `version`, `tag` and the four lines of
   the table.
3. Run it into a temporary directory on this machine and see the version;
   `ci.vendor.yml` installs it on Linux and macOS, amd64 and arm64.
4. Check that the Taskfiles that call it still work with the new release:
   a major release of gum or gh may change the commands they use.

A new vendored tool needs a caller first: nothing is vendored for the page
alone.

## Change a script of dist/

- **A new script of the hub's own** (a vendored tool, a setup script): write
  it into `dist/` in its own commit; never run it on your machine outside a
  directory made for it, never with root. It is served from the next build.
- **A tool that published its record:** delete its `dist/<name>`, now a
  leftover, in its own commit: `chore(<name>): drop the leftover of dist/`.
- **A renamed script:** the old address is what people have in their notes
  and pipelines. Keep the old file until nobody needs it, or replace it with
  a script that prints the new address and fails.
- **A removed script:** delete its file in one commit. Its address answers
  404 from the next deployment.

## Look at it

Build the site as Pages will serve it, serve it, smoke-test it and open it,
in light and dark, on a wide and a narrow screen. Ports 17840–17843 belong to
the local services of OctoLab: never use them here.

```sh
node --test --test-concurrency=1 hub/*.test.mjs .github/scripts/*.test.mjs
node hub/build.mjs --root . --out _site
node .github/scripts/site.mjs serve _site --port 4173 &
node .github/scripts/site.mjs smoke http://localhost:4173/ --retries 0
```

The states of the hub build on stubs, without the network:
`node hub/scenarios.mjs all` writes each into `hub/out/<scenario>/`
(`as-is`: this tree; `target`, `mixed`: the records and files of history of
`hub/stubs/`; `no-neighbours`; `history`: earlier versions and a saved
installer). With `--install-action <a checkout of octomation/install-action>`
they also run `cue vet` of the records and of the files of history by its
schemas and its check of the records, the names of the stubs admitted by
`hub/stubs/PUB_INSTALL.json`; without it those are skipped. The stubs carry the links of the neighbours
as each neighbour gives them.

## Pages and HTTPS

The site is served from the custom domain `install.octolab.org` by GitHub
Pages, built by GitHub Actions, with Enforce HTTPS on. `.github/settings.json`
declares all three; `cd.scripts` refuses to build for another domain, checks
the settings on GitHub before every deployment and, after it, checks that
the page, its assets and the page of every project with the version of its
record answer, that every installer, every installer of an earlier layout and
every served file is served byte for byte, that unknown paths get the site's
own 404, that `http://install.octolab.org/` and the plain address of a script
redirect to `https://`, and that `octolab.github.io/install/` redirects to
the domain. `site.mjs doctor` runs the same checks locally, reports the
default token of workflows when it can write, and lists the workflows that
are off, with the ones `.github/settings.json` keeps off on purpose. The
workflows are described in [.github/workflows/README.md](.github/workflows/README.md).

## Owner's steps

The move to the new contract of install-action, in this order (the hub
moves first, the projects after it):

1. **Pin install-action by SHA**, the commit of its tag v0.3.1: the check
   of `cd.scripts.yml` runs `npx …#<sha> # v0.3.1` (npm takes a commit in a
   git reference). The texts
   that show the command (this file, `.github/workflows/README.md`) keep the
   tag as an example.
2. **Commit the change of this branch.**
3. **Turn on `sha_pinning_required`** once the commit of step 2 is on main,
   as `.github/settings.json` declares (`.github/workflows/README.md`, Set up
   GitHub, step 4). Off on GitHub today: until then a tag in `uses:` still
   runs.
4. **Add pulse to `PUB_INSTALL`** before pulse's first publication. Skipped: that
   publication is refused, and the action prints the command to the owner.
5. **Give the App Variables: read** and accept its request of permissions:
   `publish` reads `PUB_INSTALL` with the token of the App.
6. **Move the projects** to install-action v0.3.1 (its skill: `cd.hub.yml`,
   `check` in CI). Until a project does, its `dist/<name>` is served and named
   on the page. A project whose `dist/<name>` installed older tags sets the
   action's `since` at its first publication, to the oldest release of the
   same layout: without it the record takes the address and a pinned older
   tag is refused. maintainer: `since: v0.6.2` today; finding its oldest
   release of that layout is a debt.
7. **After a project's first record, delete its `dist/<name>`** (a leftover;
   the build warns until then).
8. **Filling the history at once** is not needed: a record has no derived
   form in this channel, and the first publication of each project writes the
   file of its version. The history of earlier versions grows by publishing
   their tags (an older tag writes its own file only).

## What changed against the previous hub

- **Gone:** the Nextra site of `docs/` with its npm dependencies and its
  Dependabot entry; the manual catalog `docs/catalog.json` and its icons
  `docs/public/icons/`; the social preview `docs/public/og.png`;
  `.github/scripts/catalog.mjs` and its tests and fixtures (the check of
  `docs/catalog.json`, the README block, the assembly, the links and the
  releases); the job `describe` that failed until every script had an entry;
  the job `links`, which asked every site, release note and release the
  page linked; `bin/lib/docs/`; the generated catalog block of `README.md`.
- **In their place:** the records of install-action, with their field
  `neighbors`, and their files of history are the page's only sources about
  a tool; the check of install-action stops a bad record; a project
  refreshes its card by publishing again; `hub/dist.mjs` keeps
  the checks of the scripts of `dist/` that `catalog.mjs` made, the
  platforms included; `hub/names.mjs` keeps the check before admission, now
  in every build.
- **Lost, with nothing in their place:** nothing looks for a newer release,
  so a publication that did not run, or failed, is no longer reported
  (`releases` did); no link of the page is asked
  whether it answers (`links` did); the tags of `dist/vendor/*` are no longer
  compared with their releases, nor atlas's files with its server, on a
  schedule: `ci.vendor` installs them on a push to `dist/vendor/` only.
- **Still by hand, and why:** the scripts of `dist/` that are the hub's own
  (vendored tools, the setup script): no project publishes them; the texts of
  the page (`hub/render.mjs`): they describe the hub, not a tool;
  `PUB_INSTALL`: the owner's to give.

## Ground rules

- The agent prepares a change in full and hands over its commit message; the
  maintainer reviews, commits and pushes.
- Facts on the page come from the records and their files of history; a
  claim that none of them supports does not go on the page.
- A script is never run on the agent's own machine outside a directory made
  for it, and never with root.
- Nothing is created on GitHub — issues, comments, pull requests, branches,
  tags, releases, variables — without the owner's explicit word.
