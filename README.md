# ClassRescue

AI-powered college timetable recovery web app built for **AIgnite 2026**.

## Features
- **Natural-language disruption input**: Understands varied phrasing (e.g., *"Patil sir is on leave after 11"*, *"Patil sir won't be there post 11"*, *"Lab 2 PCs are down today"*) and asks for clarification when ambiguous.
- **Deterministic clash-free solver**: Verifies zero faculty, class, or room clashes in TypeScript—never relies solely on an LLM.
- **Lab-aware replacement**: Lab sessions strictly require a lab (never an ordinary classroom), and unfixable slots are honestly reported.
- **Multi-step sequential disruptions**: Builds on the updated timetable and repairs earlier fixes if they become invalid.
- **Copy-ready student notices**: Generates concise class update notices for student groups.
- **Optional LLM mode**: Works 100% offline/without keys, or set `GEMINI_API_KEY` / `OPENAI_API_KEY` in `.env.local` for LLM-assisted parsing.

## Run Locally
```bash
npm install
npm run dev
```

## Run Tests
```bash
npm test
```
