#!/usr/bin/env bash
# Assemble portable archives with the official Node.js runtime and its license.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
version=v22.24.0
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
build(){
  platform="$1"
  prefix="node-$version-$platform"
  case "$platform" in
    darwin-arm64) sha=3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b;;
    darwin-x64) sha=c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741;;
    win-x64) sha=4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366;;
    *) exit 2;;
  esac
  archive="$prefix.tar.gz"
  if [[ $platform == win-* ]]; then archive="$prefix.zip"; fi
  out="$tmp/$platform/Suishouchuan"
  mkdir -p "$out/runtime"
  curl -fsSL --retry 3 "https://nodejs.org/dist/$version/$archive" -o "$tmp/$archive"
  (cd "$tmp" && echo "$sha  $archive" | shasum -a 256 -c -)
  if [[ $platform == win-* ]]; then
    unzip -q "$tmp/$archive" "$prefix/node.exe" "$prefix/LICENSE" -d "$tmp"
    cp "$tmp/$prefix/node.exe" "$out/runtime/"
    cp Start.cmd "$out/"
  else
    tar -xzf "$tmp/$archive" -C "$tmp" "$prefix/bin/node" "$prefix/LICENSE"
    cp "$tmp/$prefix/bin/node" "$out/runtime/"
    cp Start.command "$out/"
  fi
  cp "$tmp/$prefix/LICENSE" "$out/runtime/"
  cp -R vendor public docs README.md server.mjs package.json "$out/"
  filename="$PWD/dist/Suishouchuan-$platform.zip"
  (cd "$tmp/$platform" && zip -q -r "$tmp/$platform.zip" Suishouchuan -x '*.DS_Store')
  mv "$tmp/$platform.zip" "$filename"
}
if [[ $# == 0 ]]; then set -- darwin-arm64 darwin-x64 win-x64; fi
for target in "$@"; do build "$target"; done
