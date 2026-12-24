# Self-control

Open checks that outlive a working session: things to look at later, decisions
that are waiting, and follow-ups that still need an issue. Each item says when
to look, what proves it and what to do if it fails. An item is removed once it
is proven or moved into an issue.

## Watch

### GitHub

- [ ] **When reviewing [#64](issues/issue-64.md)**, compare its acceptance
  criteria with the build introduced in `46c7fbb` and the current deployment.
  Close it with the evidence if all criteria hold. Otherwise record the
  remaining work on the issue.

## Later

- [ ] **The `since` of maintainer.** Its record holds `since: v0.1.0`, the
  oldest release of the same layout, so its installer takes every tag that
  `dist/maintainer` installed. The next publication of maintainer writes the
  record again: unless its workflow passes `since: v0.1.0` to install-action,
  the boundary moves to that tag. Proven when the workflow of
  octomation/maintainer passes it. If the input is missing, update the workflow
  before publishing and verify that the new card preserves the boundary.
