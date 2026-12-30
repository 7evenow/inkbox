#!/usr/bin/env bash
# Prépare Graphify sur une machine neuve (Linux). Ne change rien à sa skill ni à ses déclenchements :
# installe le paquet (version et empreintes figées dans requirements.txt), construit la carte et pose
# les déclenchements git de Graphify, qui la refont après un commit, un changement de branche ou une fusion.
set -euo pipefail

ici=$(cd "$(dirname "$0")" && pwd)
racine=$(cd "$ici/../.." && pwd)
env_dir="${XDG_CACHE_HOME:-$HOME/.cache}/inkbox-carte/$(sha256sum "$ici/requirements.txt" | cut -c1-12)"

if [ ! -f "$env_dir/pret" ]; then
  rm -rf "$env_dir"
  if command -v uv >/dev/null; then
    uv venv -q "$env_dir"
    VIRTUAL_ENV="$env_dir" uv pip install -q --require-hashes -r "$ici/requirements.txt"
  else
    python3 -m venv "$env_dir"
    "$env_dir/bin/pip" install -q --require-hashes -r "$ici/requirements.txt"
  fi
  touch "$env_dir/pret"
fi

# `graphify` doit se trouver dans le PATH : sa skill et ses déclenchements l'appellent par son nom.
bin=/usr/local/bin
[ -w "$bin" ] || { bin="$HOME/.local/bin"; mkdir -p "$bin"; }
ln -sfn "$env_dir/bin/graphify" "$bin/graphify"

export GRAPHIFY_NO_TIPS=1
cd "$racine"
"$env_dir/bin/graphify" update . >/dev/null
"$env_dir/bin/graphify" hook install >/dev/null

# Ce que `hook install` écrit ici ne sert qu'à cette machine : la carte n'est pas enregistrée.
exclus=$(git rev-parse --git-path info/exclude)
grep -qxF .gitattributes "$exclus" 2>/dev/null || { mkdir -p "$(dirname "$exclus")"; echo .gitattributes >>"$exclus"; }

# Un fil du projet démarre au-dessus du dépôt : la carte doit s'y voir aussi.
parent=$(dirname "$racine")
if ! git -C "$parent" rev-parse >/dev/null 2>&1 && [ ! -e "$parent/graphify-out" ] && [ -w "$parent" ]; then
  ln -s "$(basename "$racine")/graphify-out" "$parent/graphify-out"
fi

echo "Carte prête : graphify est installé et la carte est à jour."
