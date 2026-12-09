# Dev container

A Linux container with everything MapStats needs (Node 24, git, gh, Claude Code) and a firewall that lets it reach
only the hosts the project uses. Use it with **Docker alone** or with **VS Code**: both start the same container,
defined in one place.

| File | What it is | Used by |
|---|---|---|
| [`compose.yaml`](compose.yaml) | The container: image build, capabilities, mounts, volumes, environment, ports | both |
| [`Dockerfile`](Dockerfile) | The image: Node 24, tools, Claude Code | both |
| [`init-firewall.sh`](init-firewall.sh) | The firewall and its allowed hosts, applied at every start | both |
| [`dev.sh`](dev.sh) | Starts the container and opens a shell or runs a command in it | Docker alone |
| [`devcontainer.json`](devcontainer.json) | Points VS Code at `compose.yaml`, adds editor extensions and settings | VS Code |
| [`check-sync.sh`](check-sync.sh) | Checks that the two ways still give the same container (CI runs it) | both |

## With Docker alone

You need Docker with Compose (`docker compose version`), which current Docker installs include. Nothing else: no
Node, no VS Code, no Dev Containers CLI.

```sh
.devcontainer/dev.sh                 # a zsh shell in the container, starting it first if needed
.devcontainer/dev.sh npm test        # run a command in it
.devcontainer/dev.sh claude          # Claude Code in it
.devcontainer/dev.sh status          # is it running, is the firewall on
.devcontainer/dev.sh down            # stop and remove it (the volumes stay)
.devcontainer/dev.sh rebuild         # rebuild from scratch: newer Claude Code, base image and packages
```

The first start builds the image (a few minutes). Later starts rebuild only what changed in the Dockerfile.

**Your files stay yours.** `dev.sh` builds the image with your user and group ids, so what the container writes in
the checkout (`node_modules`, `dist`, data files) belongs to you on the host.

**The firewall.** Its rules are lost whenever the container restarts. `dev.sh` re-applies them every time it finds
the container running without them, so it is never left open. `dev.sh status` tells you whether it is on.

**The dev server.** Ports 5173 (Vite) and 8888 (Netlify dev) are published on `localhost` only. Vite listens only
inside the container unless told otherwise, so start it with:

```sh
.devcontainer/dev.sh npm run dev -- --host    # then open http://localhost:5173
```

## With VS Code

Install the Dev Containers extension, open the folder, and choose **Reopen in Container** (after a change to this
folder: **Rebuild Container**). VS Code reads `devcontainer.json`, which starts `compose.yaml`'s `dev` service, applies
the firewall, and installs the extensions. `npm run dev` works as is: VS Code forwards the port itself.

## Both on one machine

They share the Compose project (`mapstats-dev`): the container, the image and the volumes (Claude Code's login and
settings, shell history). Whichever starts first, the other uses it. VS Code builds the image with the default ids and
then adapts the user to yours; `dev.sh` builds it with your ids directly. Each rebuilds over the other's image when
they switch, from Docker's cache (under a minute).

## Keeping them in sync

The rule: **anything that changes the container goes in `compose.yaml`, the `Dockerfile` or `init-firewall.sh`,
never in `devcontainer.json`.** `devcontainer.json` holds only what VS Code itself uses: extensions, editor settings,
and the few values it has to repeat.

| To change | Edit |
|---|---|
| A tool, package or version in the image | `Dockerfile`, and its build argument in `compose.yaml` if it has one |
| An environment variable, mount, volume, port or capability | `compose.yaml` |
| An allowed host | `init-firewall.sh` |
| A VS Code extension or editor setting | `devcontainer.json` |
| The workspace folder, user, service name, image name or firewall script path | `compose.yaml`, then the same value in `devcontainer.json` and `dev.sh` |

Then run the check (it needs bash, grep and sed; with Docker it also validates `compose.yaml`):

```sh
.devcontainer/check-sync.sh
```

It fails if `devcontainer.json` sets something that changes the container (`containerEnv`, `mounts`, `runArgs`,
`features`, `postCreateCommand` and the like: `dev.sh` would not get it), or if a repeated value differs. CI runs it
on every pull request.

After changing anything here, rebuild and try both ways if you can (`dev.sh rebuild`; **Rebuild Container** in VS
Code), or ask whoever uses the other one to try it.

## Where it comes from

It started from Anthropic's [reference dev container](https://github.com/anthropics/claude-code/tree/main/.devcontainer)
for Claude Code. Differences: Compose instead of a `devcontainer.json` build so it runs without VS Code, Node 24, the
host user's ids, the published ports, and the project's data sources in the firewall's allowed hosts. To pick up their
changes, compare the `Dockerfile` and `init-firewall.sh` with theirs.
