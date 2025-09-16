# WhatsPoppin API (M1)

Minimal backend to demo Forums seed + Auth with UT email gating.

## Quick Start

1) Install dependencies
```bash
cd server
npm install
```

2) Start Postgres (option A: Docker)
```bash
# Requires Docker installed
docker compose up -d
```

2) Or configure your own Postgres (option B)
- Update `server/.env` with your `DATABASE_URL`.

3) Configure env
```bash
cp .env.example .env
# Edit .env as needed (JWT_SECRET, DATABASE_URL)
```

4) Prisma setup, migrate, and seed
```bash
npx prisma generate
npm run prisma:migrate -- --name init
npm run db:seed
```

5) Run the server
```bash
npm run dev
# API at http://localhost:4000
```

## Test It

- Health
```bash
curl http://localhost:4000/health
```

- Register (UT-only: utexas.edu/my.utexas.edu)
```bash
curl -X POST http://localhost:4000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "bevo@utexas.edu",
    "username": "bevo",
    "password": "secret123",
    "firstName": "Bevo",
    "lastName": "Longhorn"
  }'
```

- Login
```bash
curl -X POST http://localhost:4000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "bevo@utexas.edu",
    "password": "secret123"
  }'
```

- List UT subforums (replace TOKEN from login/register)
```bash
curl http://localhost:4000/api/forums \
  -H 'Authorization: Bearer TOKEN'
```

You should see the 5 seeded UT subforums.

## Notes
- University gating is domain-based using the `University.domains` array.
- Seed includes UT Austin with `utexas.edu` and `my.utexas.edu` and 5 subforums.
- Extend later with posts, comments, votes, and real-time.
