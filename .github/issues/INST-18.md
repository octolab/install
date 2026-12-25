---
code: INST-18
id: I_kwDOItGBGs8AAAABj3rbFw
databaseId: 6702160663
number: 63
url: https://github.com/octolab/install/issues/63
title: "catalog: show a new installer at once and take its card from the publication"
issueType: Feature
labels:
  - "type: feature"
  - "scope: code"
  - "scope: docs"
  - "impact: medium"
  - "effort: medium"
assignees:
  - kamilsk
milestone: null
parent: null
issueFields: {}
state: CLOSED
stateReason: COMPLETED
duplicateOf: null
createdAt: 2026-11-30T17:24:52Z
updatedAt: 2026-12-07T15:04:13Z
lastEditedAt: 2026-12-07T15:03:57Z
closedAt: 2026-12-07T15:04:13Z
---

# catalog: show a new installer at once and take its card from the publication

## Motivation

A tool's first stable release turned the catalog red until a card was written
here by hand (Tact Reminders v0.1.0, 2026-11-30), and every description was
written twice: once in the project, once in `docs/catalog.json`. A link to
brew.octolab.org or skills.octolab.org stated an intention, and a link check of
another hub could fail this deployment.

The catalog now takes everything about a tool from its publication: the
record `catalog/<name>/index.json`, which octomation/install-action writes in
the project's release, decides the card, and nothing written here does.

## What changed

- The Nextra site of `docs/`, `docs/catalog.json`, its icons and the jobs
  `describe` and `links` are gone. `hub/` builds the page from the records,
  their files of `history/` and the site's own `dist/` (46c7fbb).
- Who may publish is decided by the organization variable `PUB_INSTALL`, and
  the check of install-action runs before the build, with `--gate required`
  on `main`. It refuses invalid and unadmitted records only.
- The links to the neighbours (Homebrew, skills, Go, release notes) come from
  the field `neighbors` of the record, as the project passed them at its
  publication: nothing is fetched and no other hub can fail this one.
- A tool gets a page of its own, `/catalog/<name>/`, with its versions.

## Acceptance criteria

- [x] A first publication of a tool never fails `cd`: an admitted record is
  served and shown at once with its card; only a record the check refuses
  stops the build.
- [x] `docs/catalog.json` is gone: the card of a tool comes from its record
  alone; the scripts of `dist/` without a record are listed by their address.
- [x] A card links the tap, the skills catalog or the Go module only when the
  record's `neighbors` names it; no link check fails `cd`.
- [x] Admission instead of provenance: a record of a name `PUB_INSTALL` does
  not admit for its repository fails the check, and the site keeps its last
  good deployment. The planned `Check provenance` job and `HUB_PROVENANCE`
  are not needed.
- [x] AGENTS.md (Publications) describes how a tool joins: through
  install-action, with its name admitted in `PUB_INSTALL`.

## Out of scope

- The publish logic, the record and its check: octomation/install-action.
- The move of each project to install-action v0.3.1: #64.

<!-- 2026-12-07T15:04Z https://github.com/octolab/install/issues/63#issuecomment-7486188559
Done by 46c7fbb: the catalog is built by hub/ from the records install-action publishes; the acceptance criteria above are adapted to it and met. The move of each project is #64.
-->
