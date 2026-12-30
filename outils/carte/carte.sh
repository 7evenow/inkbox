#!/usr/bin/env bash
# La carte du code (Graphify) : `outils/carte/carte.sh outline <fichier>`, `def NOM`, `callers NOM`.
# Au premier appel sur une machine neuve elle s'installe (versions et empreintes figées dans
# requirements.txt) ; à chaque appel elle se remet à jour. Tout se fait sur la machine, sans clé.
set -euo pipefail

ici=$(cd "$(dirname "$0")" && pwd)
racine=$(cd "$ici/../.." && pwd)
env_dir="${XDG_CACHE_HOME:-$HOME/.cache}/inkbox-carte/$(sha256sum "$ici/requirements.txt" | cut -c1-12)"

if [ ! -f "$env_dir/pret" ]; then
  echo "Installation de la carte du code (une fois par machine)..." >&2
  rm -rf "$env_dir"
  if command -v uv >/dev/null; then
    uv venv -q "$env_dir" >&2
    VIRTUAL_ENV="$env_dir" uv pip install -q --require-hashes -r "$ici/requirements.txt" >&2
  else
    python3 -m venv "$env_dir" >&2
    "$env_dir/bin/pip" install -q --require-hashes -r "$ici/requirements.txt" >&2
  fi
  touch "$env_dir/pret"
fi

export GRAPHIFY_NO_TIPS=1
cd "$racine"
if ! journal=$("$env_dir/bin/graphify" update . 2>&1); then
  printf '%s\n' "$journal" >&2
  exit 1
fi
[ $# -eq 0 ] && exit 0
exec "$env_dir/bin/graphify" "$@"
