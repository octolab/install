#!/usr/bin/env bash
# https://install.octolab.org/vendor/gum: installs gum 0.13.0 from the
# GitHub release of charmbracelet/gum, checked against the SHA-256 the release
# publishes.
#
#   curl -sSf https://install.octolab.org/vendor/gum | bash -s -- [-f] [dir]
#
# dir is ./bin by default and is created when missing; -f installs even when
# dir already has gum 0.13.0. The download leaves nothing behind when it
# fails. The version is in this header and in the table below; the sums only
# in the table.
set -euo pipefail

@fatal() {
  echo "gum: ${*}" >&2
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

@install-gum() {
  local version=0.13.0 tag=v0.13.0 src=https://github.com/charmbracelet/gum
  local force=false dir=./bin arg
  for arg in "$@"; do
    case "${arg}" in
    -f | --force) force=true ;;
    -*) @fatal "${arg}: unknown option; usage: bash -s -- [-f] [dir]" ;;
    *) dir=${arg} ;;
    esac
  done

  if [ -x "${dir}/gum" ] && ! ${force} && [ "$("${dir}/gum" --version | awk '{print $3}')" = "v${version}" ]; then
    return 0
  fi

  local file sum
  case "$(@platform)" in
  darwin/amd64) file=gum_0.13.0_Darwin_x86_64.tar.gz sum=7dc9eb6027083d27bb10676ead0cdd7963368a315e505708e4390d159847ce53 ;;
  darwin/arm64) file=gum_0.13.0_Darwin_arm64.tar.gz sum=2374dd7d06707c3372e526f2e6c692f826e5bb83095c3d4af0b0e1b5f8aeb7fa ;;
  linux/amd64) file=gum_0.13.0_Linux_x86_64.tar.gz sum=d47eb446fdedb03779d74f7d9ac878d98ffd8ac16cf0449573d7f7c56c670e7f ;;
  linux/arm64) file=gum_0.13.0_Linux_arm64.tar.gz sum=7bc7b5e1b0efa2f1831c6981bf72262da4733e88116ff671c81faa20b7a94722 ;;
  *) @fatal "$(@platform) is not supported" ;;
  esac

  # global: the trap runs after the function has returned
  _tmp=$(mktemp -d)
  trap 'rm -rf "${_tmp}"' EXIT
  local tmp=${_tmp}
  curl --proto '=https' -sSfL "${src}/releases/download/${tag}/${file}" -o "${tmp}/${file}"
  [ "$(@sha256 "${tmp}/${file}")" = "${sum}" ] || @fatal "${file}: the SHA-256 differs from the one of the release"
  tar -xzf "${tmp}/${file}" -C "${tmp}" gum
  mkdir -p "${dir}"
  install -m 0755 "${tmp}/gum" "${dir}/gum"
  echo "gum ${version} installed into ${dir}" >&2
}

@install-gum "$@"
