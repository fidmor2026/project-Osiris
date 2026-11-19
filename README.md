# Osiris — AI Studio

En enkel AI-byggare med Next.js App Router, TypeScript och Tailwind CSS. Beskriv en webbplats, ett spel eller en illustration i chatten, så genererar Groq en fristående HTML-fil som visas i en isolerad förhandsvisning. Spel byggs med HTML5 Canvas och bilder/illustrationer som SVG.

## Kom igång

1. Lägg till din nyckel i `.env`:

   ```env
   GROQ_API_KEY=din_groq_api_nyckel
   ```

2. Installera beroenden och starta utvecklingsservern:

   ```bash
   npm install
   npm run dev
   ```

3. Öppna [http://localhost:3000](http://localhost:3000).

API-rutten `/api/generate` använder Groq-modellen `openai/gpt-oss-120b`. `.env` är ignorerad av Git.

Fortsätt iterera genom att beskriva ändringar i chatten; aktuell HTML skickas med till modellen. **Ångra** återställer föregående genererade version.
