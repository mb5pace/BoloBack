# Vercel deployment report

Status: Prepared locally. Production and cloud persistence remain unverified.

The Vercel function uses the existing routes and serves the original public assets. Turso is the selected provider and needs a fresh hosted database. The function reads credentials from Vercel environment variables and uses parameterized statements. The public demo displays a notice before feedback, limits submissions to 30 per minute across instances and caps dashboard analytics at the latest 500 records. Local SQLite stays on the Docker volume.

GitHub main was reachable at the start of this work. Vercel CLI reported that it was logged out. Configure TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for Preview and Production in the boloback project. Public HTTPS, cloud feedback persistence and physical microphone acceptance remain pending.
Docker verification passed with docker compose up -d --build --wait. The existing volume was retained, all eight tests passed in the Node.js 24 container, and localhost:3000/api/health returned status ok with no .env file.
