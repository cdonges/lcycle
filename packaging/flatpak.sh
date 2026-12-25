#!/bin/sh
# Builds dist/LCycle.flatpak. Needs flatpak-builder, and dist/LCycle-linux-x64.
set -eu
cd "$(dirname "$0")/.."
flathub=https://flathub.org/repo/flathub.flatpakrepo
flatpak remote-add --user --if-not-exists flathub "$flathub"
flatpak-builder --user --force-clean --disable-rofiles-fuse --install-deps-from=flathub \
  --state-dir=dist/flatpak/state --repo=dist/flatpak/repo dist/flatpak/build packaging/com.lcycle.game.yml
flatpak build-bundle --runtime-repo="$flathub" dist/flatpak/repo dist/LCycle.flatpak com.lcycle.game
