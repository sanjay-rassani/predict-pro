# Football Predictions

A private admin dashboard and a public mobile app, connected to the same database. The admin picks real matches, adds a prediction and publishes it: the final result (1, X, 2), over or under any number of goals, a Giant Killing (a surprise, with odds), or any mix of the three. Each kind has its own section in the app. The app shows only published matches, with live scores, goal notifications with sound (each user can turn them off) and the final Correct / Wrong result.

| Part | Folder | Built with |
| --- | --- | --- |
| API and live updates | `backend/` | Node.js, Express, PostgreSQL, Socket.IO |
| Admin dashboard (web) | `admin/` | Next.js |
| App (Android, iPhone) | `mobile/` | Flutter |

## Run it on your computer

```bash
docker compose up -d postgres
cp backend/.env.example backend/.env      # add API_FOOTBALL_KEY, set LIVE_DEMO_MODE=false
cd backend && npm ci && npm start         # http://localhost:3001
cd admin && npm ci && npm run dev         # http://localhost:3000
cd mobile && ./run.sh chrome              # needs Flutter
```

Without an API key the backend plays generated demo matches in real time. The login for local use is in `backend/.env`.

## Put it online

You need a server with Docker and two web addresses that point to it.

```bash
cp .env.prod.example .env.prod            # fill in every value
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
cd mobile && ./run.sh apk https://api.example.com
```

HTTPS certificates are created automatically. The backend refuses to start in production with the default password or secret.

### Free hosting for testing

`render.yaml` sets up the backend and dashboard on Render's free plan. The database is a free Neon project, because Render deletes free databases after 30 days. The free backend sleeps after 15 minutes without visitors and takes about a minute to wake up, so use a paid plan or a server for real users.

## How it behaves

- Each kind of prediction is judged on its own, on the score after 90 minutes. Extra time and penalties do not count.
- A prediction can be edited until the match finishes, then only deleted.
- Live scores are requested only while a match with a prediction is on. If the API plan is running low on daily requests, updates slow down instead of stopping.
- API-Football's Free plan covers only yesterday, today and tomorrow, with 100 requests a day. Use the PRO plan for real users.
- The live tracker shows goals and cards on a timeline. API-Football is not known to offer ball position data.

## Tests

```bash
docker compose exec postgres createdb -U postgres predict_pro_test   # once
cd backend && npm test && npm run lint
cd admin && npm run lint && npm run build
cd mobile && flutter test && flutter analyze
```

The backend tests erase the database they use, so they run on `predict_pro_test`.

## Older features

The first version had 1X2 tips, automatic signals, news and Free / Premium users. That code is still in the backend, switched off by `LEGACY_FEATURES=false`. `DEMO.md`, `SETUP.md`, `TODO.md` and `predict-pro-cursor-spec.md` describe that version.
