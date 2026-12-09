#!/usr/bin/env bash
# Checks that VS Code's dev container (devcontainer.json) and the Docker-only one (dev.sh) are still the same
# container: everything that shapes it must be in compose.yaml or the Dockerfile, which both use, and the few values
# devcontainer.json and dev.sh repeat must match. Needs bash, grep and sed; with Docker, Compose validates the file too.
# Runs in CI. See README.md in this folder.
#
#   .devcontainer/check-sync.sh
set -uo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
JSON="$DIR/devcontainer.json"
COMPOSE="$DIR/compose.yaml"
DEV="$DIR/dev.sh"
failed=0
fail() { echo "✗ $*"; failed=1; }
ok() { echo "✓ $*"; }

# A top-level string value of devcontainer.json (two-space indent, as the file is formatted).
json() { sed -n "s/^  \"$1\": *\"\(.*\)\",\{0,1\}$/\1/p" "$JSON"; }
# A key of the dev service in compose.yaml (four-space indent).
service() { sed -n "s/^    $1: *\(.*\)$/\1/p" "$COMPOSE" | sed 's/^"\(.*\)"$/\1/'; }

# 1. devcontainer.json uses compose.yaml's service.
file="$(json dockerComposeFile)"
svc="$(json service)"
[ "$file" = "compose.yaml" ] && ok "devcontainer.json uses compose.yaml" || fail "devcontainer.json's dockerComposeFile is '$file', not compose.yaml"
dev_svc="$(sed -n 's/^SERVICE=\(.*\)$/\1/p' "$DEV")"
if grep -q "^  $svc:$" "$COMPOSE" && [ "$svc" = "$dev_svc" ]; then
  ok "both use the '$svc' service"
else
  fail "devcontainer.json's service ('$svc') and dev.sh's SERVICE ('$dev_svc') must both name a service in compose.yaml"
fi

image="$(sed -n 's/^IMAGE=\([^ ]*\).*$/\1/p' "$DEV")"
[ "$image" = "$(service image)" ] && ok "image: $image" || fail "dev.sh's IMAGE ('$image') isn't compose.yaml's image ('$(service image)')"

# 2. Nothing in devcontainer.json changes the container itself: dev.sh would not get it. Put it in compose.yaml or the
#    Dockerfile instead. (Lifecycle commands other than the firewall's postStartCommand count: dev.sh doesn't run them.)
for key in build image dockerFile dockerfile context runArgs mounts workspaceMount containerEnv remoteEnv containerUser \
  capAdd privileged securityOpt init features overrideCommand appPort forwardPorts initializeCommand onCreateCommand \
  updateContentCommand postCreateCommand postAttachCommand updateRemoteUserUID; do
  if grep -q "^  \"$key\" *:" "$JSON"; then
    fail "devcontainer.json sets \"$key\": move it to compose.yaml or the Dockerfile"
    extra=1
  fi
done
[ -z "${extra:-}" ] && ok "devcontainer.json only adds VS Code settings"

# 3. The values devcontainer.json has to repeat match compose.yaml and dev.sh.
folder="$(json workspaceFolder)"
if [ "$folder" = "$(service working_dir)" ] && grep -q "^      - \.\.:$folder\(:.*\)\{0,1\}$" "$COMPOSE"; then
  ok "workspace: $folder"
else
  fail "devcontainer.json's workspaceFolder ('$folder') must be compose.yaml's working_dir and where it mounts .."
fi

user="$(json remoteUser)"
[ "$user" = "$(service user)" ] && ok "user: $user" || fail "devcontainer.json's remoteUser ('$user') isn't compose.yaml's user ('$(service user)')"

firewall="$(sed -n 's/^FIREWALL=\([^ ]*\).*$/\1/p' "$DEV")"
post="$(json postStartCommand)"
[ "$post" = "sudo $firewall" ] && ok "firewall: $firewall at every start" \
  || fail "devcontainer.json's postStartCommand ('$post') must be 'sudo $firewall', what dev.sh runs"

# 4. compose.yaml itself is valid.
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  if out="$(docker compose -f "$COMPOSE" config -q 2>&1)"; then ok "compose.yaml is valid"; else fail "compose.yaml: $out"; fi
else
  echo "- Docker Compose not found: compose.yaml not validated"
fi

if [ $failed = 0 ]; then echo "In sync"; else echo "Out of sync: see .devcontainer/README.md"; exit 1; fi
