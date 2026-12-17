# Deploying

The 9000 is one Node process. Ships (rooms), conversations and boards live in its memory, so run **one replica**.
Clients reconnect across restarts.

## Before you expose it

- **Turn on sign-in.** With `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` and `SESSION_SECRET` all set, every page,
  the WebSocket and speech clips need a session (see [Configuration → Sign-in](CONFIGURATION.md#sign-in)). Any OpenID
  Connect provider works: Authentik, Keycloak, Dex, Okta, Google… Register the redirect `https://<your host>/auth/callback`
  and set `PUBLIC_URL` to `https://<your host>`. Setting only some of the four variables stops the server at startup.
- **Without sign-in the server listens on 127.0.0.1 only.** `OPEN_ACCESS=1` opts in to every interface. Only use it on a
  network you trust: anyone who can reach the port can use the 9000, and can approve plans if
  `ALLOW_UNSIGNED_APPROVAL=1`.
- **Serve it over HTTPS.** Installing the app, the offline cache, keeping the screen awake and voice input on the phone
  all need it (see [Using → HTTPS](USING.md#https)).
- **Choose which tools can change things.** Tools are read-only unless you allow more. A tool set to **Ask first** only
  runs as a step of a plan that a signed-in person approves on a monitor (see
  [Features → Fixing things](FEATURES.md#fixing-things-plans-approved-on-the-monitors)).

## Container image

```bash
docker build -t <registry>/hal9000:<tag> .
docker push <registry>/hal9000:<tag>
```

For an amd64 cluster from an Apple silicon Mac, add `--platform linux/amd64`. The image runs as user 1000, listens on
port 9000 and answers `/healthz` without sign-in.

## Kubernetes

`deploy/base` is a cluster-neutral Kustomize base: a namespace, the Deployment (one replica, non-root, read-only root
filesystem), a Service, and an Ingress whose host is a placeholder. Make an overlay that sets the image, the host, TLS
and your settings:

```yaml
# deploy/overlays/mine/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - ../../base
images:
  - name: hal9000
    newName: <registry>/hal9000
    newTag: <tag>
patches:
  - target: { kind: Ingress, name: hal9000 }
    patch: |
      - op: replace
        path: /spec/rules/0/host
        value: hal9000.example.com
configMapGenerator:
  - name: hal9000-config
    behavior: merge
    literals:
      - PUBLIC_URL=https://hal9000.example.com
      - OIDC_ISSUER=https://auth.example.com/application/o/hal9000/
      - OIDC_CLIENT_ID=hal9000
```

Non-secret settings go in the `hal9000-config` ConfigMap. Secrets go in a `hal9000-keys` Secret that you create in the
cluster and never commit. The pod still starts without it, with scripted replies and the browser's voice.

```bash
kubectl -n hal9000 create secret generic hal9000-keys \
  --from-literal=SESSION_SECRET="$(openssl rand -hex 32)" \
  --from-literal=OIDC_CLIENT_SECRET=... \
  --from-literal=ANTHROPIC_API_KEY=... \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl -n hal9000 rollout restart deploy/hal9000
```

The Deployment passes its pod, namespace and node names to the 9000 through the downward API, so it can say where it
is running. To export its own telemetry, see [Observability](OBSERVABILITY.md#collection-and-kubernetes).

## A dedicated screen

A monitor reopens as it was left, and `bare=1` hides the header and console. For a wall screen with no browser UI:

```bash
open -na "Google Chrome" --args --kiosk --user-data-dir="$HOME/.chrome-9000" "https://hal9000.example.com/monitor?bare=1"
```
