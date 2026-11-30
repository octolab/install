[![📦 Install][social.preview]][preview.config]

# 📦 Install

Installation scripts for OctoLab's products, served at
[install.octolab.org](https://install.octolab.org/), with the catalog of what
each one installs.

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

The platforms of each script are on its card at
[install.octolab.org](https://install.octolab.org/); the scripts of
godownloader cover macOS and Linux on amd64 and arm64.

As an alternative, you can use the [Homebrew tap](https://brew.octolab.org/)
for installation.

## 📦 Scripts

What each script installs, from which release, and the project's own site:
[install.octolab.org](https://install.octolab.org/). The tables below are
generated from [docs/catalog.json](docs/catalog.json); how a script joins
them is in [AGENTS.md](AGENTS.md).

<!-- catalog:begin (generated from docs/catalog.json: node .github/scripts/catalog.mjs readme --write) -->

### Tools in active development, each with its own site.

| Script | What it is | Install |
|:-------|:-----------|:--------|
| [maintainer](https://maintainer.octolab.org/) | See all of your open source. Move it every day. | `curl -sSf https://install.octolab.org/maintainer \| sh -s -- -b ~/.local/bin` |
| [Tact Reminders](https://reminders.octolab.org/) | See every deadline coming. | `curl -sSf https://install.octolab.org/reminders \| sh -s -- -b ~/.local/bin` |

### Still served, no longer in active development.

| Script | What it is | Install |
|:-------|:-----------|:--------|
| [godownloader](https://github.com/kamilsk/godownloader) <sup>fork</sup> | Install scripts from a GoReleaser config. | `curl -sSf https://install.octolab.org/godownloader \| sh -s -- -b ~/.local/bin` |
| [goimports](https://github.com/kamilsk/go-tools) <sup>fork</sup> | Go imports, fixed and formatted. | `curl -sSf https://install.octolab.org/goimports \| sh -s -- -b ~/.local/bin` |
| [golangci-lint](https://github.com/kamilsk/golangci-lint) <sup>fork</sup> | Fast linters runner for Go, with looppointer. | `curl -sSf https://install.octolab.org/golangci-lint \| sh -s -- -b ~/.local/bin` |
| [sparkle](https://github.com/withsparkle/service) <sup>earlier project</sup> | A personal development framework and knowledge platform. | `curl -sSf https://install.octolab.org/sparkle \| sh -s -- -b ~/.local/bin` |
| [go-service](https://go-service.octolab.org/) <sup>template</sup> | Template for a typical service written in Go. **Installs nothing today: the template has only a prerelease, and its archives no longer hold the serverctl binary this script asks for.** | `curl -sSf https://install.octolab.org/service \| sh -s -- -b ~/.local/bin` |
| [go-tool](https://go-tool.octolab.org/) <sup>template</sup> | Template for a typical CLI tool written in Go. **Installs nothing today: the template has published no release yet.** | `curl -sSf https://install.octolab.org/tool \| sh -s -- -b ~/.local/bin` |

### One run from a fresh Mac to a working one.

| Script | What it is | Install |
|:-------|:-----------|:--------|
| [dotfiles](https://github.com/kamilsk/dotfiles) <sup>personal setup</sup> | A Mac set up for work, in one run. **Clones over SSH, from git@github.com: it needs a key that GitHub accepts.** | `curl -sSf https://install.octolab.org/dotfiles \| bash` |

### Third-party tools at a version pinned here.

| Script | What it is | Install |
|:-------|:-----------|:--------|
| [atlas](https://atlasgo.io/) | Declarative schema migrations with schema-as-code workflows. | `curl -sSf https://install.octolab.org/vendor/atlas \| bash -s -- ~/.local/bin` |
| [gh](https://cli.github.com/) | GitHub’s official command line tool. | `curl -sSf https://install.octolab.org/vendor/gh \| bash -s -- ~/.local/bin` |
| [gum](https://github.com/charmbracelet/gum) | A tool for glamorous shell scripts. | `curl -sSf https://install.octolab.org/vendor/gum \| bash -s -- ~/.local/bin` |
| [jq](https://jqlang.org/) | Command-line JSON processor. | `curl -sSf https://install.octolab.org/vendor/jq \| bash -s -- ~/.local/bin` |

<!-- catalog:end -->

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
[install-action]: https://github.com/octomation/install-action

<p align="right">made with ❤️ for everyone by <a href="https://www.octolab.org/">OctoLab</a></p>

[social.preview]:   https://cdn.octolab.org/repo/install.png
[preview.config]:   https://socialify.git.ci/octolab/install?description=1&font=Raleway&language=1&name=1&owner=1&pattern=Circuit%20Board&theme=Light
[preview.fallback]: https://socialify.git.ci/octolab/install/image?description=1&font=Raleway&language=1&name=1&owner=1&pattern=Circuit%20Board&theme=Light
