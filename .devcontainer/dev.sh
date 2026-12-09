#!/usr/bin/env bash
# The dev container with nothing but Docker (and Docker Compose, which comes with it). VS Code users open the folder
# in the container instead: both use compose.yaml, so they get the same container. See README.md in this folder.
#
#   .devcontainer/dev.sh             a zsh shell in the container, starting it first if needed
#   .devcontainer/dev.sh <command>   run a command in it, e.g. .devcontainer/dev.sh npm test
#   .devcontainer/dev.sh claude      Claude Code in it
#   .devcontainer/dev.sh up          build if needed, start, apply the firewall
#   .devcontainer/dev.sh rebuild     rebuild the image from scratch (new Claude Code, new base image) and restart
#   .devcontainer/dev.sh down        stop and remove the container (the volumes stay)
#   .devcontainer/dev.sh status      is it running, is the firewall on
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE=dev
IMAGE=mapstats-dev  # compose.yaml's image; check-sync.sh compares them
FIREWALL=/usr/local/bin/init-firewall.sh  # what devcontainer.json's postStartCommand runs; check-sync.sh compares them

# Your ids, so files the container writes in the checkout are yours (compose.yaml passes them to the Dockerfile).
export USER_UID="${USER_UID:-$(id -u)}"
export USER_GID="${USER_GID:-$(id -g)}"

compose() { docker compose -f "$DIR/compose.yaml" "$@"; }
# For the script's own calls: they mustn't read the input meant for your command (compose exec attaches stdin).
quiet_compose() { compose "$@" </dev/null; }

running() { [ -n "$(quiet_compose ps --status running -q "$SERVICE" 2>/dev/null)" ]; }

# The firewall's rules live in the container's network namespace, so they're gone after every restart: like VS Code's
# postStartCommand, apply them whenever the container has started. The last rule init-firewall.sh adds marks it done.
firewall_on() {
  quiet_compose exec -T -u root "$SERVICE" iptables -C OUTPUT -j REJECT --reject-with icmp-admin-prohibited >/dev/null 2>&1
}

apply_firewall() {
  echo "Applying the firewall (about 15 s)…" >&2
  local log
  if ! log="$(quiet_compose exec -T -u root "$SERVICE" "$FIREWALL" 2>&1)"; then
    echo "$log" >&2
    echo "The firewall failed: the container is running without it. Fix the error above, then run: $0 up" >&2
    exit 1
  fi
  echo "$log" | grep -E "^(WARN|ERROR)|verification" >&2 || true
}

up() {
  if ! running; then
    # --build picks up changes to the Dockerfile; its output only matters the first time, which takes minutes.
    if docker image inspect "$IMAGE" >/dev/null 2>&1; then
      quiet_compose up -d --build --quiet-build
    else
      echo "Building the image: a few minutes, the first time only." >&2
      quiet_compose up -d --build
    fi
  fi
  firewall_on || apply_firewall
}

# -t only when there is a terminal, so commands can also be piped or run from scripts.
exec_in() {
  local tty=()
  if [ -t 0 ] && [ -t 1 ]; then tty=(-t); fi
  compose exec -i ${tty[@]+"${tty[@]}"} "$SERVICE" "$@"
}

case "${1:-shell}" in
  shell) up; exec_in zsh ;;
  up) up ;;
  rebuild)
    compose build --pull --no-cache
    compose up -d --force-recreate
    apply_firewall
    ;;
  down) compose down ;;
  status)
    if running; then
      echo "running"
      if firewall_on; then echo "firewall: on"; else echo "firewall: OFF (run: $0 up)"; fi
    else
      echo "not running"
    fi
    ;;
  -h | --help | help) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//' ;;
  *) up; exec_in "$@" ;;
esac
