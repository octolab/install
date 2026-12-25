---
code: INST-17
id: I_kwDOItGBGs8AAAABi-lcZg
databaseId: 6642293862
number: 61
url: https://github.com/octolab/install/issues/61
title: "vendor: investigate removing the vendored tools"
issueType: Task
labels:
  - "type: improvement"
  - "scope: deps"
  - "scope: inventory"
  - "impact: medium"
  - "effort: medium"
assignees:
  - kamilsk
milestone: null
parent: null
issueFields: {}
state: OPEN
stateReason: null
duplicateOf: null
createdAt: 2026-11-27T07:51:00Z
updatedAt: 2026-12-14T15:45:45Z
lastEditedAt: null
closedAt: null
---

# vendor: investigate removing the vendored tools

## Motivation

`dist/vendor/` serves installers of third-party tools (atlas, gh, gum, jq) at
`install.octolab.org/vendor/<tool>`. Keeping them current is a maintenance
cost this repository should not carry: every upstream release needs new
asset names and SHA-256 sums by hand, and the pins are already far behind
(gh 2.40.1 against 2.106.0, gum 0.13.0 against v2, jq 1.7 against 1.8.2).
Until the catalog work they did not even install: the release downloads ran
without `-L` and saved the empty body of GitHub's redirect.

They cannot simply be deleted: `tools install` of the OctoLab Taskfiles
(`bin/lib/tools/tools.bash`, `@install vendor/<tool>`) fetches them, and
`@install` aborts on anything but HTTP 200, so a missing address stops the
whole install.

## Scope

- Inventory every caller of `install.octolab.org/vendor/*`: the Taskfiles of
  octomation/maintainer, octomation/pulse, octomation/tuna,
  octomation/go-module, octomation/go-service, octomation/go-tool,
  octopot/indexit, octopot/telemost, withsparkle/service and the drafts in
  octomation/taskfiles (gh, gum); octopot/lifeos.company (gh, gum, jq);
  octomation/optflow (atlas); anything else a code search finds.
- For each tool, decide what replaces it for those projects (Homebrew,
  `go install`, the upstream installer, or dropping the dependency), and
  whether gum v2 or the newer gh change the commands the Taskfiles use.
- Plan the order: callers first, then the removal of `dist/vendor/`, its
  catalog entries, `ci.vendor.yml` and the vendor kind of `docs/catalog.mjs`.

## Acceptance criteria

- [ ] A list of every caller, with the replacement chosen for each tool.
- [ ] Follow-up tasks for the callers and for the removal, in that order.
- [ ] No address under `install.octolab.org/vendor/` is removed while a known
      caller still fetches it.

## Out of scope

- Moving the pins to newer releases: only if a caller has to stay on
  `dist/vendor/` for a while.
- The scripts of release archives (`maintainer`, `godownloader` and the
  rest) and the dotfiles setup.

<!-- 2026-12-14T15:45Z https://github.com/octolab/install/issues/61#issuecomment-7704721566
Done in part on 2026-12-14. atlas, gh, gum and jq are all in homebrew-core now, so `dist/vendor/`, `ci.vendor.yml` and the vendor kind of the check of `dist/` are removed, and `install.octolab.org/vendor/*` answers 404 after the next deploy. Not done: the callers. `tools install` of the OctoLab Taskfiles (`@install vendor/<tool>` in `bin/lib/tools/tools.bash`) and octomation/optflow (atlas) stop at that step until they install the tools with brew; that move is left open here.
-->
