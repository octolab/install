[![📦 Install][social.preview]][preview.config]

# 📦 Install

Installation scripts for OctoLab's tools, served at
[install.octolab.org](https://install.octolab.org/), with the page that lists
them.

## 🧩 Installation

```bash
curl -sSf https://install.octolab.org/<script> | sh -s -- -b ~/.local/bin
wget -qO- https://install.octolab.org/<script> | sh -s -- -b ~/.local/bin
```

A script of a release archive, written by [godownloader][] or by
[octomation/install-action][install-action], finds the latest release on
GitHub, or the tag given after the directory, checks the archive against the
checksums the release publishes and installs its binaries into `-b`
(`./bin` by default). A directory you own, as `~/.local/bin`, needs no root;
`/usr/local/bin` usually needs `sudo sh`.

```bash
{fetch} | sh -s -- -h                         # show help
{fetch} | sh -s -- -b ~/.local/bin v1.2.3     # a release other than the latest
{fetch} | sh -s -- -b ~/.local/bin -d         # log each step
```

The platforms of a published tool are on its card at
[install.octolab.org](https://install.octolab.org/); the older scripts of
godownloader cover macOS and Linux on amd64 and arm64.

As an alternative, you can use the [Homebrew tap](https://brew.octolab.org/)
for installation.

## 📦 Scripts

What each installer installs, from which release, and the project's own site:
[install.octolab.org](https://install.octolab.org/); every version each one
installs, with its command: the page of the tool,
`https://install.octolab.org/catalog/<name>/`.
A tool's installer and its card arrive with the tool's release, written by
[octomation/install-action][install-action]; how a project joins, and what
this repository does itself, is in [AGENTS.md](AGENTS.md).

### How the site is made

This repository is a showcase of [Hugs][hugs], of type `install`:

```text
hugs.json                        the showcase: contract 1, type install, its site
ownership.yml                    the installer names: one line per name, the repository it belongs to
catalog/<name>/index.json        the card of a tool, with install.sh and icon.svg
history/<name>/<tag>.json        a version, with a saved installer of an earlier layout
dist/                            the showcase's own scripts and vendored tools
```

The showcase checks its own inventory (the scripts of `dist/`) and, with
install-action's check, that every card agrees with its installer and that
an installer name belongs to one repository, the one its line of
`ownership.yml` gives. Hugs checks the records against its contract and
builds the site: the pages, the installer of every card at `/<name>`, and
`dist/` at its paths. Locally, with a checkout of Hugs:

```bash
HUGS=../hugs ./Taskfile site     # into _site, the manifest of the build in _site.json
```

### Third-party tools at a version pinned here

`dist/vendor/` holds installers of atlas, gh, gum and jq:
`curl -sSf https://install.octolab.org/vendor/<tool> | bash -s -- ~/.local/bin`.

The vendored tools serve the Taskfiles of OctoLab projects, whose
`tools install` fetches them: each script installs one pinned release of the
upstream tool and checks it against the SHA-256 the release publishes.
Elsewhere, prefer the upstream's own installer. Locally:

```bash
alias run=./Taskfile
run @install ./dist/vendor/gum ./bin/{os}/{arch}
run gum --help
```

[godownloader]: https://github.com/kamilsk/godownloader
[hugs]: https://github.com/octolab/hugs
[install-action]: https://github.com/octomation/install-action

<p align="right">made with ❤️ for everyone by <a href="https://www.octolab.org/">OctoLab</a></p>

[social.preview]:   https://cdn.octolab.org/repo/install.png
[preview.config]:   https://socialify.git.ci/octolab/install?description=1&font=Raleway&language=1&name=1&owner=1&pattern=Circuit%20Board&theme=Light
[preview.fallback]: https://socialify.git.ci/octolab/install/image?description=1&font=Raleway&language=1&name=1&owner=1&pattern=Circuit%20Board&theme=Light
