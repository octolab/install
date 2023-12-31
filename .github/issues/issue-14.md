---
code: null
id: I_kwDOItGBGs5zf3r6
databaseId: 1937734394
number: 14
url: https://github.com/octomation/install/issues/14
title: "dev: fake static api"
issueType: null
labels:
  - "type: feature"
  - "scope: code"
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
createdAt: 2023-10-11T13:04:36Z
updatedAt: 2023-10-18T09:55:24Z
lastEditedAt: null
closedAt: null
---

# dev: fake static api

**Motivation:** experiments and automation purposes.

**PoC**

```bash
curl install.octolab.org/lookup | jq '.godownloader' | bash -- -b /usr/local/bin
```

- install.octolab.org/lookup or install.octolab.org/how
- support wget and curl
- friendly for https://github.com/octomation/taskfiles

<!-- 2023-10-18T09:55Z https://github.com/octomation/install/issues/14#issuecomment-1768097103
first step

```bash
curl -sSf https://install.octolab.org/lookup | jq '.godownloader'
{
  "stub": true
}
```
-->
