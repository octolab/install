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
  octolab/homebrew-tap links to these pages: run its `Documentation delivery`
  by hand and see `Checking links` green. If a page is missing, look at the
  run of `cd.scripts` that the publication started.
- [ ] **The leftovers of `dist/` go.** Once `catalog/maintainer/` and
  `catalog/reminders/` exist, delete `dist/maintainer` and `dist/reminders`
  in a commit of their own: the build warns about each until then.

### GitHub

- [ ] **Stale pull requests of Dependabot are closed.** `docs/` and `deps/`
  are gone and every action is pinned by SHA, so #49–#55, #57, #58, #60,
  #65–#67 and #69 change nothing that exists here. Proven when `gh pr list
  -R octolab/install` shows only the bumps of the pinned actions, as #68
  (`actions/setup-node` 7.2.0).
- [ ] **#63 and #64 are closed.** The build from the records of install-action
  (46c7fbb) replaced the work both describe for the old site. Close each
  with a comment that names the commit.

## Other repositories

- [ ] **Dependabot of the workflows' own actions.** Since 2026-11-28 the
  working copies of about 20 repositories in `~/Development/public` and
  `~/Development/private` hold an uncommitted `.github/dependabot.yml`:
  `directories` with `/.github/actions/*`, weekly on Monday, without
  `open-pull-requests-limit` but for the security-only `limit: 0`. Proven when
  `git status --porcelain .github/dependabot.yml` is empty in each.

## Later

- [ ] **#61: removing `dist/vendor/`.** Find its callers first: `tools
  install` of the OctoLab Taskfiles and octomation/optflow.
