---
code: INST-15
id: I_kwDOItGBGs51FT0u
databaseId: 1964326190
number: 19
url: https://github.com/octolab/install/issues/19
title: "ci/cd: fragile pipelines"
issueType: null
labels:
  - "type: bug"
  - "severity: major"
  - "scope: inventory"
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
createdAt: 2023-10-26T20:31:33Z
updatedAt: 2026-12-15T09:37:22Z
lastEditedAt: 2023-10-26T20:32:05Z
closedAt: 2026-12-15T09:37:22Z
---

# ci/cd: fragile pipelines

**Details**

- sparkle installer was updated 6ede73212ff32b9c252acbae617d31970ec33999
- integration and delivery don't related with each other
- checking was failed https://github.com/octomation/install/actions/runs/6659214858
- delivery was succesed https://github.com/octomation/install/actions/runs/6659214847

<!-- 2026-12-15T09:37Z https://github.com/octolab/install/issues/19#issuecomment-7730302584
Integration and delivery no longer run side by side: the per-script checks that raced the deploy are removed (2a55943), and delivery is the one pipeline of this showcase, with the check of its records, the build, the guarded deploy and a smoke test of the deployed site. Closing.
-->
