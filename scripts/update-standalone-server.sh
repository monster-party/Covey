#!/bin/sh
set -eu

target_version="${COVEY_TARGET_VERSION:-}"
release_tag="${COVEY_RELEASE_TAG:-$target_version}"
install_dir="${COVEY_INSTALL_DIR:-$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)}"
repository="${COVEY_RELEASE_REPOSITORY:-monster-party/Covey}"
data_dir="${COVEY_DATA_DIR:-}"

if [ -z "$target_version" ]; then
  echo "COVEY_TARGET_VERSION is required." >&2
  exit 1
fi
if [ -z "$data_dir" ]; then
  echo "COVEY_DATA_DIR must point outside the installation before in-app updates can run." >&2
  exit 1
fi
case "$(CDPATH= cd -- "$data_dir" 2>/dev/null && pwd || printf '%s' "$data_dir")" in
  "$install_dir"|"$install_dir"/*)
    echo "COVEY_DATA_DIR must be outside $install_dir so updates cannot replace household data." >&2
    exit 1
    ;;
esac

case "$(uname -s)" in
  Linux) platform="linux" ;;
  Darwin) platform="darwin" ;;
  *) echo "This updater supports Linux and macOS server artifacts." >&2; exit 1 ;;
esac
case "$(uname -m)" in
  x86_64|amd64) architecture="x64" ;;
  arm64|aarch64) architecture="arm64" ;;
  *) echo "Unsupported processor architecture: $(uname -m)" >&2; exit 1 ;;
esac

artifact="covey-server-${platform}-${architecture}"
archive="${artifact}.tar.gz"
release_base="https://github.com/${repository}/releases/download/${release_tag}"
parent_dir="$(dirname -- "$install_dir")"
stage_dir="$(mktemp -d "${parent_dir}/.covey-update.XXXXXX")"
backup_dir="${install_dir}.previous"
trap 'rm -rf "$stage_dir"' EXIT HUP INT TERM

curl --fail --location --silent --show-error "$release_base/$archive" -o "$stage_dir/$archive"
curl --fail --location --silent --show-error "$release_base/SHA256SUMS.txt" -o "$stage_dir/SHA256SUMS.txt"
expected="$(awk -v file="$archive" '$2 == file || $2 == "*" file { print $1; exit }' "$stage_dir/SHA256SUMS.txt")"
if [ -z "$expected" ]; then
  echo "The release checksum does not include $archive." >&2
  exit 1
fi
if command -v sha256sum >/dev/null 2>&1; then
  actual="$(sha256sum "$stage_dir/$archive" | awk '{print $1}')"
else
  actual="$(shasum -a 256 "$stage_dir/$archive" | awk '{print $1}')"
fi
if [ "$actual" != "$expected" ]; then
  echo "The downloaded Covey Server checksum does not match the release." >&2
  exit 1
fi
if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI is required to verify Covey release provenance before updating." >&2
  exit 1
fi
gh attestation verify "$stage_dir/$archive" --repo "$repository" >/dev/null

tar -xzf "$stage_dir/$archive" -C "$stage_dir"
test -x "$stage_dir/$artifact/covey-server"
rm -rf "$backup_dir"
mv "$install_dir" "$backup_dir"
if ! mv "$stage_dir/$artifact" "$install_dir"; then
  mv "$backup_dir" "$install_dir"
  echo "Unable to activate the downloaded Covey Server; the previous version was restored." >&2
  exit 1
fi
printf '%s\n' "$target_version" > "$install_dir/.update-ready"
echo "Covey Server $target_version is installed. Restart the service to activate it."
