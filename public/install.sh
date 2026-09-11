#!/bin/sh
set -eu

DOWNLOAD_BASE="${PINCODE_DOWNLOAD_BASE:-https://ai.pinstudio.ch/api/pincode/download}"
INSTALL_DIR="${PINCODE_INSTALL_DIR:-$HOME/.local/share/pincode}"
BIN_DIR="${PINCODE_BIN_DIR:-$HOME/.local/bin}"

case "$(uname -s)" in
  Linux) system="linux" ;;
  Darwin) system="macos" ;;
  *) echo "PinCode prend en charge Linux et macOS avec cet installateur." >&2; exit 1 ;;
esac

case "$(uname -m)" in
  x86_64|amd64) architecture="x64" ;;
  arm64|aarch64) architecture="arm64" ;;
  *) echo "Architecture non prise en charge : $(uname -m)" >&2; exit 1 ;;
esac

case "${system}-${architecture}" in
  linux-x64|macos-arm64|macos-x64) ;;
  *) echo "Aucune version PinCode précompilée pour ${system}-${architecture}." >&2; exit 1 ;;
esac

case "$INSTALL_DIR" in ""|/|"$HOME"|"$HOME"/) echo "Dossier d'installation non sûr." >&2; exit 1 ;; esac
case "$BIN_DIR" in ""|/|"$HOME"|"$HOME"/) echo "Dossier des commandes non sûr." >&2; exit 1 ;; esac

asset="pincode-${system}-${architecture}.tar.gz"
temporary="$(mktemp -d)"
trap 'rm -rf -- "$temporary"' EXIT HUP INT TERM

echo "Téléchargement de PinCode…"
curl -fL --retry 3 --proto '=https' --tlsv1.2 "$DOWNLOAD_BASE/$asset" -o "$temporary/$asset"
curl -fL --retry 3 --proto '=https' --tlsv1.2 "$DOWNLOAD_BASE/SHA256SUMS" -o "$temporary/SHA256SUMS"

expected="$(awk -v file="$asset" '$2 == file { print $1 }' "$temporary/SHA256SUMS")"
if [ -z "$expected" ]; then echo "Empreinte de sécurité absente pour $asset." >&2; exit 1; fi
if command -v sha256sum >/dev/null 2>&1; then
  actual="$(sha256sum "$temporary/$asset" | awk '{ print $1 }')"
else
  actual="$(shasum -a 256 "$temporary/$asset" | awk '{ print $1 }')"
fi
if [ "$actual" != "$expected" ]; then echo "Le téléchargement est corrompu ou non authentique." >&2; exit 1; fi

next="${INSTALL_DIR}.new.$$"
previous="${INSTALL_DIR}.old.$$"
rm -rf -- "$next" "$previous"
mkdir -p "$next" "$BIN_DIR"
tar -xzf "$temporary/$asset" -C "$next"

runtime="$next/runtime/node"
if [ ! -x "$runtime" ]; then
  echo "L'archive PinCode ne contient pas de runtime exécutable pour ${system}-${architecture}." >&2
  exit 1
fi
if ! runtime_version="$($runtime --version 2>&1)"; then
  echo "Le runtime PinCode ne peut pas démarrer sur ce Mac." >&2
  if [ "$system" = "macos" ]; then
    echo "Version de macOS : $(sw_vers -productVersion 2>/dev/null || echo inconnue). PinCode requiert macOS 10.15 ou plus récent." >&2
  fi
  echo "$runtime_version" >&2
  exit 1
fi

if [ -d "$INSTALL_DIR" ]; then mv "$INSTALL_DIR" "$previous"; fi
if mv "$next" "$INSTALL_DIR"; then
  rm -rf -- "$previous"
else
  [ ! -d "$previous" ] || mv "$previous" "$INSTALL_DIR"
  exit 1
fi
ln -sfn "$INSTALL_DIR/pincode" "$BIN_DIR/pincode"

echo "PinCode est installé."
case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *)
    profile=""
    case "${SHELL:-}" in
      */zsh) profile="$HOME/.zshrc" ;;
      */bash)
        if [ "$system" = "macos" ]; then profile="$HOME/.bash_profile"; else profile="$HOME/.bashrc"; fi
        ;;
      *) profile="$HOME/.profile" ;;
    esac

    path_line='export PATH="$HOME/.local/bin:$PATH"'
    if [ "$BIN_DIR" = "$HOME/.local/bin" ]; then
      touch "$profile"
      if ! grep -Fqx "$path_line" "$profile"; then
        {
          echo ""
          echo "# PinCode"
          echo "$path_line"
        } >> "$profile"
      fi
      echo "Le chemin de PinCode a été ajouté à $profile."
      echo "Pour l'utiliser dans ce terminal : export PATH=\"$BIN_DIR:\$PATH\""
    else
      echo "Ajoutez $BIN_DIR à votre PATH, puis ouvrez un nouveau terminal."
    fi
    ;;
esac
echo "Connexion immédiate : \"$BIN_DIR/pincode\" login"
echo "Dans les prochains terminaux : pincode login"
