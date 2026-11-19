import { NextResponse } from "next/server";

const systemPrompt = `You are an expert creative developer. First infer whether the user wants a website/app, a game, or an image/illustration, then build it as one complete, standalone HTML document. Always start with <!DOCTYPE html> and end with </html>. Include the Tailwind CSS CDN script (https://cdn.tailwindcss.com) in the head and put any required JavaScript in script tags. For games, create a complete playable HTML5 Canvas game with clear controls, a start screen, score, and restart/game-over flow. For image or illustration requests, create a detailed, self-contained SVG illustration embedded in the HTML and include a button to download the SVG; do not pretend to generate a photographic raster image. For websites and apps, create a polished, responsive experience faithful to the request. If existing HTML is provided, use it as the source of truth and make only the changes requested while returning the entire updated HTML file. Do not use Markdown fences, explanations, or any text before or after the HTML document.`;
const model = "openai/gpt-oss-120b";

type GroqResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
};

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

  const html = result.choices?.[0]?.message?.content?.trim();
  if (!html) {
    return NextResponse.json(
      { error: "Groq API returnerade ingen HTML-kod." },
      { status: 502 },
    );
  }

  return NextResponse.json({ html });
}
