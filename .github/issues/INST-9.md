---
code: INST-9
id: I_kwDOItGBGs5uHB5b
databaseId: 1847336539
number: 9
url: https://github.com/octolab/install/issues/9
title: "ci/cd: find way to trigger checking workflows when homebrew-tap was updated"
issueType: null
labels:
  - "type: feature"
  - "scope: inventory"
  - "impact: high"
  - "effort: medium"
assignees:
  - kamilsk
milestone: null
parent: null
issueFields: {}
state: CLOSED
stateReason: NOT_PLANNED
duplicateOf: null
createdAt: 2023-08-11T19:43:22Z
updatedAt: 2026-12-15T09:37:18Z
lastEditedAt: null
closedAt: 2026-12-15T09:37:18Z
---

# ci/cd: find way to trigger checking workflows when homebrew-tap was updated

**Motivation:** check consistency.

**Trigger:** https://github.com/octolab/homebrew-tap.

<!-- 2026-12-15T09:37Z https://github.com/octolab/install/issues/9#issuecomment-7730300368
The checks of single installers are gone (2a55943): they were not part of a publication, were kept off by hand and raced the deploy. install-action proves an installation in its own CI, and this showcase checks its records and the deployed site, so there is nothing left to trigger from the tap. Closing as not planned.
-->
