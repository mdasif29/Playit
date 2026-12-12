# Play Partner Finder

A beginner-friendly MERN stack application that helps people find local partners to play **badminton** or **chess** in person. Users browse and book games online, then meet offline at a physical venue to play.

---

## Project Purpose

Finding reliable partners for sports like badminton or over-the-board chess is difficult. Play Partner Finder solves this by letting users host games, filter upcoming games by sport/city/date/skill, request to join games, manage acceptances, and track reliability with a points system.

There is **only one account type**. "Host" and "player" are per-game roles—the same user can host one game and join another.

---

## Features

- JWT + `bcryptjs` authentication (Register, Login, Get Current User)
- Create, edit, list, filter, and cancel offline/in-person games
- **"I will also play in this game"** (`hostPlaying`) option when hosting
- Server-calculated player spot capacity (`spotsTotal`)
- Join request workflow: request to join, accept/reject, remove player, cancel/leave
- Re-request support if a player cancelled/left (rejected/removed requests remain blocked)
- Minimum points requirement (`minPoints`) to join a game
- Post-game attendance tracking (`+2` attended, `-3` no-show, floored at `0`)
- Concurrency-safe spot reservation and one-time conditional attendance updates

---

## Tech Stack

- **Backend:** Node.js, Express.js, MongoDB, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, Jest, Supertest
- **Frontend:** React.js, Vite, JavaScript, React Router, Axios, Plain CSS

---

## Folder Structure

```text
play-partner-finder/
  server/
    config/
      db.js              # MongoDB connection helper
      sports.js          # Single source of truth for sports, formats, and spotsTotal
    controllers/
      authController.js
      gameController.js
      requestController.js
    middleware/
      authMiddleware.js
      errorMiddleware.js
      validateMiddleware.js
    models/
      User.js
      Game.js
      JoinRequest.js
    routes/
      authRoutes.js
      gameRoutes.js
      requestRoutes.js
    tests/
      setup.js
      sports.test.js
      errorMiddleware.test.js
      auth.test.js
      games.test.js
      requestsAndPoints.test.js
      Play_Partner_Finder.postman_collection.json
    utils/
      AppError.js
    .env.example
    app.js               # Express app export (used by server.js and Supertest)
    server.js            # Connects MongoDB and starts HTTP server
  client/
    src/
      components/
        GameCard.jsx
        Navbar.jsx
        ProtectedRoute.jsx
      context/
        AuthContext.jsx
      pages/
        CreateGamePage.jsx
        EditGamePage.jsx
        GameDetailsPage.jsx
        GamesListPage.jsx
        LoginPage.jsx
        MyHostedGamesPage.jsx
        MyRequestsPage.jsx
        RegisterPage.jsx
      services/
        api.js
      App.jsx
      index.css
      main.jsx
    .env.example
  README.md
```

---

## Setup Instructions

### Prerequisites

- Node.js (v18+ recommended)
- MongoDB (local MongoDB server or MongoDB Atlas connection string)

### 1. Environment Variables

Create `server/.env` from `server/.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/play-partner-finder
MONGO_URI_TEST=mongodb://127.0.0.1:27017/play-partner-finder-test
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

Optionally create `client/.env` from `client/.env.example`:

```env
VITE_API_URL=http://localhost:5000/api
```

### 2. Install & Run Backend

```bash
cd server
npm install
npm run dev
```

The backend runs on `http://localhost:5000` (health check: `GET /api/health`).

### 3. Install & Run Frontend

```bash
cd client
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`.

---

## Authentication

- Passwords are never stored in plain text (`bcryptjs` hashes passwords before saving in `User.js`).
- Password hashes have `select: false` and are stripped from `toJSON` and all API responses.
- Protected endpoints require the header:

```text
Authorization: Bearer <your_jwt_token>
```

---

## `hostPlaying` Behavior & Spots Calculation

**Spots are calculated on the server so the client cannot send incorrect numbers.**

- All sport rules live in one file: `server/config/sports.js`.
- If the frontend sends `spotsTotal`, the server rejects it with `400 Bad Request`.
- If host is playing (`hostPlaying: true`), one player place is automatically occupied by the host.
- The host does not create a join request for their own game.
- `spotsTotal` represents places available for **other** players (`spotsFilled` tracks accepted joiners):

| Sport | Format | Total Players Needed | Host Playing | `spotsTotal` (for joiners) |
|---|---|---:|---|---:|
| Badminton | Singles | 2 | Yes | 1 |
| Badminton | Singles | 2 | No | 2 |
| Badminton | Doubles | 4 | Yes | 3 |
| Badminton | Doubles | 4 | No | 4 |
| Chess | 1v1 | 2 | Yes | 1 |
| Chess | 1v1 | 2 | No | 2 |

On the frontend, when `hostPlaying` is `true`, the host is counted in the displayed player total (for example, `Players: 2 / 4`).

---

## Points System & Attendance

- Every new user starts with **10 points**.
- Games can define `minPoints` (default `0`). Players below `minPoints` cannot send a join request.
- Every join request shows the player's current points so the host can decide.
- After the game's `dateTime` has passed (and if the game was not cancelled), the host can mark each accepted player's attendance once:
  - `attended`: **+2 points**
  - `no-show`: **-3 points** (minimum 0)
- A conditional MongoDB update (`attendance === "none"`) ensures double-clicks or concurrent requests cannot apply points twice.
- **The host does not receive or lose points for their own game**, preventing point farming.

---

## Important Business Rules

- **Offline-only games:** All games (Badminton and Chess) are in-person meetups (`city` and `venueName` are required).
- **Host editing lock:** Once at least one join request has been accepted, the host cannot change `sport`, `format`, or `hostPlaying`, nor reduce capacity below accepted players.
- **Safe concurrency on Accept:** Accepting a join request uses an atomic conditional `findOneAndUpdate` (`spotsFilled < spotsTotal` and `status === "open"`) so two simultaneous accepts cannot overfill a game.
- **Leaving / Removing:** When an accepted player leaves or is removed, `spotsFilled` decreases by 1 and a `full` game reopens to `open`. Cancelling a `pending` request does not change `spotsFilled`.
- **Host cancellation:** Cancelling a game sets game status to `cancelled` and updates `pending` requests to `cancelled`, without altering accepted players' attendance history.
- **No `completed` status:** Past games are detected by comparing `dateTime` with the current time.

---

## API Overview

### Auth
- `POST /api/auth/register` — Create user account (starts with 10 points)
- `POST /api/auth/login` — Login and get JWT token
- `GET /api/auth/me` — Get current logged-in user (protected)

### Games
- `POST /api/games` — Create a game (protected)
- `GET /api/games` — List upcoming non-cancelled games sorted by soonest `dateTime` (filters: `sport`, `city`, `date`, `skillLevel`, `format`, `mode`, `openOnly`)
- `GET /api/games/:id` — Get game details + accepted players
- `PUT /api/games/:id` — Edit game (host only)
- `PATCH /api/games/:id/cancel` — Cancel game (host only)
- `GET /api/games/mine/hosted` — List games hosted by current user (protected)

### Join Requests & Attendance
- `POST /api/games/:id/join` — Request to join a game (protected)
- `GET /api/games/:id/requests` — View join requests with requester points (host only)
- `PATCH /api/requests/:id/respond` — Accept or reject (`{ action: "accept" | "reject" }`, host only)
- `PATCH /api/requests/:id/remove` — Remove an accepted player (host only)
- `PATCH /api/requests/:id/attendance` — Mark `attended` or `no-show` after game time (host only)
- `PATCH /api/requests/:id/cancel` — Player withdraws pending request or leaves accepted game (protected)
- `GET /api/requests/mine` — List current user's join requests (protected)

---

## Testing

### Jest + Supertest

Make sure MongoDB is running and `MONGO_URI_TEST` (or default `mongodb://127.0.0.1:27017/play-partner-finder-test`) is reachable, then run:

```bash
cd server
npm test
```

To run only the unit tests (no database required):

```bash
cd server
npx jest tests/sports.test.js tests/errorMiddleware.test.js
```

### Postman Testing

Import [server/tests/Play_Partner_Finder.postman_collection.json](server/tests/Play_Partner_Finder.postman_collection.json) into Postman. It includes automated test assertions for Auth, all 6 sport/format/`hostPlaying` combinations, `spotsTotal` rejection, join/accept/leave flows, and attendance points.
