# How the parts talk to each other

This is the agreement between the web app, the mobile app and the services. Build against it, even while the other side isn't ready yet.

**To change something, change this file first**, in a pull request of its own, and ask everyone it affects for a review.

## The basics

- The apps only know one address: the web app's. Its nginx passes `/api/auth` and `/api/users` on to user-service, `/api/posts` to post-service, and `/socket.io` to feed-service.
- Requests and answers are JSON. Ids are strings. Dates look like `2027-01-15T09:30:00.000Z`.
- Every request needs the header `Authorization: Bearer <token>`, except sign-up, sign-in and `/health`.
- An error looks like this: `{ "error": "Wrong email or password" }`.

| Status | What it means |
|---|---|
| 400 | What you sent isn't valid |
| 401 | No token, or it is wrong, expired or signed out |
| 404 | It doesn't exist |
| 409 | The email is already used |
| 500 | Something broke in the service |

## What the answers contain

**Person**: what everyone who is signed in can see.

```json
{ "id": "…", "name": "Lina Haddad", "role": "student", "major": "Computer science", "bio": "", "connectionCount": 3 }
```

`role` is `student`, `staff` or `teacher`. Each role has one field of its own: `major`, `adminRole` or `speciality`.

**Me**: my own profile. The same as Person, plus `email` and `connections`, the list of my connections' ids.

**Post**

```json
{
  "id": "…",
  "authorId": "…", "authorName": "Lina Haddad", "authorRole": "student",
  "text": "The library is open until midnight this week.",
  "likes": ["<person id>"],
  "comments": [{ "id": "…", "authorId": "…", "authorName": "Omar Said", "text": "Thanks!", "createdAt": "…" }],
  "shareCount": 0,
  "sharedFrom": null,
  "createdAt": "…"
}
```

For a shared post, `sharedFrom` is `{ "id", "authorId", "authorName", "text" }` of the first post.

## user-service, port 3001

| Request | You send | Answer |
|---|---|---|
| `POST /api/auth/register` | `email`, `password`, `name`, `role` and the role's own field | 201 `{ token, user }`, where `user` is Me |
| `POST /api/auth/login` | `email`, `password` | 200 `{ token, user }`, where `user` is Me |
| `POST /api/auth/logout` | | 204 |
| `GET /api/users/me` | | 200 Me |
| `PATCH /api/users/me` | one or more of `name`, `bio` and my role's own field | 200 Me |
| `GET /api/users/search?q=lin` | | 200 a list of Persons, 20 at most, without me |
| `GET /api/users/:id` | | 200 Person |
| `GET /api/users/:id/connections` | | 200 a list of ids. post-service uses it to build feeds. |
| `POST /api/users/:id/connect` | | 204. Connects both people at once. |
| `DELETE /api/users/:id/connect` | | 204. Disconnects both people. |

- Email: a valid address of 200 characters at most. Upper and lower case count as the same.
- Password: 8 to 72 characters.
- Name and the role's own field: 1 to 100 characters. Bio: up to 500.
- A wrong email and a wrong password give the same error, so nobody can find out who has an account.

## post-service, port 3002

| Request | You send | Answer |
|---|---|---|
| `POST /api/posts` | `text`, 1 to 1000 characters | 201 Post |
| `GET /api/posts/feed` | | 200 the 50 newest posts by me and my connections, newest first |
| `GET /api/posts/user/:userId` | | 200 that person's 50 newest posts, newest first |
| `POST /api/posts/:id/like` | | 200 Post. Likes it, or takes my like back. |
| `POST /api/posts/:id/comments` | `text`, 1 to 500 characters | 201 Post |
| `POST /api/posts/:id/share` | `text`, 0 to 1000 characters | 201 the new Post |

- Text is plain text. The services store it as it is, and the apps show it as text, never as HTML.
- Sharing a share points at the first post, and raises the `shareCount` of that first post.

## The live feed

**Between the apps and feed-service, port 3003.** Connect with Socket.IO at the path `/socket.io`, with `transports: ['websocket']` and `auth: { token }`. The service refuses a token that isn't valid.

| Event you receive | What comes with it |
|---|---|
| `post.created` | the new Post |
| `post.updated` | the Post after a like, a comment or a share |

You only receive posts by you and your connections.

**Between post-service and feed-service.** post-service publishes this on the Redis channel `post-events` after every change:

```json
{ "type": "post.created", "post": { "id": "…" }, "audience": ["<person id>"] }
```

`post` is the whole Post. `audience` is its author and the author's connections, and feed-service sends the event to nobody else.

## The token

- A JWT signed with HS256 and `JWT_SECRET`, valid for 1 day. It holds `sub` (the person's id), `name`, `role` and `jti` (an id for this token).
- Every service checks the signature itself, so it doesn't have to ask user-service.
- Signing out saves the key `revoked:<jti>` in Redis until the token would have expired. Every service refuses a token that has this key.

## Settings and data

| Setting | Used by | In Docker Compose |
|---|---|---|
| `PORT` | every service | 3001, 3002 and 3003 are the defaults |
| `REDIS_URL` | every service | `redis://redis:6379` |
| `JWT_SECRET` | every service | from `.env`, the same everywhere |
| `MONGO_URL` | user-service, post-service | `mongodb://mongo:27017` |
| `USER_SERVICE_URL` | post-service | `http://user-service:3001` |

- MongoDB: the database is `horizon`. user-service owns the collection `users`, and post-service owns `posts`. No service reads the other's collection.
- Every service answers `GET /health` with `{ "status": "ok" }`.
