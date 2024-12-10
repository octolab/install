# install.octolab.org catalog

The site of [install.octolab.org](https://install.octolab.org/): one page with
every script of `dist/`, and the scripts themselves next to it. Nextra 4 on
Next.js, the stack shared with octolab/homebrew-tap, octopot/indexit,
octomation/maintainer and octomation/pulse. How a script joins the catalog is
in [AGENTS.md](../AGENTS.md#add-a-script).

## Run locally

Use Node 24 (the CI version). From the repository root:

```sh
./Taskfile docs npm ci
./Taskfile docs dev
```

Open the local URL printed by Next.js, normally <http://localhost:3000>. The
development server shows the page only: its commands name
`https://install.octolab.org/`, and it serves no script.

## Demonstrate it as Pages serves it

The page and the scripts together, at one local address, so that a command
copied from the page installs from this machine's copy of `dist/`:

```sh
rm -rf docs/dist
TARGET=static SITE_URL=http://localhost:4173/ ./Taskfile docs build
node .github/scripts/catalog.mjs assemble docs/dist
node .github/scripts/site.mjs serve            # http://localhost:4173/, Ctrl+C to stop
node .github/scripts/site.mjs smoke http://localhost:4173/ --retries 0
```

`site.mjs serve` answers as GitHub Pages does: a script as
`application/octet-stream`, a directory without its slash by a redirect, a
missing path by the site's own 404. The smoke test is the one `cd.scripts`
runs after a deployment, without the checks of the public addresses. Try a
script into a directory of its own:

```sh
dir=$(mktemp -d)
curl -sSf http://localhost:4173/maintainer | sh -s -- -b "$dir/bin"
"$dir/bin/maintainer" version
```

The script still downloads the release from GitHub; only the script comes
from the local server.

## Build

For GitHub Pages:

```sh
TARGET=static SITE_URL=https://install.octolab.org/ ./Taskfile docs build
node .github/scripts/catalog.mjs assemble docs/dist
```

Static output is written to `docs/dist/`; `assemble` copies `../dist/` into
it, each file at its own path, and refuses a path the site already has. Build
into an empty `docs/dist/`: a second `assemble` finds its own copies and
refuses them too. `SITE_URL` is required; add `BASE_PATH=/install` only when
hosting under a path, as on the default `octolab.github.io/install/`. The
[delivery workflow](../.github/workflows/cd.scripts.yml) supplies both: from
the Pages configuration on main, from `.github/settings.json` for PR
previews.

The build reads `../dist`, and asks git for the date of the last commit of
each script; without the history (a shallow clone), the dates are left out.

## Edit the content

| Location | Purpose |
| --- | --- |
| `catalog.json` | The entries of the catalog, its groups and the other catalogs of OctoLab, written by hand |
| `catalog.mjs` | Reads the scripts of `../dist`, joins them with the entries, checks them, renders the README block. No dependencies, shared with `.github/scripts/` |
| `content/index.mdx` | The page: its order of sections and the notes at the end |
| `content/_meta.js` | The navbar: anchors to the sections |
| `components/catalog.jsx` | The sections rendered from the catalog at build time: the first screen, the products, the other groups, the other catalogs |
| `components/shelf.jsx` | The terminal of the first screen: pick a tool, see its commands |
| `components/fetcher.jsx` | curl or wget, one choice for every command of the page |
| `components/copy.jsx` | A command with a button that copies it |
| `app/globals.css` | Shared layouts, kept identical to octopot/indexit |
| `app/brand.css` | The tokens of the site: terminal paper, green-black ink, phosphor accent |
| `app/landing.css` | The page itself |
| `app/layout.jsx` | Site identity and Nextra theme |
| `app/[[...mdxPath]]/page.jsx` | Titles and social metadata |
| `site.mjs` | The public origin, and the origin of the commands |
| `public/` | Favicon, social preview and the icons of the entries in `icons/` |
| `scripts/og.html`, `scripts/og.mjs` | The source of `og.png` and its renderer |

## Social preview image

`public/og.png`, 1733×908 RGB, is the social preview of the page: the
`📦 octolab/install` wordmark, the slogan "OctoLab tools, one line from your
PATH." with its second half in green, and a terminal that installs the first
product with the log lines its script prints. It names no versions, so a
release does not change it. Edit `scripts/og.html`, then render it with
headless Chrome and a copy of `playwright-core` the script can import:

```sh
PLAYWRIGHT_CORE=/path/to/playwright-core/index.js node scripts/og.mjs
```

`CHROME=/path/to/chrome` uses an installed browser instead of the one that
copy of playwright-core expects.

## Change the domain

The site is served from the custom domain `install.octolab.org`;
`octolab.github.io/install/` redirects to it. The build bakes the domain into
asset paths, metadata and every command of the page, and changing it in
Settings → Pages triggers no rebuild. Scripts and pipelines elsewhere name the
domain too, and none of them follows a redirect: `curl -sSf` pipes the
redirect's page into the shell and `@install` of the Taskfiles refuses anything but 200. The
old domain must keep serving the scripts as they are. To change it:

1. Update `pages.cname` in [`.github/settings.json`](../.github/settings.json)
   (remove it for the default domain) and push.
2. Change Settings → Pages → Custom domain to match, and turn Enforce HTTPS on
   again once GitHub has issued the certificate.
3. Rebuild: `gh workflow run cd.scripts.yml -f reason="domain change"`.

The build stops while the two disagree, the deployment is smoke-tested, and
`node .github/scripts/site.mjs doctor` reports a stale site.

## Dependencies

`package.json` and the lockfile follow octolab/homebrew-tap, which follows
octomation/pulse. It pins Zod to `4.1.12` under `nextra-theme-docs` to avoid
[a validation regression](https://github.com/shuding/nextra/issues/5036), and
overrides the xmldom dependency of `speech-rule-engine@4.1.4` with
`@xmldom/xmldom@^0.9.12` for its security fixes. Both reasons, and when to
drop them, are described in the docs README of octomation/pulse; move with it.
Dependabot proposes npm updates of this folder daily.

Search is disabled: static search indexing is not configured.
