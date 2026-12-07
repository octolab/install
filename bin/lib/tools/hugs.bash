# shellcheck source=../git/core.bash    # @root
# shellcheck source=../utils/print.bash # @fatal

# The site, built as cd.scripts.yml builds it: the checks of dist/, then the
# build of Hugs from a checkout of octolab/hugs named by HUGS (in the
# environment or in .env). The site goes into _site at the root of the
# repository, or into the folder given; its manifest next to it, <out>.json.
# Example: HUGS=../hugs run site
# Example: HUGS=../hugs run site /tmp/install-site
site() {
  [ -n "${HUGS:-}" ] || @fatal 'HUGS names no checkout of octolab/hugs: clone it and set HUGS=<its folder>, in the environment or in .env'
  [ -f "${HUGS}/hub/hugs.mjs" ] || @fatal "${HUGS}: no hub/hugs.mjs, is it a checkout of octolab/hugs?"

  local root out
  root=$(@root)
  out=${1:-${root}/_site}
  node "${root}/.github/scripts/dist.mjs" --root "${root}"
  node "${HUGS}/hub/hugs.mjs" build \
    --root "${root}" \
    --repository "${REPOSITORY:-octolab/install}" \
    --out "${out}" \
    --manifest "${out}.json"
}
