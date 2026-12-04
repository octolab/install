# Self-control

Open checks that outlive a working session: things to look at later, decisions
that are waiting, and follow-ups that still need an issue. Each item says when
to look, what proves it and what to do if it fails. An item is removed once it
is proven or moved into an issue.

## Watch

### After the first publications of the projects

The site has no record yet: `catalog/` and `history/` arrive with the first
publication of each project by install-action v0.3.1.

- [ ] **The pages of the projects answer.** When indexit, maintainer, pulse
  and reminders have published, `https://install.octolab.org/catalog/<name>/`
  answers 200 for each, and `/indexit` and `/pulse` serve their installers.
  The other catalogs link to these pages from the records of these projects.
  If a page is missing, look at the run of `cd.scripts` that the publication
  started.

### GitHub

- [ ] **Stale pull requests of Dependabot are closed.** `docs/` and `deps/`
  are gone and every action is pinned by SHA, so #49–#55, #57, #58, #60,
  #65–#67 and #69 change nothing that exists here. Proven when `gh pr list
  -R octolab/install` shows only the bumps of the pinned actions, as #68
  (`actions/setup-node` 7.2.0).
- [ ] **#63 and #64 are closed.** The build from the records of install-action
  (46c7fbb) replaced the work both describe for the old site. Close each
  with a comment that names the commit.

## Later

- [ ] **The `since` of maintainer.** Its record holds `since: v0.1.0`, the
  oldest release of the same layout, so its installer takes every tag that
  `dist/maintainer` installed. The next publication of maintainer writes the
  record again: unless its workflow passes `since: v0.1.0` to install-action,
  the boundary moves to that tag. Proven when the workflow of
  octomation/maintainer passes it.
- [ ] **#61: removing `dist/vendor/`.** Find its callers first: `tools
  install` of the OctoLab Taskfiles and octomation/optflow.
