# Horizon Social Network: planning document

Team: _(names and roles)_ · Course: Integration Project 2026–2027 · Last update: 25 December 2026

This is the team's common planning doc. It holds the functional specification, the architecture, the work plan (epics, stories, tasks) and the organisation in 5 milestones.

---

## 1. Goal

Build Horizon Social Network, a social network for a university, and run it with DevOps and SRE practices: one GitHub repo per service, unit tests, CI/CD with GitHub Actions, containers, Kubernetes, and monitoring with Prometheus, Grafana and Istio, with SLOs and error budgets.

## 2. Functional specification

### 2.1 Users

| Type | Profile fields | Notes |
|---|---|---|
| Student | name, email, **major**, bio | |
| Staff | name, email, **role in the administration**, bio | |
| Teacher | name, email, **speciality**, bio | |

All three types have the same rights. The type is chosen at sign-up and cannot be changed later.

### 2.2 Use cases

| Id | As a user I can… | Acceptance criteria |
|---|---|---|
| UC1 | Create an account and profile | Email is valid and unused; password ≥ 8 characters; the field for my type is required. I am signed in right after. |
| UC2 | Sign in | Right email and password give access; a wrong one shows "Wrong email or password" without saying which part is wrong. |
| UC3 | Sign out | After sign-out my old token is refused by every service, on web and mobile. |
| UC4 | Edit my profile | I can change name, bio and my type's field. I cannot change my type or my email. |
| UC5 | Search users | Searching part of a name, any case, lists matching people (not me), up to 20. |
| UC6 | Connect / disconnect | Connecting is mutual and immediate. Disconnecting removes it for both. |
| UC7 | Publish a post | Plain text, 1–1000 characters. No HTML or images. |
| UC8 | See my news feed | My posts and my connections' posts, newest first (50 most recent). |
| UC9 | Get new posts live | A connection's new post appears in my open feed without refreshing, normally in under 1 second. |
| UC10 | Like / unlike | One like per person per post; the count updates live for everyone who sees the post. |
| UC11 | Comment | 1–500 characters; shows my name; updates live. |
| UC12 | Share | Re-posts into my connections' feeds with a link to the original; the original's share count goes up. |

### 2.3 Business rules

- Only signed-in users can use the APIs and the live feed.
- A user only receives live posts from their connections (and their own).
- Sharing a share counts on the first post.
- Text is stored and shown as plain text (React escapes it, so no script injection).

### 2.4 Non-functional requirements

| Area | Requirement |
|---|---|
| Availability | 99.5% of sign-in, posting and feed requests succeed over 30 days |
| Latency | 95% of those requests answer in under 300 ms |
| Real time | 95% of live posts reach browsers in under 1 s |
| Security | Passwords hashed with bcrypt; JWT signed with a secret kept in a Kubernetes Secret; services run as non-root |
| Scalability | Every service is stateless and runs with 2+ replicas |
| Platforms | Desktop browser (web app) and Android/iOS (mobile app) |

## 3. Architecture

### 3.1 Components

```mermaid
flowchart LR
  B[Browser<br/>React web app] -->|HTTPS| N
  M[Mobile app<br/>React Native] -->|HTTPS| N
  N[web-app nginx<br/>Ingress] -->|/api/auth, /api/users| U[user-service]
  N -->|/api/posts| P[post-service]
  N -->|/socket.io WebSocket| F[feed-service]
  P -->|who is connected?| U
  U --> MU[(MongoDB users)]
  U --> R[(Redis cache, sign-outs)]
  P --> MP[(MongoDB posts)]
  P -->|publish post-events| R
  R -->|subscribe| F
  PR[Prometheus] -. scrapes /metrics .-> U & P & F
  G[Grafana] -.-> PR
```

| Component | Responsibility | Tech |
|---|---|---|
| user-service | Accounts, profiles, sign in/out, search, connections | Node.js, Express, MongoDB, Redis, JWT, bcrypt |
| post-service | Posts, feed, likes, comments, shares; publishes events | Node.js, Express, MongoDB, Redis pub/sub |
| feed-service | WebSocket push of live events to the right users | Node.js, Socket.IO, Redis pub/sub |
| web-app | Browser UI; nginx also routes API calls | React, Vite, Feature-Sliced Design, nginx |
| mobile-app | Android/iOS UI with the same APIs | React Native, Expo, Feature-Sliced Design |
| infra | Compose, Kubernetes, monitoring, SLOs | Docker Compose, Kubernetes, Istio, Prometheus, Grafana |

### 3.2 Key flows

**Sign-in.** The client sends email and password to user-service, which checks the bcrypt hash and returns a JWT (user id, name, role, token id; valid 1 day). Every service verifies the JWT itself with the shared secret, so no extra call is needed. Sign-out stores the token id in Redis (`revoked:<id>`) until it would expire; every service checks that key.

**Posting and the live feed.**
1. Alice posts → post-service saves it in MongoDB.
2. post-service asks user-service for Alice's connections (answered from the Redis cache).
3. post-service publishes `{ type: "post.created", post, audience: [Alice, ...connections] }` on the Redis channel `post-events`.
4. Every feed-service replica receives the event and emits it to the WebSocket rooms `user:<id>` of the audience that it holds.
5. Bob's open feed adds the post at the top.

Likes, comments and shares follow the same path with `post.updated`.

### 3.3 Data model (MongoDB)

```text
users { _id, email (unique), passwordHash, name, role, major | adminRole | speciality,
        bio, connections: [userId], createdAt }
posts { _id, authorId, authorName, authorRole, text, likes: [userId],
        comments: [{ id, authorId, authorName, text, createdAt }],
        shareCount, sharedFrom: { id, authorId, authorName, text } | null, createdAt }
        index { authorId: 1, createdAt: -1 }
```

Redis keys: `user:<id>` (profile, 5 min), `connections:<id>` (1 min), `revoked:<jti>` (until token expiry), channel `post-events`.

**Why these choices.** A post with its likes and comments inside fits a document store: one read gives the whole post. Redis is used three ways (cache, sign-out list, message channel), which keeps the number of systems small. A relational database was optional in the brief and is not needed.

### 3.4 Front-end architecture: Feature-Sliced Design

Both apps use the same layers. A layer imports only from layers below it, and a slice is used through its `index.js`. A unit test (`src/fsd.test.js`) fails CI if a rule is broken.

| Layer | What goes there | Horizon slices |
|---|---|---|
| app | start-up, session, navigation | App |
| pages | one screen each | auth, feed, people, profile |
| widgets | big blocks made of features and entities | post-card, header / tab-bar |
| features | one user action each | auth, create-post, like-post, comment-post, share-post, live-feed, search-users, connect-user, edit-profile |
| entities | business objects: model, API, small UI | user, post |
| shared | no business meaning | api, ui, config |

The look of both apps is in [DESIGN.md](DESIGN.md). The requests, answers and events between all parts are in [API.md](API.md).

### 3.5 Deployment

- **Local:** Docker Compose runs the 3 services, web app, MongoDB, Redis, Prometheus and Grafana.
- **Cluster:** Kubernetes namespace `horizon` with Istio sidecars, 2 replicas per service, MongoDB StatefulSet with a volume, Redis, one Ingress. Images come from GitHub Container Registry.
- **CI/CD:** each repo has a GitHub Actions workflow: tests on every pull request and on every push to `main`. After a push to `main`, it also builds and publishes the Docker image (`latest` and the commit SHA).

## 4. Organisation

| Part | Who | What it covers |
|---|---|---|
| DevOps and live feed | _name_ | horizon-infra and horizon-feed-service: CI, Docker, Kubernetes, Istio, the dashboard |
| Back-end | _name_ | horizon-user-service and horizon-post-service |
| Web | _name_ | horizon-web-app |
| Mobile and monitoring | _name_ | horizon-mobile-app, and in every service: metrics, SLOs and alerts |

One of us is also the project manager / scrum master: _name_.

**Way of working**
- Every task is a card on [our board](https://github.com/orgs/abderrahmen-org/projects/1), with columns Backlog → To do → In progress → Review → Done. Each card is linked to its story and its milestone.
- One branch per card, a small pull request, a review from a teammate, green CI, then merge.
- **Commit discipline:** each member builds and commits their own work, small and often, with clear messages (`feat: …`, `fix: …`, `test: …`). No pushing for others.
- **AI tools** are allowed. Whoever commits the code can explain what it does, how it works and why we chose it.
- **Definition of done:** code reviewed, tests written and passing, CI green, README or API.md updated if behaviour changed, running with Docker Compose.

## 5. Backlog

The full list of epics, stories and tasks is on [our board](https://github.com/orgs/abderrahmen-org/projects/1). Summary:

| Epic | What it covers | Milestone |
|---|---|---|
| E1 Project setup | organization, repos, board, starter code, CI, Docker Compose, API and design agreements | M1 |
| E2 Accounts and profiles | UC1–UC4 | M1–M2 |
| E3 Search and connections | UC5–UC6 | M2 |
| E4 Posts and interactions | UC7, UC8, UC10–UC12 | M3 |
| E5 Live feed | UC9 | M3 |
| E6 Web app | all use cases in the browser | M1–M5 |
| E7 Mobile app | all use cases on the phone | M1–M5 |
| E8 Containers and Kubernetes | images, Kubernetes, Istio | M1–M4 |
| E9 Reliability | SLOs, metrics, dashboard, alerts, load test, failure drill | M1–M5 |
| E10 More features | older posts, connection requests, profile photos | M4–M5 |

## 6. Milestones

Sessions are every other week. The second session presents this breakdown. Everyone has work in every milestone:

| | DevOps and live feed | Back-end | Web | Mobile and monitoring |
|---|---|---|---|---|
| **M1** | Starter code, CI, Docker Compose | Sign up, sign in | API client, sign-up page | API client, SLO document |
| **M2** | Published images, first Kubernetes files | Sign out, profiles, search, connections | Sign in, people, profiles, the look | Sign up, sign in, people, the look |
| **M3** | Live feed, Prometheus and Grafana | Posts, feed, likes, comments, shares | News feed, live updates | Feed, likes, comments, shares, metrics |
| **M4** | Kubernetes, Istio | Older posts, connection requests | The same in the browser, small screens and keyboard | Profiles, live updates, real phones, SLO rules |
| **M5** | Dashboard, failure drill | Profile photos, load test | Photos, final check | Alerts, requests and photos on the phone |

### M1 — Foundations
- **Objectives:** team, tools and the first working service.
- **Scope:** GitHub organization with one repo per service; the board with the backlog; this plan, API.md and DESIGN.md; starter code with CI in every repo; Docker Compose with MongoDB and Redis; sign up and sign in through the API; the first page of the web app.
- **Expected outcomes:** a person can sign up and sign in through the API; CI is green on every repo; every member has commits.

### M2 — Profiles, connections and the apps
- **Objectives:** a usable web app for accounts and people, and the start of the mobile app.
- **Scope:** profiles by role, sign-out that works everywhere, search, connections, Redis cache; web pages for sign-in, people and profiles; the same first screens on the phone; images published by CI.
- **Expected outcomes:** demo: two people sign up in the browser, find each other and connect; one of them signs in on a phone.

### M3 — Posts and the live feed
- **Objectives:** the core of the social network.
- **Scope:** post-service (posts, feed, likes, comments, shares); feed-service with Socket.IO and Redis pub/sub; the news feed on web and mobile; metrics in every service, collected by Prometheus.
- **Expected outcomes:** demo: Lina posts and Omar sees it appear live; likes and comments update live; everything runs with `docker compose up`.

### M4 — Kubernetes and more features
- **Objectives:** run Horizon the way it would run in production, and finish the mobile app.
- **Scope:** Kubernetes with an Ingress and two copies of each service; Istio; live updates and profiles on the phone; older posts and connection requests.
- **Expected outcomes:** demo on a phone and on minikube; a pod can be deleted without users noticing.

### M5 — Reliability and final delivery
- **Objectives:** prove that Horizon is reliable, and finish.
- **Scope:** SLO dashboard with error budgets, alerts, load test, failure drill (stop MongoDB and watch the alerts), profile photos, bug fixes, final docs, one reflection per person.
- **Expected outcomes:** the dashboard shows real data, and an alert fires and clears in a drill; final demo of every use case on web and mobile.

## 7. Risks

| Risk | Effect | What we do |
|---|---|---|
| Work lands at the end | Bad commit history, stressful demos | Small tasks, weekly check of each member's commits |
| WebSockets behind several replicas | Live feed breaks | WebSocket-only transport; each replica gets every Redis event |
| Shared JWT secret leaks | Anyone can forge tokens | Secret only in `.env` / Kubernetes Secret, never in Git |
| Cluster resources on laptops | Kubernetes demo is slow | Small resource requests; Compose as a fallback |
| One person knows a part | Can't explain it in review | Pair reviews; everyone presents a part each milestone |
