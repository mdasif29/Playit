# Play Partner Finder

A full-stack MERN application that helps people find local partners to play **badminton** or **chess** in person. Users browse and book games online, then meet offline at a physical venue to play.

- **Live Frontend (Vercel):** https://playit-green.vercel.app
- **Live Backend Health Check (Render):** https://playit-emu7.onrender.com/api/health
- **GitHub Repository:** https://github.com/mdasif29/Playit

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

- **Backend:** Node.js, Express.js, MongoDB (MongoDB Atlas), Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, Jest, Supertest
- **Frontend:** React.js, Vite, JavaScript, React Router, Axios, Plain CSS (Neobrutalism UI)
- **Deployment:** Render (Backend Web Service) & Vercel (Frontend Static App)

---

## Application Architecture

The project follows a decoupled **client-server REST architecture** with server-side validation and database-level concurrency safety:

```text
React + Vite Client (Vercel)
   │  Axios HTTP + JWT Bearer Token
   ▼
Express.js API Server (Render)
   ├── Middleware: JWT Auth (protect), express-validator, Global Error Handler
   ├── Config: server/config/sports.js (single source of truth for spotsTotal)
   ├── Controllers: authController, gameController, requestController
   └── Mongoose Models: User, Game, JoinRequest (compound unique index)
   │
   ▼
MongoDB Atlas (Users, Games, JoinRequests)
```

1. **Client (`client/`):** React Router manages routes (`/`, `/login`, `/register`, `/create`, `/games/:id`, `/games/:id/edit`, `/my-hosted`, `/my-requests`). `AuthContext` persists the JWT token and keeps the current user's points updated via `/api/auth/me`.
2. **Server (`server/`):** Express routes validate inputs (`express-validator`), verify JWTs (`authMiddleware.js`), enforce host/player authorization, calculate `spotsTotal` on the server, and perform atomic conditional `findOneAndUpdate` operations on MongoDB to prevent overfilling spots or double-counting attendance points.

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

---

## Short Demonstration Walkthrough

1. **Register / Login:** Open `https://playit-green.vercel.app`, register two accounts (User A as Host, User B as Player). Each account starts with `10` points.
2. **Create a Game:** Log in as User A, click **Create Game**, pick Badminton (`doubles`) or Chess (`1v1`), check **"I will also play in this game"** (`hostPlaying`), and submit. Notice the frontend never sends `spotsTotal`—the server computes it (`3` open spots for Badminton Doubles when host plays, displaying `1 / 4` players).
3. **Filter & Join:** Log in as User B, filter games by sport/city/date/skill/open spots, open the game details, and click **Request to Join**.
4. **Accept & Manage:** Log back in as User A, open **My Hosted → View Details**, see User B's points on the join request, and click **Accept** (`spotsFilled` increments atomically).
5. **Post-Game Attendance:** Once the game's `dateTime` passes, User A can mark User B once as **Attended (+2 pts)** or **No-Show (-3 pts)** while the host never earns points for their own game.

*(You can also add screenshots of the Neobrutalist Home Page, Game Details, and Host Controls inside a `docs/` folder and link them here.)*

---

## AI Development Experience (Code0)

I used **Code0** as an iterative pair-programming and architecture review assistant across staged milestones—from initial design review through testing, UI styling, and cloud deployment. Rather than generating the entire app in one shot, I worked in structured stages (design review → models/config → auth → games → join requests → points/attendance → frontend → tests → deployment), reviewing every file, verifying business rules, and catching configuration or edge-case issues along the way.

### 5 Specific Tasks Where I Used Code0

1. **Stage 0 Design Review & Edge-Case Analysis:** Before writing code, I used Code0 to audit the project specification for ambiguities and risks—identifying why replica-set transactions can fail on standalone MongoDB, clarifying offline-only game rules, and defining how cancelled join requests can re-request while rejected/removed ones stay blocked.
2. **Server-Side `spotsTotal` Config & Security Enforcement:** Code0 helped structure `server/config/sports.js` as a single source of truth for sport player counts (`badminton` singles/doubles, `chess` 1v1) and enforce rejecting client-supplied `spotsTotal` values while parsing `hostPlaying` safely.
3. **Concurrency-Safe Accept & One-Time Attendance Updates:** I used Code0 to design atomic MongoDB `findOneAndUpdate` conditional queries so simultaneous accept requests cannot overfill `spotsFilled < spotsTotal` and duplicate attendance clicks cannot award `+2` or deduct `-3` points more than once.
4. **Neobrutalism Plain-CSS Frontend Restyling:** After building the core React + Vite pages, I provided a visual reference image and used Code0 to restyle `index.css`, `Navbar.jsx`, `GameCard.jsx`, and all pages into a bold Neobrutalism UI with grid backgrounds, hard shadows, and color-coded headers using plain CSS.
5. **Testing, Git Setup, & Cloud Deployment Debugging:** Code0 helped create Jest unit/Supertest suites and a Postman collection, initialize the Git repository while keeping `.env` ignored, and diagnose live deployment errors (`querySrv ECONNREFUSED` DNS lookup, MongoDB Atlas `0.0.0.0/0` IP access, missing `/api` in `VITE_API_URL`, and trailing-slash CORS mismatch between Vercel and Render).
