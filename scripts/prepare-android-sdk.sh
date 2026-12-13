#!/usr/bin/env bash
# Le SDK des runners GitHub est déjà installé. cmdline-tools 16+ n'a plus
# le paquet obsolète "tools", que android-actions/setup-android essaie encore
# d'installer. On ne demande que la plateforme et les build-tools du projet.
set -euo pipefail

SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/usr/local/lib/android/sdk}}"
if [[ ! -d "$SDK" ]]; then
  echo "SDK Android introuvable ($SDK)." >&2
  exit 1
fi

export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"

if [[ -n "${GITHUB_ENV:-}" ]]; then
  echo "ANDROID_HOME=$SDK" >> "$GITHUB_ENV"
  echo "ANDROID_SDK_ROOT=$SDK" >> "$GITHUB_ENV"
fi

if [[ -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]]; then
  SM="$SDK/cmdline-tools/latest/bin/sdkmanager"
else
  SM="$(find "$SDK/cmdline-tools" -type f -path '*/bin/sdkmanager' | sort | tail -1)"
fi
if [[ -z "$SM" ]]; then
  echo "sdkmanager introuvable sous $SDK/cmdline-tools." >&2
  exit 1
fi

yes | "$SM" --sdk_root="$SDK" --licenses >/dev/null || true
"$SM" --sdk_root="$SDK" "platforms;android-35" "build-tools;35.0.0"
echo "SDK prêt : $SDK"
