# Labyrinth

Situational English for luxury resellers, survival expats, and deep-niche collectors.
Polaroid flashcards, market-intelligence cards, AI draft decks, and an offline-first
study flow — hosted at `https://yanlai.agaii.org/Labyrinth/`.

## Layout

```
Labyrinth/
  backend/           # FastAPI + SQLite (port 16891)
  frontend/          # React + Vite + Tailwind (SPA served at /Labyrinth/)
  systemd/           # labyrinth-backend.service
  nginx/             # location block to include in yanlai.agaii.org vhost
  deploy.sh          # build + rsync + systemd + nginx on tang-server-org
```

## Local dev

```bash
# Backend
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python run.py          # -> 127.0.0.1:16891

# Frontend (separate terminal)
cd frontend
npm install
npm run dev            # -> 127.0.0.1:5191/Labyrinth/  (proxies /Labyrinth/api to 16891)
```

## Deploy

```bash
./deploy.sh                # build frontend, sync both, reload nginx
./deploy.sh frontend       # re-deploy only the SPA
./deploy.sh backend        # re-deploy only the API
./deploy.sh nginx          # re-push nginx snippet only
```

Deploy targets `ssh tang-server-org` (Baota panel):

- **SPA**: `/www/wwwroot/yanlai.agaii.org/Labyrinth/`
- **Backend**: `/www/wwwroot/yanlai.agaii.org/Labyrinth-backend/` (venv + systemd)
- **Nginx**: `/www/server/panel/vhost/nginx/extension/yanlai.agaii.org/labyrinth.conf`
- **Service**: `systemctl status labyrinth-backend`
- **Logs**: `journalctl -u labyrinth-backend -f`

## AI deck generation

Optional. Configure in `/www/wwwroot/yanlai.agaii.org/Labyrinth-backend/.env`:

```
LABYRINTH_AI_BASE_URL=https://api.x.ai/v1
LABYRINTH_AI_API_KEY=...
LABYRINTH_AI_MODEL=grok-3-mini
```

Without credentials the backend falls back to a persona-aware starter deck so the
user is never fully blocked.

## Design

- Scrapbook / Polaroid aesthetic with warm sepia palette, handwritten headers,
  masking-tape strips, and film-grain overlays.
- Neo-brutalist UI skeleton: 2-pixel ink borders, offset block shadows, chunky buttons.
- "Rewind" mechanic on wrong answers: screen edges pick up chromatic aberration,
  card glitches and sweeps back off-screen while a downward-sweep synth plays.
- No emoji icons — all iconography is lucide-react SVGs.

## Offline first

- Opened decks are cached to IndexedDB (`idb-keyval`); study sessions keep working
  without a network.
- Wrong-answer reviews made offline are queued and replayed when the client reconnects.
- Uploaded images are re-encoded server-side to WebP and aggressively cached.
