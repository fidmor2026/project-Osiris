"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type GenerateResponse = {
  html?: string;
  error?: string;
};

const starterPrompts = [
  "Bygg ett Snake-spel med poäng och omstart",
  "Skapa en landningssida för ett kafé",
  "Rita en färgstark SVG-illustration av en räv",
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hej! Beskriv vad du vill skapa så bygger jag en webbplats, ett spel eller en illustration som du kan förhandsgranska här.",
    },
  ]);
  const [prompt, setPrompt] = useState("");
  const [html, setHtml] = useState("");
  const [previousVersions, setPreviousVersions] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"preview" | "code">("preview");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  async function sendPrompt(value: string) {
    const trimmedPrompt = value.trim();
    if (!trimmedPrompt || isLoading) return;

    setPrompt("");
    setError("");
    setMessages((current) => [
      ...current,
      { role: "user", content: trimmedPrompt },
    ]);
    setIsLoading(true);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmedPrompt, currentHtml: html }),
      });
      const result = (await response.json()) as GenerateResponse;

      if (!response.ok || !result.html) {
        throw new Error(result.error ?? "Kunde inte skapa HTML.");
      }

      if (html) {
        setPreviousVersions((versions) => [...versions, html]);
      }
      setHtml(result.html);
      setActiveTab("preview");
      setMessages((current) => [
        ...current,
        { role: "assistant", content: "Klart! Din nya skapelse är redo." },
      ]);
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Ett oväntat fel uppstod.";
      setError(message);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: "Det gick inte att skapa sidan." },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendPrompt(prompt);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendPrompt(prompt);
    }
  }

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden bg-[#f7f7f8] text-[#202124]">
      <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-[#e9e9eb] bg-white px-5">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Forma hem">
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-[#191919] text-white">
            <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
              <path d="M5 18.5 18.5 5M8 5h10.5v10.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="text-[16px] font-semibold tracking-[-0.04em]">forma</span>
          <span className="ml-1 rounded-full bg-[#f2f2f3] px-2 py-0.5 text-[10px] font-medium text-[#77777d]">
            AI STUDIO
          </span>
        </Link>
        <div className="flex items-center gap-2 text-[12px] text-[#7b7b82]">
          <span className="size-2 rounded-full bg-[#44b87a]" />
          <span>Arbetsyta</span>
          <span className="mx-1 text-[#d3d3d6]">/</span>
          <span className="text-[#343439]">Nytt projekt</span>
        </div>
        <button
          type="button"
          className="rounded-lg border border-[#e8e8ea] px-3 py-1.5 text-[12px] font-medium text-[#515158] transition hover:bg-[#f7f7f8]"
          onClick={() => {
            setMessages([
              {
                role: "assistant",
                content:
                  "Hej! Beskriv vad du vill skapa så bygger jag en webbplats, ett spel eller en illustration som du kan förhandsgranska här.",
              },
            ]);
            setHtml("");
            setPreviousVersions([]);
            setError("");
          }}
        >
          Nytt projekt
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside className="flex min-h-0 w-full flex-col border-b border-[#e9e9eb] bg-white md:w-[390px] md:shrink-0 md:border-b-0 md:border-r">
          <div className="flex h-[58px] shrink-0 items-center justify-between border-b border-[#f0f0f1] px-5">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <svg viewBox="0 0 20 20" fill="none" className="size-4 text-[#797980]" aria-hidden="true">
                <path d="M3 4.5h14v9H9l-4 3v-3H3v-9Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
              Chatt
            </div>
            <button
              type="button"
              onClick={() => setMessages((current) => current.slice(0, 1))}
              className="rounded-md p-1.5 text-[#898990] transition hover:bg-[#f5f5f6] hover:text-[#45454b]"
              aria-label="Rensa chatthistorik"
              title="Rensa historik"
            >
              <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true">
                <path d="M4 6h12M8 6V4h4v2m2 0-.6 10H6.6L6 6m2.5 3v4m3-4v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex gap-2.5 ${message.role === "user" ? "flex-row-reverse" : ""}`}
              >
                {message.role === "assistant" ? (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#191919] text-white">
                    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
                      <path d="M5 18.5 18.5 5M8 5h10.5v10.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                ) : null}
                <p
                  className={`max-w-[84%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.65] ${
                    message.role === "user"
                      ? "rounded-tr-md bg-[#f2f2f3] text-[#333338]"
                      : "rounded-tl-md bg-[#fafafa] text-[#5e5e65]"
                  }`}
                >
                  {message.content}
                </p>
              </div>
            ))}

            {isLoading ? (
              <div className="flex gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#191919] text-white">
                  <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
                    <path d="M5 18.5 18.5 5M8 5h10.5v10.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-md bg-[#fafafa] px-3.5 py-3 text-[12px] text-[#77777d]">
                  <span className="flex gap-1">
                    <span className="size-1 animate-bounce rounded-full bg-[#929298]" />
                    <span className="size-1 animate-bounce rounded-full bg-[#929298] [animation-delay:120ms]" />
                    <span className="size-1 animate-bounce rounded-full bg-[#929298] [animation-delay:240ms]" />
                  </span>
                  Skapar din sida…
                </div>
              </div>
            ) : null}
            <div ref={messagesEndRef} />
          </div>

          <div className="shrink-0 px-4 pb-4">
            {messages.length === 1 && !html ? (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {starterPrompts.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendPrompt(suggestion)}
                    disabled={isLoading}
                    className="rounded-full border border-[#e9e9eb] bg-white px-2.5 py-1.5 text-left text-[10px] leading-snug text-[#77777d] transition hover:border-[#c9c9ce] hover:text-[#3e3e44] disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="mb-2 rounded-lg bg-[#fff1f0] px-3 py-2 text-[12px] text-[#bd3b32]">
                {error}
              </p>
            ) : null}
            <form onSubmit={handleSubmit} className="rounded-xl border border-[#e5e5e7] bg-white p-2 shadow-[0_2px_8px_rgba(0,0,0,0.04)] focus-within:border-[#c9c9ce]">
              <textarea
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Beskriv vad du vill skapa…"
                rows={3}
                disabled={isLoading}
                className="w-full resize-none bg-transparent px-2 py-1.5 text-[13px] leading-relaxed text-[#303036] outline-none placeholder:text-[#aaaab0] disabled:opacity-60"
                aria-label="Beskriv vad du vill skapa"
              />
              <div className="flex items-center justify-between px-1 pb-0.5">
                <span className="text-[10px] text-[#a0a0a5]">Skift + Enter för ny rad</span>
                <button
                  type="submit"
                  disabled={!prompt.trim() || isLoading}
                  aria-label="Skicka prompt"
                  className="flex size-8 items-center justify-center rounded-lg bg-[#191919] text-white transition hover:bg-[#38383b] disabled:cursor-not-allowed disabled:bg-[#d9d9dc]"
                >
                  <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true">
                    <path d="M10 15V5m0 0L6 9m4-4 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </form>
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#f7f7f8]">
          <div className="flex h-[58px] shrink-0 items-center justify-between border-b border-[#e9e9eb] bg-white px-4 sm:px-6">
            <div className="flex items-center gap-1 rounded-lg bg-[#f5f5f6] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                aria-pressed={activeTab === "preview"}
                className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition ${
                  activeTab === "preview"
                    ? "bg-white text-[#343439] shadow-sm"
                    : "text-[#85858b] hover:text-[#4c4c52]"
                }`}
              >
                Förhandsvisning
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("code")}
                aria-pressed={activeTab === "code"}
                className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition ${
                  activeTab === "code"
                    ? "bg-white text-[#343439] shadow-sm"
                    : "text-[#85858b] hover:text-[#4c4c52]"
                }`}
              >
                Visa kod
              </button>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={previousVersions.length === 0 || isLoading}
                onClick={() => {
                  const previous = previousVersions[previousVersions.length - 1];
                  if (!previous) return;
                  setHtml(previous);
                  setPreviousVersions((versions) => versions.slice(0, -1));
                  setActiveTab("preview");
                  setError("");
                }}
                className="rounded-md border border-[#e8e8ea] px-2.5 py-1.5 text-[11px] font-medium text-[#55555c] transition hover:bg-[#f7f7f8] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Ångra
              </button>
              <div className="flex items-center gap-2 text-[11px] text-[#96969c]">
                <span className="hidden sm:inline">Live-förhandsvisning</span>
                <span className="size-1.5 rounded-full bg-[#44b87a]" />
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 p-3 sm:p-5">
            <div className="relative h-full overflow-hidden rounded-xl border border-[#e5e5e7] bg-white shadow-[0_3px_14px_rgba(0,0,0,0.035)]">
              {html ? (
                activeTab === "preview" ? (
                  <iframe
                    title="Förhandsvisning av genererad webbplats"
                    srcDoc={html}
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    className="size-full border-0 bg-white"
                  />
                ) : (
                  <pre className="size-full overflow-auto bg-[#1d1d20] p-5 text-[12px] leading-relaxed text-[#dedee3] sm:p-7">
                    <code>{html}</code>
                  </pre>
                )
              ) : (
                <div className="flex size-full flex-col items-center justify-center px-6 text-center">
                  <div className="mb-5 flex size-[58px] items-center justify-center rounded-2xl border border-[#ececee] bg-[#fafafa] text-[#65656c] shadow-sm">
                    <svg viewBox="0 0 24 24" fill="none" className="size-7" aria-hidden="true">
                      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M3.5 9h17M7 6.8h.01M9.5 6.8h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </div>
                  <h1 className="text-[15px] font-semibold tracking-[-0.02em] text-[#35353a]">
                    Din idé, på en gång
                  </h1>
                  <p className="mt-2 max-w-[300px] text-[12px] leading-relaxed text-[#898990]">
                    Skapa en webbplats, ett spel eller en SVG-illustration. Din live-förhandsvisning dyker upp här.
                  </p>
                  <div className="mt-6 flex items-center gap-2 rounded-full border border-[#ededee] bg-[#fbfbfb] px-3 py-1.5 text-[10px] text-[#898990]">
                    <span className="size-1.5 rounded-full bg-[#b0b0b5]" />
                    Redo när du är
                  </div>
                </div>
              )}
            </div>
          </div>
          <footer className="flex h-8 shrink-0 items-center justify-between px-5 text-[10px] text-[#a0a0a5] sm:px-7">
            <span>Byggd med Forma</span>
            <span>HTML · Canvas · SVG</span>
          </footer>
        </section>
      </div>
    </main>
  );
}
