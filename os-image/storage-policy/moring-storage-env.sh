#!/bin/sh
# moring.in OS — Redirect all user applications away from hidden OS root

export MORING_APPS_ROOT="/var/moring-apps/$USER"

if [ -d "/var/moring-apps" ] && [ -w "/var/moring-apps" ]; then
    mkdir -p "$MORING_APPS_ROOT/flatpak" "$MORING_APPS_ROOT/win-prefixes" "$MORING_APPS_ROOT/android" 2>/dev/null
    export FLATPAK_USER_DIR="$MORING_APPS_ROOT/flatpak"
    export MORING_WINE_BASE="$MORING_APPS_ROOT/win-prefixes"
    export MORING_ANDROID_BASE="$MORING_APPS_ROOT/android"
fi