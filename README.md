# NovaTrade Full-Stack (Custom) — Ready-to-deploy scaffold

This project is a full-stack scaffold built from your Bolt export and configured to use your Cloud PostgreSQL database.

Set environment variables in backend/.env before running:
- DATABASE_URL
- JWT_SECRET
- ADMIN_EMAIL
- ADMIN_PASSWORD

Quickstart (Docker Compose):
1. Copy backend/.env.example -> backend/.env and edit DATABASE_URL and secrets.
2. docker compose up --build
