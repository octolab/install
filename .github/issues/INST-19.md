---
code: INST-19
id: I_kwDOItGBGs8AAAABlNcWpg
databaseId: 6792091302
number: 64
url: https://github.com/octolab/install/issues/64
title: "catalog: move to install-action v0.3.1: take a publication by its contract and nothing else"
issueType: Feature
labels:
  - "type: feature"
  - "scope: code"
  - "scope: docs"
  - "impact: high"
  - "effort: medium"
assignees:
  - kamilsk
milestone: null
parent: null
issueFields: {}
state: OPEN
stateReason: null
duplicateOf: null
createdAt: 2026-12-04T12:30:22Z
updatedAt: 2026-12-25T11:03:27Z
lastEditedAt: 2026-12-25T11:03:27Z
closedAt: null
---

# catalog: move to install-action v0.3.1: take a publication by its contract and nothing else

## Motivation

octomation/install-action is the only thing a project and this catalog share.
A project names this repository to it; the action writes `catalog/<name>/`
(the record `index.json`, the installer `install.sh`, the icon when the
record names one) and `history/<name>/` (a file per version) in one commit,
once `PUB_INSTALL` admits the name for the project's repository id.

This catalog takes a publication by that contract and stays out of how the
action makes it. The hub moved first (46c7fbb, install-action v0.3.1); the
projects move after it.

## Logic

1. **Admit.** The owner of octolab checks the candidate value of `PUB_INSTALL`
   with `hub/names.mjs` against this site's own paths, then adds the name with
   the command the action prints.
2. **Receive.** A project's release pushes `catalog/<name>/` and
   `history/<name>/`. The push starts `cd.scripts`.
3. **Check.** Before the build, `install-action check` (pinned by commit)
   vets every record and file of history, the files of each directory and the
   admission; `--gate required` where the site is deployed. This repository
   writes none of those rules.
4. **Show.** The card and the page `/catalog/<name>/` come from the record and
   its files of history.
5. **Serve.** `/<name>` serves `catalog/<name>/install.sh` byte for byte, else
   the file of `dist/` at that path.

## Acceptance criteria

The hub:

- [x] `cd.scripts` runs install-action's check by `npx` pinned to the commit
  of v0.3.1, on every push to `catalog/**` and `history/**`, with `--gate
  required` on `main` and without it on a pull request.
- [x] No file of this repository parses an installer of `catalog/` or imports
  the action's modules: the site reads a record as JSON by its `schema`
  number and serves the installer as it is.
- [x] A refused record stops the build, and the site keeps its last good
  deployment.
- [x] `https://install.octolab.org/<name>` serves `catalog/<name>/install.sh`
  byte for byte, and the smoke test compares with that file.
- [x] A replaceable `dist/<name>` is served while the name has no record; once
  the record exists it is a leftover, not served, and a warning of the build.
- [x] `hub/names.mjs` compares the admitted names with this site's own paths
  in every build.
- [x] The card of a published tool comes from its record and nothing written
  here; the commands name this site's own address.
- [x] AGENTS.md says what writes `catalog/` and `history/`, how a name is
  admitted, how a publisher is ended or a name revoked, how the contract is
  moved and what stays this site's own.

The projects:

- [ ] maintainer, indexit, pulse and reminders publish with
  install-action v0.3.1 and `catalog-repository: octolab/install`. A project
  whose `dist/<name>` installed older tags sets `since` at its first
  publication (maintainer: `v0.6.2`).
- [ ] `https://install.octolab.org/catalog/<name>/` answers 200 for each, and
  octolab/homebrew-tap's link check passes.
- [x] After its first record, the leftover `dist/<name>` is deleted
  (maintainer, reminders).

## Out of scope

- The installer, the record, the gate and the check themselves:
  octomation/install-action.
- The vendored tools and the setup script in `dist/`: the catalog's own.
- The variables of the other hubs.
