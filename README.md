# horizon-infra

How we run Horizon, our university social network, and the documents we all work from.

| Repo | What it does |
|---|---|
| [horizon-user-service](https://github.com/abderrahmen-org/horizon-user-service) | Accounts, profiles, search and connections |
| [horizon-post-service](https://github.com/abderrahmen-org/horizon-post-service) | Posts, the news feed, likes, comments and shares |
| [horizon-feed-service](https://github.com/abderrahmen-org/horizon-feed-service) | Sends new and changed posts to the apps live |
| [horizon-web-app](https://github.com/abderrahmen-org/horizon-web-app) | The app in the browser |
| [horizon-mobile-app](https://github.com/abderrahmen-org/horizon-mobile-app) | The app on Android and iPhone |
| horizon-infra | This repo: running everything, and the documents |

**The documents**
- [PLANNING.md](docs/PLANNING.md): what we build, how it fits together, who does what, and the five milestones
- [API.md](docs/API.md): how the apps and the services talk to each other
- [DESIGN.md](docs/DESIGN.md): how the web app and the mobile app look
- [Our board](https://github.com/orgs/abderrahmen-org/projects/1): every task and who is on it
- [Our timeline](https://abderrahmen-org.github.io/horizon-infra/timeline): how far we are, who is blocked and who waits for whom

## Run everything

You need Git and Docker Desktop. Clone the six repos next to each other in one folder, then start Horizon (on Windows, use Git Bash):

```bash
for r in infra user-service post-service feed-service web-app mobile-app; do git clone https://github.com/abderrahmen-org/horizon-$r.git; done
cd horizon-infra
cp .env.example .env        # then set JWT_SECRET in .env
docker compose up --build
```

Open http://localhost:8080. To stop, press Ctrl+C.

After a change in one of the repos, run `docker compose up --build` again: it only rebuilds what changed.

`docker compose down` removes the containers but keeps the data. `docker compose down -v` deletes the data too.

The mobile app doesn't run in Docker. Its [README](https://github.com/abderrahmen-org/horizon-mobile-app) explains how to open it on your phone.

**The numbers:** Prometheus collects them from the services, and Grafana draws them. Both only open on the computer they run on.
- Prometheus: http://localhost:9090. Under **Status > Target health**, it shows which services it can read.
- Grafana: http://localhost:3000. Sign in with `admin` and `admin`.

If something else already uses one of these ports, change it in `.env`.

## Run it on Kubernetes

You need [minikube](https://minikube.sigs.k8s.io/docs/start/), [kubectl](https://kubernetes.io/docs/tasks/tools/) and [Helm](https://helm.sh/docs/intro/install/), and about 2 GB of free memory. On Windows, use Git Bash.

**1. Start a cluster and install [Istio](https://istio.io/latest/docs/overview/what-is-istio/).** It puts a small proxy next to every service, which encrypts and measures the traffic between them. Its gateway gives all of Horizon one address.

```bash
minikube start --memory 3072
helm repo add istio https://blob.istio.io/istio-release/charts
helm install istio-base istio/base --version 1.32.2 -n istio-system --create-namespace
helm install istiod istio/istiod --version 1.32.2 -n istio-system --set profile=demo --wait
helm install istio-ingressgateway istio/gateway --version 1.32.2 -n istio-system
```

**2. Start Horizon.** The first line copies the secret from `.env` to `k8s/.env`. Git ignores both files.

```bash
grep '^JWT_SECRET=' .env > k8s/.env
kubectl apply -k k8s
kubectl -n horizon get pods --watch      # when every pod shows 2/2, press Ctrl+C
```

**3. Open it.** Run this, and leave it open while you use Horizon:

```bash
minikube tunnel
```

Then add the line `127.0.0.1 horizon.local` to your hosts file, as an administrator. It is `C:\Windows\System32\drivers\etc\hosts` on Windows and `/etc/hosts` on a Mac. On Linux, replace 127.0.0.1 with the EXTERNAL-IP from `kubectl -n istio-system get service istio-ingressgateway`.

Now Horizon is at http://horizon.local.

**After a merge**, get the newest images. Kubernetes stops the old pods only when the new ones are healthy:

```bash
kubectl -n horizon rollout restart deployment user-service post-service feed-service web-app
```

This names our four services and leaves Redis alone, because Redis forgets who signed out when it restarts.

`minikube stop` keeps the data. `minikube delete` deletes the cluster and the data.

## How a change gets into `main`

In all six repos, a change only gets into `main` through a pull request, with one approval from a teammate and a green `test` check. Nobody can push straight to `main`. When no teammate answers, the owner of the organization can still merge a pull request.

GitHub checks this with the rule in [protect-main.json](.github/protect-main.json). You can see it on [the rules page](https://github.com/abderrahmen-org/horizon-infra/rules) of each repo. The owner switched it on with the [GitHub CLI](https://cli.github.com/):

```bash
for r in infra user-service post-service feed-service web-app mobile-app; do gh api --method POST repos/abderrahmen-org/horizon-$r/rulesets --input .github/protect-main.json --silent; done
```

After a change in the file, the owner replaces the rule in each repo. `gh ruleset list --repo abderrahmen-org/horizon-infra` shows its ID for this command:

```bash
gh api --method PUT repos/abderrahmen-org/horizon-infra/rulesets/ID --input .github/protect-main.json --silent
```

The rule waits for a check called `test`, so keep that name in every `ci.yml`.
