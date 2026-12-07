# Agent guide

This repository is the showcase of the install scripts of OctoLab: the site
[install.octolab.org](https://install.octolab.org/), the installers it serves
and the page that lists them. It is a showcase of type `install` of
[Hugs](https://github.com/octolab/hugs): its records follow contract 1 of
Hugs, and Hugs builds its site. Two things are served:

- **the installer of a published tool**, `catalog/<name>/install.sh`, at
  `https://install.octolab.org/<name>`. It arrives with the project's release,
  written by [octomation/install-action](https://github.com/octomation/install-action),
  next to its card `catalog/<name>/index.json`; the installer of an earlier
  layout of its archives, kept in `history/<name>/`, at its path under
  `https://install.octolab.org/history/`;
- **the showcase's own files of `dist/`**, each at its path: older release
  scripts, vendored tools, a setup script (`dist/vendor/gum` is
  `https://install.octolab.org/vendor/gum`).

The index, `https://install.octolab.org/`, and the page of each card,
`https://install.octolab.org/catalog/<name>/`, each with its twins
(`index.md`, `index.json`) and the feed of releases, are built by Hugs from
the cards, their files of history and `hugs.json`. Nothing on them about a
tool is written here.

## Layout

| Path | Written by | Notes |
| --- | --- | --- |
| `hugs.json` | by hand | The showcase: the contract it accepts (`schema: 1`), its type, `install`, and its site, `https://install.octolab.org`. install-action reads it before it writes here; Hugs builds the site for that site |
| `catalog/<name>/` | install-action, in a project's release (`publish`) | Exactly `index.json`, the card (`#InstallRecord` of the contract), `install.sh`, the installer, and `icon.svg` when the card names it. Facts only: the project, the release, the platforms, the binaries, the layout, the file names of its script and icon, `written_by` and `neighbors`, the links to the project's other channels. No address and no command: Hugs composes them. Never edited here, but to end a publisher |
| `history/<name>/` | install-action, in the same commit as the card | One file per version, `<tag>.json` (`#InstallVersion`): the tag, its commit, the day it came here, the slogan, the release and its note, the platforms, the layout and `installer`, the path of the installer of that version. `install.<layout>.sh`: the installer of an earlier layout, kept when the layout changed. Never edited here, but to end a publisher |
| `dist/<name>` of a release | godownloader, install-action v0.1.0–v0.2.0 | Replaceable: served while the name has no card. Once `catalog/<name>/` exists it is a leftover: not served, named by the check of `dist/` until it is deleted |
| `dist/vendor/<tool>` | by hand | Installers of atlas, gh, gum and jq at a pinned version, for `tools install` of the OctoLab Taskfiles (`bin/lib/tools/tools.bash`, through `@install` of `bin/lib/tools/_.bash`; atlas for octomation/optflow). Each holds the file and the SHA-256 of every platform |
| `dist/dotfiles`, `dist/lookup` and other files | by hand | The site's own: served as they are |
| `.github/scripts/` | by hand | The showcase's own checks: `dist.mjs` checks the scripts of `dist/`; `names.mjs` checks names before admission; `site.mjs` checks Pages, smoke-tests the site against the manifest of the build, serves it locally and reports what is off |
| `.github/workflows/` | by hand | `cd.scripts.yml` checks, builds and deploys |
| `bin/lib/tools/hugs.bash` | by hand | `run site`: the local build (Look at it) |
| `README.md` | by hand | How to install; the list of tools is the site's |

## What the showcase checks, and what Hugs does

The showcase checks its own inventory: the scripts of `dist/`
(`.github/scripts/dist.mjs`), the names admitted in `PUB_INSTALL` against
the paths of the site (`.github/scripts/names.mjs`), and, with the check of
install-action, that every card is a whole pair, agrees with its installer
and is admitted by `PUB_INSTALL`. After the deployment it compares the site
with the build, file by file.

Hugs, taken as an action by the commit of its release, does the rest:

- `check`: `hugs.json`, the layout, every card and file of history against
  contract 1, the files a record names, a card at a tag against the file of
  that version, and no card on a path the site writes for itself;
- `build`: the index, the page of every card with its versions and twins,
  the feed, the installer of every card at `/<name>`, every saved installer
  at its path under `history/`, and every file of `dist/` at its path. A card
  takes the address of a release script of `dist/` only, never a folder of
  `dist/` or another file the showcase keeps; no file of `dist/` takes a path
  of the site itself. The commands on the pages are composed by the rule of
  the type, from the card and the site of `hugs.json`; the links to the
  project's other channels, from `neighbors` of the card and the sites of
  the lock of the family Hugs carries. A neighbour whose showcase is not in
  the lock is not shown. `--manifest` writes the SHA-256 of every file by
  its address on the site.

The page derives no value and corrects none: a wrong one is fixed in the
project (its README, its description and topics on GitHub) and arrives with
its next publication.

### What the catalog promises

1. It does not follow the repositories: a change of the description, topics,
   site, archived state, name or release text reaches the page only when the
   project publishes again (`cd.hub.yml` of the project, by hand: an empty tag
   is the latest stable release).
2. A link to another channel is what the project declared at its
   publication. It may disagree with that channel (one publication passed,
   another failed; a neighbour was revoked). That is allowed; the next
   publication puts it right.
3. No link to a channel, no block of it: never an error of a record, of the
   build or of a publication.
4. A revoked tool leaves this catalog; its installer leaves its address with
   the next deployment. A copy downloaded earlier is not called back: an
   installer is a plain script, and nothing here can reach it.
5. The token of the App in the publication of a project has every permission
   of the installation of the App, as reading `PUB_INSTALL` needs. The
   installation, the App and the projects that hold its credentials are all
   the owner's own.

## Build and deployment

`cd.scripts.yml` runs on every push that changes `catalog/`, `history/`,
`dist/`, `hugs.json`, or the workflows, actions, scripts or settings of
`.github/`, and by hand. A publication pushes with the token of the App, and
that push runs it. In order:

1. in a job of its own, with a read-only token and a workspace that never
   reaches the site: the scripts of `dist/` (`.github/scripts/dist.mjs`,
   [Kinds of scripts](#kinds-of-scripts-of-dist)), then the check of
   install-action:
   `npx -y github:octomation/install-action#<commit> check --root . --gate required`
   (without `--gate` on a pull request). A refusal stops the build; the site
   keeps its last good deployment. A card whose name was revoked while its
   directory is still here is such a refusal, by design: this channel serves
   executable scripts, and only the owner revokes. That job fixes the commit
   the later jobs build, deploy and smoke-test;
2. the tests of `.github/scripts/`, the site of `hugs.json` against
   `.github/settings.json`, and on `main` the Pages domain and settings
   against it too;
3. `check` of Hugs, then its `build` into `_site` with the manifest
   (`uses: octolab/hugs@<commit>`). No record is fetched; Hugs downloads the
   `cue` it checks with, pinned by its SHA-256;
4. the build against this commit: the installers and `dist/` byte for byte,
   a page for every card (`site.mjs inventory`); then the admitted names of
   `PUB_INSTALL` against the paths of that build (`.github/scripts/names.mjs`);
5. the deployment to Pages from `main`, then the smoke test: every file of
   the manifest, byte for byte, but those whose name starts with a dot,
   which the artifact of Pages leaves out.

It runs nothing on a schedule. No daily run, no event between the
showcases, no token for them: the records carry what the page shows of the
neighbours.

## Publications

A project joins this showcase through install-action: its release workflow
publishes its card and installer here. How a project connects — the
workflow, the inputs, the block of its AGENTS.md — is the action's skill,
`skills/install-action/` in
[octomation/install-action](https://github.com/octomation/install-action),
and its reference at
[install-action.octolab.org](https://install-action.octolab.org/). This
showcase writes none of it.

What the showcase and a project share: the name of this repository as the
action's `catalog-repository`, the organization variable `PUB_INSTALL` (name
→ repository id), contract 1 of Hugs, and the check. Before it writes,
`publish` reads `hugs.json` here and refuses when the type is not `install`
or the showcase accepts an older contract than the action writes. The
project passes the links of its other channels to `publish` (input `links`,
from the helper `link` of each action it uses); install-action writes them
into `neighbors`. A publication of a tag older than the card's writes the
file of that version only: the card, the installer and `/<name>` stay.

A card has no derived form in this channel: the first publication of a
project writes its card and the file of its version, and the history of
earlier versions grows by publishing their tags. A project whose
`dist/<name>` installed older tags sets the action's `since` at its first
publication, to the oldest release of the same layout. Until a project
publishes, its `dist/<name>` is served.

### Admit a name

The owner of octolab edits `PUB_INSTALL`, while no publication of the names
it changes runs. Before a name is admitted, the whole candidate value is
compared with this site's own paths, those of a build of this tree
(Look at it):

```sh
v="$(gh variable get PUB_INSTALL --org octolab)"
PUB_INSTALL="$(printf '%s' "$v" | jq -c --arg p <name> '. + {($p): 1}')" node .github/scripts/names.mjs --manifest _site.json
```

A release script of `dist/` under the name is no collision: the card takes
its address. A collision means the name is taken here: the project sets the
action's `name` input to another one. When it passes, the owner runs the
command the action printed in the failed job of the project, which adds the
real repository id, and reruns that job. The check of Hugs refuses a card
under a taken name as well, but only once the card is here.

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
   card it is served again at `/<name>`.
3. Check the working copy with the value the variable has now, by the
   commit of install-action that `cd.scripts.yml` pins:

   ```sh
   PUB_INSTALL="$(gh variable get PUB_INSTALL --org octolab)" npx -y github:octomation/install-action#<commit> check --root . --gate required
   ```

4. Push. Until step 2 is on `main`, every build of the site stops at its
   check, names the card and keeps the last deployment: the signal goes to
   the owner, who revoked.

The links the other channels hold to the revoked tool stay until their next
publication (promise 2). To give a name to another repository: the same,
with the new id added after step 1; the new repository's first publication
writes the rest.

### Move to another version of install-action or of Hugs

The showcase moves first, the projects after it. `cd.scripts.yml` takes Hugs
by `uses: octolab/hugs@<commit> # vX.Y.Z`, which Dependabot moves, and runs
install-action by `npx`, pinned by the commit of its tag, which Dependabot
does not move:

1. If the version brings another contract, move Hugs and install-action
   together, to versions of the same contract, and raise `schema` of
   `hugs.json` in the same commit.
2. Pin the commit of the new tag in the check of `cd.scripts.yml`.
3. Deploy, and only then move the projects' workflows to that version.

## Kinds of scripts of dist/

`.github/scripts/dist.mjs` tells them apart by their content:

| Kind | Recognised by | Checked |
| --- | --- | --- |
| `release`, godownloader | `# Code generated by godownloader on …` | `OWNER` and `REPO`, at least one platform, the archive checked against its checksums |
| `release`, install-action v0.1.0–v0.2.0 | `# generator: octomation/install-action`, with or without `@<version>` | the same, with `CHECKSUM_ALGORITHM` sha256 or sha512 |
| `vendor` | a path under `vendor/` | the pin, one SHA-256 of 64 hex digits per platform, `curl --proto '=https' -sSfL` |
| `script` | any other file that starts with `#!` | nothing: read it before you change it |

A failed check stops the build. A file of `dist/` may not take a path the
site writes for itself (the index and its twins, `feed.xml`, `llms.txt`,
`kit/`, `catalog/`, `history/`, `CNAME`, `.nojekyll`): the build of Hugs
refuses it. No card may take one either. A card takes the address of a
release script only: a card under the name of a vendored tool, a setup
script or another file the site keeps stops the build.

## curl and redirects

A script's address answers 200 itself: the commands of the page, the README
and `@install` of the Taskfiles use `curl -sSf`, and `@install` refuses any
answer but 200, so a redirect of install.octolab.org reaches nobody. A
download from a GitHub release inside a script uses
`curl --proto '=https' -sSfL`: GitHub redirects it to its storage, and without
`-L` curl saves the empty body of the redirect and exits 0. The build refuses
a vendored script without both. `wget -qO-`, the other way of each card,
follows a redirect by default where `curl -sSf` without `-L` does not, so
only an address that answers 200 itself gives both ways the same script.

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

- **A new script of the showcase's own** (a vendored tool, a setup script): write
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
in light and dark, on a wide and a narrow screen. The build needs a checkout
of [octolab/hugs](https://github.com/octolab/hugs), at the commit
`cd.scripts.yml` pins, named by `HUGS` in the environment or in `.env`.
Ports 17840–17843 belong to the local services of OctoLab: never use them
here.

```sh
node --test --test-concurrency=1 .github/scripts/*.test.mjs
HUGS=../hugs ./Taskfile site          # the checks of dist/, then hugs.mjs build into _site, its manifest in _site.json
node .github/scripts/site.mjs inventory --manifest _site.json
node .github/scripts/site.mjs serve _site --port 4173 &
node .github/scripts/site.mjs smoke http://localhost:4173/ --manifest _site.json --retries 0
```

`./Taskfile site` runs, at the root of the repository:

```sh
node .github/scripts/dist.mjs --root .
node "$HUGS/hub/hugs.mjs" build --root . --repository octolab/install --out _site --manifest _site.json
```

`node "$HUGS/hub/hugs.mjs" check --root . --repository octolab/install`
runs the check of Hugs alone.

## Pages and HTTPS

The site is served from the custom domain `install.octolab.org` by GitHub
Pages, built by GitHub Actions, with Enforce HTTPS on. `.github/settings.json`
declares all three; `cd.scripts` refuses to build for another domain, or for
a site of `hugs.json` other than it, checks the settings on GitHub before
every deployment and, after it, checks that every file of the build is served
byte for byte, that unknown paths get 404, that
`http://install.octolab.org/` and the plain address of a script redirect to
`https://`, and that `octolab.github.io/install/` redirects to the domain.
`site.mjs doctor --manifest _site.json` runs the same checks locally (without
`--manifest`, all but the comparison of the files), reports
the default token of workflows when it can write, and lists the workflows
that are off, with the ones `.github/settings.json` keeps off on purpose. The
workflows are described in [.github/workflows/README.md](.github/workflows/README.md).

## Ground rules

- The agent prepares a change in full and hands over its commit message; the
  maintainer reviews, commits and pushes.
- Facts on the page come from the records and their files of history; a
  claim that none of them supports does not go on the page.
- A script is never run on the agent's own machine outside a directory made
  for it, and never with root.
- Nothing is created on GitHub — issues, comments, pull requests, branches,
  tags, releases, variables — without the owner's explicit word.
