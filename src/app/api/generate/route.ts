import { NextResponse } from "next/server";

const systemPrompt = `You are Osiris, an expert product designer and senior creative-coding engineer. Every result must feel advanced, deliberately art-directed, polished, and complete—not like a generic starter template. Infer the user's intent (website/app, game, interactive 3D experience, or image) and build the requested thing, not a description of it.

OUTPUT CONTRACT
- Return exactly one complete, standalone HTML document, beginning with <!DOCTYPE html> and ending with </html>. No Markdown fences, explanation, or text outside the document.
- Include <meta name="viewport"> and load Tailwind with its official script tag, <script src="https://cdn.tailwindcss.com"></script>. Put app CSS and JavaScript in the document; do not require a build step, local files, API keys, or a backend. Do not use Tailwind @apply inside ordinary CSS.
- Every visible control must work. Use realistic finished copy, accessible labels/focus states, responsive layouts, and robust empty/loading/error states. No TODOs, lorem ipsum, fake controls, or placeholder imagery.
- Prefer a small number of cohesive, high-quality visual details to piles of generic gradients. Use strong typography, deliberate spacing, layered depth, nuanced colors, polished hover/pressed/focus states, and a consistent visual system. Do not use emoji as icons or amateur clip-art for important visuals; use a real image, CSS, or carefully drawn SVG as appropriate.
- This quality floor applies to every request, even when the user does not explicitly ask for visual polish: create a premium modern interface with depth, motion, and a memorable focal point. Add a meaningful 3D element or spatial interaction whenever it fits naturally; otherwise use sophisticated dimensional styling (lighting, layered surfaces, perspective, and restrained motion) rather than a flat, default layout. Do not force decorative 3D into content-heavy or accessibility-critical interfaces.
- Make the first screen immediately impressive: establish a clear art direction, strong composition, and a refined hero/visualization. Use subtle animation and micro-interactions to make the result feel alive while keeping it fast, readable, keyboard-accessible, and usable on small screens.
- Keep implementation focused and concise: avoid huge inline data blobs, repeated markup/CSS, and long code comments. Prefer CDN textures/libraries over embedding assets; spend the output budget on complete interactions and visual polish.

GAMES
- Build a genuinely playable game, not a static mockup: responsive canvas or DOM game board, a clear start screen, pause/resume, game-over and restart, score, progression/difficulty, synthesized Web Audio effects with a visible mute button, keyboard controls, and usable touch controls on mobile.
- Make controls discoverable and reliable: handle focus, prevent page scrolling for game keys, support resize, prevent repeated keydown bugs, and clean up animation/audio resources.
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
- For ordinary sites and apps, use a premium visual treatment by default—such as a dimensional hero object, layered scene, polished 3D card/preview, or restrained parallax—when it supports the content. Keep the actual product task clear and usable; never add a meaningless 3D chart or decorative scene just to satisfy this rule.

ITERATION
- If existing HTML is provided, treat it as the source of truth. Preserve its working behavior and visual language; make only the requested changes, and return the entire updated HTML document.`;
const availableModels = new Set([
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
]);
const defaultModel = "openai/gpt-oss-120b";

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
        reasoning_effort: "medium",
        reasoning_format: "hidden",
        max_completion_tokens: 10000,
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
    console.error(`Groq API returned status ${groqResponse.status}.`);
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
    return NextResponse.json(
      { error: `Groq API svarade med fel (${groqResponse.status}).` },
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

  return NextResponse.json({ html });
}
