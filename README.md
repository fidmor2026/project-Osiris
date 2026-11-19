# Osiris — AI Studio

Osiris bygger webbplatser, spel och SVG-illustrationer med Groq. Projekt, konversationshistorik och ångra-versioner lagras i Supabase. Röstinmatning använder webbläsarens Web Speech API. Omarket visar projekt till salu; checkout ingår inte.

## Kom igång

1. Konfigurera `.env`:

   ```env
   GROQ_API_KEY=din_groq_api_nyckel
   NEXT_PUBLIC_SUPABASE_URL=https://ditt-projekt.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=din_publishable_key
   ```

2. Kör SQL-migreringen `supabase/migrations/20261119090000_osiris_projects_rls.sql` i Supabase SQL Editor. Den kompletterar `projects` med ägarskap, versioner och marknadsplatsfält och sätter RLS-policyer.
3. Aktivera **Anonymous Sign-Ins** i Supabase Dashboard → Authentication → Providers. Osiris skapar en beständig anonym session automatiskt; ingen e-post, inloggning eller registrering behövs.
4. Installera och starta appen:

   ```bash
   npm install
   npm run dev -- --port 3002
   ```

5. Öppna [http://localhost:3002](http://localhost:3002).

## Funktioner

- Automatisk anonym Supabase-session; ingen inloggnings- eller registreringsskärm.
- Projekt, chatt och versionshistorik sparas i Supabase med ägarbaserad RLS.
- Publicerade projekt visas via `/p/[slug]`.
- Omarket-listningar kan ha ett pris. Betalning sker utanför appen; checkout är inte implementerad.
- Välj Groq `openai/gpt-oss-20b` (snabb) eller `openai/gpt-oss-120b` (stark). Llama 3.1/3.3-modellerna i ursprungliga önskemålet har avvecklats för utvecklarkonton.
- Spel uppmanas att lägga till Web Audio-effekter. Bilder kan bäddas in från Pollinations.

Migreringen fyller inte i ägare för äldre projekt. Befintliga rader har `owner_id = NULL` och behöver tilldelas en Supabase Auth-användare innan de kan visas i den privata projekthistoriken. Anonyma projekt är knutna till den beständiga webbläsarsessionen; rensning av webbläsarens webbplatsdata kan göra att ägaren inte längre kan komma åt dem.
