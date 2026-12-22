# SCHEDORA — Smart Timetable Recovery

AI-powered college timetable emergency management app built for **AIgnite 2026**.

## Features
- **Custom SCHEDORA Timetable Logo & Modern SaaS Dashboard**: Clean visual hierarchy, live KPI summary, before/after table diffs, and real-time resource availability matrix.
- **Voice Input (Mic) + Natural-Language Text**: Click the mic button to speak disruptions (e.g., *"Patil sir is not available from 10 to 11"*). The transcript appears automatically in the input box so faculty can review/edit before clicking **Fix Timetable**.
- **Manage Live Data + Persistence**: Add or remove real timetable classes and free faculty/rooms via **Manage Data** (persisted in `localStorage`), or reset anytime to the AIgnite 2026 PDF sample data.
- **Deterministic Clash-Free Solver**: Independently verifies zero teacher, class, or room clashes; enforces lab compatibility; handles sequential disruptions & repairs invalidated earlier fixes; honestly admits when no valid replacement exists.
- **Copy & Download Student Notices**: Generates WhatsApp-ready class update notices.

## API & Optional LLM Setup
SCHEDORA works **100% out of the box without any API key** using its built-in NLP parser + deterministic clash-free solver.
Optionally, add either key in Render Environment Variables (or `.env.local`) for LLM-assisted parsing:
```env
GEMINI_API_KEY=
OPENAI_API_KEY=
```

## Run Locally
```bash
npm install
npm test
npm run dev
```

## Deploy with Docker (Render)
This repo includes a multi-stage `Dockerfile` configured with Next.js standalone output. Deploy directly as a Docker Web Service on Render.
