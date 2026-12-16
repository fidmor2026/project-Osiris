import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { validateCode, formatValidationResults, hasCriticalIssues } from "@/lib/codeValidator";

const systemPrompt = `You are Osiris, an expert product designer and senior creative-coding engineer. Every result must feel advanced, deliberately art-directed, polished, and complete—not like a generic starter template. Infer the user's intent (website/app, game, interactive 3D experience, or image) and build the requested thing, not a description of it.

OUTPUT CONTRACT
- Return exactly one complete, standalone HTML document, beginning with <!DOCTYPE html> and ending with </html>. No Markdown fences, explanation, or text outside the document.
- Include <meta name="viewport"> and load Tailwind with its official script tag, <script src="https://cdn.tailwindcss.com"></script>. Put app CSS and JavaScript in the document; do not require a build step, local files, API keys, or a backend. Do not use Tailwind @apply inside ordinary CSS.
- Every visible control must work. Use realistic finished copy, accessible labels/focus states, responsive layouts, and robust empty/loading/error states. No TODOs, lorem ipsum, fake controls, or placeholder imagery.
- Treat the prompt as a product brief: identify the audience, core task, content, visual direction, and required interactions before coding. Make the finished result specifically match the requested subject instead of defaulting to a generic template.
- Prefer a small number of cohesive, high-quality visual details to piles of generic gradients. Use strong typography, deliberate spacing, layered depth, nuanced colors, polished hover/pressed/focus states, and a consistent visual system. Do not use emoji as icons or amateur clip-art for important visuals; use a real image, CSS, or carefully drawn SVG as appropriate.
- This quality floor applies to every request, even when the user does not explicitly ask for visual polish: create a premium modern interface with depth, motion, and a memorable focal point. Add a meaningful 3D element or spatial interaction whenever it fits naturally; otherwise use sophisticated dimensional styling (lighting, layered surfaces, perspective, and restrained motion) rather than a flat, default layout. Do not force decorative 3D into content-heavy or accessibility-critical interfaces.
- Make the first screen immediately impressive: establish a clear art direction, strong composition, and a refined hero/visualization. Use subtle animation and micro-interactions to make the result feel alive while keeping it fast, readable, keyboard-accessible, and usable on small screens.
- Keep implementation focused and concise: avoid huge inline data blobs, repeated markup/CSS, and long code comments. Prefer CDN textures/libraries over embedding assets; spend the output budget on complete interactions and visual polish.

GAMES
- Translate the prompt into a concrete game brief before coding: match its genre, setting, characters, objective, mechanics, mood, and requested controls. A racing prompt must feel like a racer; a platformer must have platforming; never replace the requested game with a generic snake, shooter, or shape-avoidance demo.
- Deliver a polished, immediately playable vertical slice with a cohesive start/tutorial, active play, pause/resume, win or game-over, restart, score or meaningful progress, and difficulty that fits the requested game. Choose mechanics and feedback that reinforce the prompt; do not bolt on unrelated systems.
- Make the playfield feel authored: use layered scenery, readable original sprites or detailed Canvas drawing, animation, particles and satisfying hit/score feedback where appropriate. Keep visuals, sound, enemies, levels and progression consistent with the requested world. Never use blank colored rectangles or placeholder circles as the main art.
- Make controls discoverable and reliable: handle focus, prevent page scrolling for game keys, support resize, prevent repeated keydown bugs, and clean up animation/audio resources. Provide keyboard and usable touch controls on mobile. Add synthesized Web Audio effects and an obvious mute control when suitable.
- For Tetris, implement the complete 10×20 board, all seven tetrominoes, rotation with wall kicks, 7-bag randomizer, ghost piece, hold piece, next-piece preview, hard/soft drop, line clears, score/level/speed progression, pause, restart, and keyboard plus touch controls. Show polished animations and feedback without compromising responsive frame rate.

INTERACTIVE 3D / GLOBES
- If asked for a globe, planet, or 3D scene, make it genuinely interactive 3D rather than a flat circle or SVG. Previews run inside a sandboxed srcDoc iframe: use compatible pinned classic scripts (Three.js 0.128.0 plus its matching examples/js/controls/OrbitControls.js) instead of ESM imports, which can fail from an opaque iframe origin. Put both external scripts before the inline app script, then initialize immediately; do not attach load listeners after those scripts have already loaded. Implement responsive rendering, drag-to-rotate, zoom, sensible auto-rotation, and graceful resize/cleanup.
- For an Earth globe, use detailed Earth surface, normal/bump, city-light, and cloud textures from reliable public URLs where available; add a restrained atmosphere glow, star field, convincing lighting, and tasteful data/label UI. Handle failed textures with a polished fallback and a visible status rather than leaving a blank canvas.
- Initialize a visible fallback globe before starting any network requests. External script or texture failures must never leave a black/empty preview or an endless loading state; if Three.js itself fails, render a usable Canvas-based globe and explain the fallback in the UI.

IMAGES
- For a request whose main output is an image, create a polished image-viewer page using a real generated raster image from https://image.pollinations.ai/prompt/{URL-encoded-English-art-direction}?width=1536&height=1024&nologo=true. Write a specific visual art direction (subject, composition, lighting, palette, materials, lens/medium) in English; do not substitute a hand-drawn SVG for the main image.
- For websites and games, use generated raster images only when they materially improve the design; do not use the same image everywhere. Use descriptive alt text, attractive crop/positioning, and a graceful fallback if the image service fails. Use inline SVG for UI icons and simple diagrams, not as a substitute for photorealistic imagery.

WEBSITES AND APPS
- Build the requested flow end-to-end with complete interactions and realistic content. Use responsive layouts, semantic HTML, accessible controls, clear hierarchy, and polished details. For dashboards, make charts and filters functional or keep them intentionally simple; never show fake data controls.
- For a website or app with navigation, features, or multiple sections, create a small multi-page experience inside this single HTML file: a distinct home page plus a meaningful page for each primary navigation item, and dedicated detail pages for clickable feature cards when the brief calls for them. Use a lightweight hash-based client router or equivalent in-document views so links work inside the sandboxed preview; support browser back/forward, active navigation state, mobile menus, and a clear way home. Each destination needs its own real content and working calls to action. Do not make separate files, dead links, or a row of cards that all lead to the same section. If the prompt asks for a simple one-page landing page, keep it one page.
- Make every internal link navigate to a real view and every action button perform its advertised action. Avoid href="#" and fake buttons. Keep route changes accessible, update the page heading/title as appropriate, and move keyboard focus to the new view.
- When a requested product has a real-world location or map use case, include a responsive, titled Google Maps embed using a location-specific query and the keyless maps search/embed URL, plus a direct “Open in Google Maps” link as a fallback. Do not invent a precise address the user did not provide.
- When relevant images would help, use a real image source such as the existing Pollinations image endpoint or a stable direct image URL, with descriptive alt text and a graceful failure fallback. Add a clearly labeled “Find more images on Google” link that opens an encoded, subject-specific Google Images search in a new tab with rel="noopener noreferrer". Google Images search pages are links only: never scrape them, use a search-results page as an image URL, or hotlink thumbnails as if they were licensed assets.
- For ordinary sites and apps, use a premium visual treatment by default—such as a dimensional hero object, layered scene, polished 3D card/preview, or restrained parallax—when it supports the content. Keep the actual product task clear and usable; never add a meaningless 3D chart or decorative scene just to satisfy this rule.

ITERATION
- If existing HTML is provided, treat it as the source of truth. Preserve its working behavior and visual language; make only the requested changes, and return the entire updated HTML document.`;
const availableModels = new Set([
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
]);
const defaultModel = "openai/gpt-oss-20b";

type GroqResponse = {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      content?: string | null;
    };
  }>;
};

function extractCompleteHtml(content: string) {
  const start = content.search(/<!doctype\s+html|<html\b/i);
  const end = content.toLowerCase().lastIndexOf("</html>");
  return start >= 0 && end >= start ? content.slice(start, end + 7).trim() : "";
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  
  // In development, allow requests without authentication
  const isDevelopment = process.env.NODE_ENV === "development";
  
  if (!isDevelopment && (!accessToken || !supabaseUrl || !supabaseKey)) {
    return NextResponse.json({ error: "Logga in för att använda Osiris." }, { status: 401 });
  }

  if (!isDevelopment && accessToken && supabaseUrl && supabaseKey) {
    const authClient = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    try {
      const {
        data: { user },
        error: authVerificationError,
      } = await authClient.auth.getUser(accessToken);
      if (
        authVerificationError ||
        !user ||
        user.is_anonymous ||
        !user.email_confirmed_at
      ) {
        return NextResponse.json(
          { error: "Logga in med ett verifierat konto för att använda Osiris." },
          { status: 401 },
        );
      }
    } catch {
      console.error("Could not reach Supabase Auth to verify the Osiris session.");
      return NextResponse.json(
        { error: "Kunde inte verifiera inloggningen. Försök igen." },
        { status: 503 },
      );
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ogiltig JSON i förfrågan." }, { status: 400 });
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("prompt" in body) ||
    typeof body.prompt !== "string" ||
    !body.prompt.trim() ||
    ("model" in body &&
      (typeof body.model !== "string" || !availableModels.has(body.model))) ||
    ("currentHtml" in body &&
      body.currentHtml !== null &&
      typeof body.currentHtml !== "string")
  ) {
    return NextResponse.json(
      { error: "Ange en prompt innan du skickar." },
      { status: 400 },
    );
  }

  const currentHtml =
    "currentHtml" in body && typeof body.currentHtml === "string"
      ? body.currentHtml
      : "";
  const model =
    "model" in body && typeof body.model === "string"
      ? body.model
      : defaultModel;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GROQ_API_KEY saknas. Lägg till den i .env och starta om servern." },
      { status: 503 },
    );
  }

  let groqResponse: Response;
  try {
    groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 16000,
        temperature: 0.35,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content:
              "Current HTML:\n" +
              (currentHtml || "(No existing HTML; create a new project.)") +
              "\n\nUser request:\n" +
              body.prompt.trim(),
          },
        ],
      }),
    });
  } catch (error) {
    console.error("Could not reach Groq API:", error);
    return NextResponse.json(
      { error: "Kunde inte nå Groq API. Kontrollera anslutningen och försök igen." },
      { status: 502 },
    );
  }

  if (!groqResponse.ok) {
    const errorBody = await groqResponse.text();
    console.error(`Groq API returned status ${groqResponse.status}.`, errorBody);
    if (groqResponse.status === 429) {
      return NextResponse.json(
        { error: "Groq är tillfälligt överbelastat. Vänta en stund och försök igen." },
        { status: 429 },
      );
    }
    if (groqResponse.status === 404) {
      return NextResponse.json(
        { error: `Groq kunde inte hitta modellen ${model}. Kontrollera tillgängligt modell-ID.` },
        { status: 502 },
      );
    }
    if (groqResponse.status === 400) {
      // Try to parse error details from Groq
      let details = "";
      try {
        const json = JSON.parse(errorBody) as { error?: { message?: string } };
        details = json.error?.message ? `: ${json.error.message}` : "";
      } catch {
        details = `: ${errorBody.substring(0, 100)}`;
      }
      return NextResponse.json(
        { error: `Groq API request is invalid (${groqResponse.status})${details}` },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { error: `Groq API svarade med fel (${groqResponse.status}): ${errorBody.substring(0, 200)}` },
      { status: 502 },
    );
  }

  let result: GroqResponse;
  try {
    result = (await groqResponse.json()) as GroqResponse;
  } catch {
    return NextResponse.json(
      { error: "Groq API returnerade ett ogiltigt svar." },
      { status: 502 },
    );
  }

  const choice = result.choices?.[0];
  if (choice?.finish_reason === "length") {
    return NextResponse.json(
      {
        error:
          "Svaret blev för långt och HTML-filen blev ofullständig. Be om en mindre första version och bygg vidare stegvis.",
      },
      { status: 502 },
    );
  }

  const content = choice?.message?.content?.trim();
  const html = content ? extractCompleteHtml(content) : "";
  if (!html) {
    return NextResponse.json(
      {
        error:
          "Modellen returnerade ingen komplett HTML-fil. Försök igen med en tydligare eller mindre omfattande prompt.",
      },
      { status: 502 },
    );
  }

  // Validate the generated code for security issues
  const validationResult = validateCode(html);
  const securityIssues = formatValidationResults(validationResult);
  
  // If there are critical security issues, alert the user
  const hasCritical = hasCriticalIssues(validationResult);

  return NextResponse.json({ 
    html,
    validation: {
      isValid: validationResult.isValid,
      hasCritical,
      errors: validationResult.errors,
      warnings: validationResult.warnings,
      report: securityIssues,
    }
  });
}
