#!/usr/bin/env bash
# https://install.octolab.org/vendor/atlas: installs the community build of
# atlas 1.4.0 of ariga/atlas from atlasbinaries.com, where the installer of
# atlasgo.sh downloads it, checked against the SHA-256 published next to it.
#
#   curl -sSf https://install.octolab.org/vendor/atlas | bash -s -- [-f] [dir]
#
# dir is ./bin by default and is created when missing; -f installs even when
# dir already has atlas 1.4.0. The download leaves nothing behind when it
# fails. The version is in this header and in the table below; the sums only
# in the table.
set -euo pipefail

@fatal() {
  echo "atlas: ${*}" >&2
  exit 1
}

# darwin/arm64, linux/amd64 and the like: the names of the table below
@platform() {
  local os arch
  os=$(uname -s | tr '[:upper:]' '[:lower:]')
  arch=$(uname -m)
  case "${arch}" in
  x86_64 | amd64) arch=amd64 ;;
  aarch64 | arm64) arch=arm64 ;;
  esac
  echo "${os}/${arch}"
}

@sha256() {
  if command -v sha256sum >/dev/null; then
    sha256sum "${1}" | cut -d ' ' -f 1
  elif command -v shasum >/dev/null; then
    shasum -a 256 "${1}" | cut -d ' ' -f 1
  else
    @fatal 'neither sha256sum nor shasum is installed'
  fi
}

@install-atlas() {
  local version=1.4.0 src=https://atlasbinaries.com/atlas
  local force=false dir=./bin arg
  for arg in "$@"; do
    case "${arg}" in
    -f | --force) force=true ;;
    -*) @fatal "${arg}: unknown option; usage: bash -s -- [-f] [dir]" ;;
    *) dir=${arg} ;;
    esac
  done

  if [ -x "${dir}/atlas" ] && ! ${force} && [ "$("${dir}/atlas" version | head -1 | awk '{print $4}')" = "v${version}" ]; then
    return 0
  fi

  local file sum
  case "$(@platform)" in
  darwin/amd64) file=atlas-community-darwin-amd64-v1.4.0 sum=defd4a0725fe7cbcaf291e9567247ae3e06a51e47dd6764f8a834096a0bdee75 ;;
  darwin/arm64) file=atlas-community-darwin-arm64-v1.4.0 sum=5c738f2d128d6f76eca75cfadf8bfbcf6974e696fb11155974db5aff5cb15d7a ;;
  linux/amd64) file=atlas-community-linux-amd64-v1.4.0 sum=5f964b94afdb069661fb180fb07c2a536b8bccc6262296e3268411dfea3b95cc ;;
  linux/arm64) file=atlas-community-linux-arm64-v1.4.0 sum=f2c6eb9f010376960765a805478666fe256939fa1dd0cd542733f35392b58849 ;;
  *) @fatal "$(@platform) is not supported" ;;
  esac

  # global: the trap runs after the function has returned
  _tmp=$(mktemp -d)
  trap 'rm -rf "${_tmp}"' EXIT
  local tmp=${_tmp}
  curl --proto '=https' -sSfL "${src}/${file}" -o "${tmp}/${file}"
  [ "$(@sha256 "${tmp}/${file}")" = "${sum}" ] || @fatal "${file}: the SHA-256 differs from the one of the release"
  mv "${tmp}/${file}" "${tmp}/atlas"
  mkdir -p "${dir}"
  install -m 0755 "${tmp}/atlas" "${dir}/atlas"
  echo "atlas ${version} installed into ${dir}" >&2
}

@install-atlas "$@"
