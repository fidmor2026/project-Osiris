"use client";

export const dynamic = "force-dynamic";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import {
  createProject,
  deleteProject as deleteProjectFromDatabase,
  updateProject,
  useProjects,
} from "@/lib/projects";
import type { ChatMessage, Project, ProjectType } from "@/lib/projects";
import { isVerifiedSession, useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

type GenerateResponse = {
  html?: string;
  error?: string;
};

const modelOptions = [
  { id: "openai/gpt-oss-20b", label: "Snabb", detail: "GPT-OSS 20B" },
  { id: "openai/gpt-oss-120b", label: "Smart", detail: "GPT-OSS 120B" },
] as const;

const typeOptions: {
  type: ProjectType;
  label: string;
  description: string;
  example: string;
}[] = [
  {
    type: "game",
    label: "Spel",
    description: "Interaktiva världar",
    example:
      "Bygg ett modernt Tetris med ghost piece, håll-funktion och touchkontroller",
  },
  {
    type: "website",
    label: "Webbsida",
    description: "Sidor och appar",
    example:
      "Skapa en interaktiv 3D-jordglob med moln, atmosfär och zoom",
  },
  {
    type: "image",
    label: "Bild",
    description: "AI-genererade bilder",
    example:
      "Skapa en filmisk, fotorealistisk bild av en räv i en glödande rymdskog",
  },
];

const initialMessage: ChatMessage = {
  role: "assistant",
  content: "Beskriv vad du vill ändra, så uppdaterar jag projektet.",
};

function projectTypeForPrompt(
  prompt: string,
  selectedType: ProjectType,
): ProjectType {
  if (
    /\b(spel|game|snake|pong|tetris|tetromino|plattformsspel|platformer|arcade)\b/i.test(
      prompt,
    )
  ) {
    return "game";
  }
  if (
    /\b(bild|image|photo|photograph|illustrat|teckna|rita|svg|draw)\b/i.test(
      prompt,
    )
  ) {
    return "image";
  }
  return selectedType;
}

function titleFromPrompt(prompt: string) {
  const title = prompt.trim().replace(/\s+/g, " ");
  return title.length > 52 ? `${title.slice(0, 49)}…` : title;
}

function slugFromTitle(title: string) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 36);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-white/[0.06] shadow-[0_0_24px_rgba(139,92,246,0.18)] ${
        small ? "size-8" : "size-10"
      }`}
      aria-hidden="true"
    >
      <span className="absolute inset-0 bg-gradient-to-br from-violet-500/35 via-indigo-500/10 to-cyan-400/25" />
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={`relative ${small ? "size-5" : "size-6"}`}
      >
        <path
          d="M7 23 23 7M10 7h13v13"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="23" r="2" fill="#67e8f9" />
      </svg>
    </span>
  );
}

function OmarketMark({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-800 shadow-sm ${
        small ? "size-8" : "size-9"
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className={small ? "size-4" : "size-[18px]"}>
        <path
          d="m12 3 8 9-8 9-8-9 8-9Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="2.1" fill="currentColor" />
      </svg>
    </span>
  );
}

function TypeBadge({ type }: { type: ProjectType }) {
  const typeLabel =
    type === "game" ? "Spel" : type === "image" ? "Bild" : "Webbsida";
  const color =
    type === "game"
      ? "border-violet-300/20 bg-violet-400/10 text-violet-200"
      : type === "image"
        ? "border-cyan-300/20 bg-cyan-400/10 text-cyan-200"
        : "border-indigo-300/20 bg-indigo-400/10 text-indigo-200";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${color}`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {typeLabel}
    </span>
  );
}

export default function Home() {
  const { session, loading: authLoading, error: authError } = useAuth();
  const signedIn = isVerifiedSession(session);
  const userId = signedIn ? session.user.id : null;
  const {
    projects,
    loading: projectsLoading,
    error: projectStoreError,
  } = useProjects(userId);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<ProjectType>("website");
  const [selectedModel, setSelectedModel] = useState<string>(
    modelOptions[1].id,
  );
  const [homePrompt, setHomePrompt] = useState("");
  const [workspacePrompt, setWorkspacePrompt] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [listPrice, setListPrice] = useState("");
  const [marketNotice, setMarketNotice] = useState("");
  const [projectSlug, setProjectSlug] = useState("");
  const [activeTab, setActiveTab] = useState<"preview" | "code">("preview");
  const [mobilePane, setMobilePane] = useState<"chat" | "preview">("chat");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [authFormError, setAuthFormError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeProject =
    projects.find((project) => project.id === activeProjectId) ?? null;
  const sortedProjects = [...projects].sort(
    (first, second) =>
      new Date(second.updatedAt).getTime() -
      new Date(first.updatedAt).getTime(),
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeProject?.messages, isGenerating]);

  async function generateForProject(
    projectId: string,
    prompt: string,
    currentHtml: string,
    currentMessages: ChatMessage[],
  ) {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt || isGenerating || !userId) return;

    setIsGenerating(true);
    setError("");
    const messages = [
      ...currentMessages,
      { role: "user" as const, content: trimmedPrompt },
    ];

    try {
      await updateProject(userId, projectId, { messages });
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token ?? ""}`,
        },
        body: JSON.stringify({
          prompt: trimmedPrompt,
          currentHtml,
          model: selectedModel,
        }),
      });
      let result: GenerateResponse;
      try {
        result = (await response.json()) as GenerateResponse;
      } catch {
        throw new Error(
          `Osiris-servern returnerade ett ogiltigt svar (${response.status}). Försök igen.`,
        );
      }

      const generatedHtml = result.html;
      if (response.status === 429) {
        throw new Error(
          result.error ?? "Groq-gränsen är nådd. Vänta en stund och försök igen.",
        );
      }
      if (!response.ok || !generatedHtml) {
        throw new Error(result.error ?? "Kunde inte skapa HTML.");
      }

      await updateProject(userId, projectId, {
        html: generatedHtml,
        versions: currentHtml
          ? [...(projects.find((project) => project.id === projectId)?.versions ?? []), currentHtml]
          : projects.find((project) => project.id === projectId)?.versions ?? [],
        messages: [...messages, { role: "assistant", content: "Ändringen är klar." }],
      });
      setActiveTab("preview");
      setMobilePane("preview");
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Ett oväntat fel uppstod.";
      setError(message);
      try {
        await updateProject(userId, projectId, {
          messages: [...messages, { role: "assistant", content: message }],
        });
      } catch (saveError) {
        console.error("Could not save the project error message:", saveError);
      }
    } finally {
      setIsGenerating(false);
    }
  }

  async function startProjectFromPrompt() {
    const prompt = homePrompt.trim();
    if (!prompt || isGenerating || !userId) return;

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const name = titleFromPrompt(prompt) || "Nytt projekt";
    const slug = `${slugFromTitle(name) || "projekt"}-${id.slice(0, 6)}`;
    const project: Project = {
      id,
      slug,
      name,
      type: projectTypeForPrompt(prompt, selectedType),
      createdAt: now,
      updatedAt: now,
      html: "",
      versions: [],
      messages: [initialMessage],
      published: false,
      isForSale: false,
      price: null,
    };

    setIsGenerating(true);
    try {
      await createProject(userId, project);
      setActiveProjectId(project.id);
      setHomePrompt("");
      setWorkspacePrompt("");
      setActiveTab("preview");
      setMobilePane("chat");
      setError("");
      await generateForProject(project.id, prompt, "", project.messages);
    } catch (createError) {
      console.error("Could not create an Osiris project:", createError);
      setError(
        createError instanceof Error
          ? `Projektet kunde inte sparas: ${createError.message}`
          : "Projektet kunde inte sparas i Supabase.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  function startProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startProjectFromPrompt();
  }

  function submitWorkspacePrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeProject) return;
    const prompt = workspacePrompt.trim();
    if (!prompt) return;
    setWorkspacePrompt("");
    void generateForProject(
      activeProject.id,
      prompt,
      activeProject.html,
      activeProject.messages,
    );
  }

  function handlePromptKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>,
    submit: () => void,
  ) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  function openProject(project: Project) {
    setActiveProjectId(project.id);
    setActiveTab("preview");
    setMobilePane("chat");
    setError("");
  }

  async function deleteProject(projectId: string) {
    if (!window.confirm("Vill du radera projektet permanent från den här enheten?")) {
      return;
    }
    if (!userId) return;
    try {
      await deleteProjectFromDatabase(userId, projectId);
    } catch (deleteError) {
      console.error("Could not delete the Osiris project:", deleteError);
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Projektet kunde inte raderas.",
      );
    }
  }

  async function undoProjectChange() {
    if (!activeProject || activeProject.versions.length === 0 || !userId) return;
    const previousHtml =
      activeProject.versions[activeProject.versions.length - 1];
    try {
      await updateProject(userId, activeProject.id, {
        html: previousHtml,
        versions: activeProject.versions.slice(0, -1),
      });
      setActiveTab("preview");
      setError("");
    } catch (undoError) {
      console.error("Could not undo the project change:", undoError);
      setError("Ändringen kunde inte ångras i Supabase.");
    }
  }

  async function publishProject() {
    if (!activeProject?.html || !userId) return;
    setProjectSlug(activeProject.slug);
    setListPrice(activeProject.price?.toString() ?? "");
    setCopied(false);
    setMarketNotice("");
    setIsPublishOpen(true);
  }

  async function savePublishingSettings() {
    if (!activeProject || !userId) return;
    const slug = slugFromTitle(projectSlug);
    if (!slug || slug.length > 36) {
      setMarketNotice("Ange ett giltigt domännamn med bokstäver, siffror och bindestreck.");
      return;
    }

    try {
      await updateProject(userId, activeProject.id, {
        slug,
        published: true,
      });
      setProjectSlug(slug);
      setMarketNotice(
        "Länken har skapats. Den kan endast öppnas av ditt verifierade Osiris-konto.",
      );
    } catch (publishError) {
      console.error("Could not publish the Osiris project:", publishError);
      setMarketNotice(
        publishError instanceof Error && publishError.message.includes("duplicate")
          ? "Det domännamnet används redan. Välj ett annat."
          : "Projektet kunde inte publiceras. Kontrollera Supabase RLS och migreringen.",
      );
    }
  }

  async function toggleMarketListing() {
    if (!activeProject || !userId) return;
    const price = Number.parseFloat(listPrice);
    if (!activeProject.isForSale && (!Number.isFinite(price) || price <= 0)) {
      setMarketNotice("Ange ett pris som är högre än 0.");
      return;
    }
    try {
      await updateProject(userId, activeProject.id, {
        isForSale: !activeProject.isForSale,
        price: activeProject.isForSale ? null : price,
        published: true,
      });
      setMarketNotice(
        activeProject.isForSale
          ? "Projektet har tagits bort från Omarket."
          : "Projektet är nu listat på Omarket.",
      );
    } catch (listingError) {
      console.error("Could not update Omarket listing:", listingError);
      setMarketNotice("Omarket-listningen kunde inte sparas.");
    }
  }

  function startVoiceInput(
    target: "home" | "workspace",
  ) {
    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError("Röstinmatning stöds inte i den här webbläsaren.");
      return;
    }

    setVoiceError("");
    const recognition = new Recognition();
    recognition.lang = "sv-SE";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (!transcript) return;
      if (target === "home") {
        setHomePrompt((current) =>
          current ? `${current} ${transcript}` : transcript,
        );
      } else {
        setWorkspacePrompt((current) =>
          current ? `${current} ${transcript}` : transcript,
        );
      }
    };
    recognition.onerror = (event) => {
      setVoiceError(
        event.error === "not-allowed"
          ? "Tillåt mikrofonåtkomst i webbläsaren."
          : "Röstinmatningen misslyckades. Försök igen.",
      );
    };
    recognition.start();
  }

  async function copyPreviewLink() {
    if (!activeProject) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/p/${encodeURIComponent(projectSlug || activeProject.slug)}`,
      );
      setCopied(true);
    } catch (copyError) {
      console.error("Could not copy Osiris preview link:", copyError);
      setError("Kunde inte kopiera länken. Markera och kopiera den manuellt.");
    }
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthNotice("");
    setAuthFormError("");

    try {
      if (authMode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: { emailRedirectTo: window.location.origin },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          const { error: signOutError } = await supabase.auth.signOut();
          if (signOutError) throw signOutError;
          throw new Error(
            "Supabase tillåter inloggning utan e-postverifiering. Aktivera e-postbekräftelse i Authentication → Sign In / Providers → Email och försök igen.",
          );
        }

        setAuthNotice(
          "Kontot är skapat. Öppna verifieringslänken som skickats till din e-post innan du loggar in.",
        );
        setAuthMode("sign-in");
        setAuthPassword("");
      } else {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: authEmail.trim(),
            password: authPassword,
          });
        if (signInError) {
          // Handle specific errors for test emails
          if (signInError.message === "Email not confirmed" && authEmail.trim().endsWith('@osiris.ai')) {
            throw new Error(
              "🔧 Development Mode: E-postadressen behöver verifieras i Supabase. " +
              "Öppna verifieringslänken i din e-post eller kontakta administratören."
            );
          }
          throw signInError;
        }
        
        // Allow test emails (@osiris.ai) without verification after successful login
        const isTestEmail = data?.user?.email?.endsWith('@osiris.ai');
        if (!isTestEmail && (!data?.user?.email_confirmed_at || data?.user?.is_anonymous)) {
          await supabase.auth.signOut();
          throw new Error("Verifiera din e-postadress innan du loggar in.");
        }
      }
    } catch (submitError) {
      console.error("Could not complete Osiris authentication:", submitError);
      setAuthFormError(
        submitError instanceof Error
          ? submitError.message
          : "Inloggningen misslyckades. Kontrollera uppgifterna och försök igen.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Could not sign out of Osiris:", signOutError);
      setError("Det gick inte att logga ut. Försök igen.");
    }
  }

  function openHome() {
    if (isGenerating) return;
    setActiveProjectId(null);
    setWorkspacePrompt("");
    setError("");
  }

  if (authLoading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#f7f8fc] text-sm text-slate-500">
        Ansluter till Osiris…
      </main>
    );
  }

  if (!signedIn) {
    return (
      <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#f7f8fc] px-4 py-12 text-slate-900">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[520px] rounded-full bg-violet-300/30 blur-[130px]" />
        <div className="pointer-events-none absolute -bottom-48 -right-36 size-[500px] rounded-full bg-cyan-200/35 blur-[140px]" />
        <section className="relative w-full max-w-md rounded-3xl border border-white/80 bg-white/85 p-6 shadow-[0_30px_90px_rgba(46,45,91,0.12)] backdrop-blur-2xl sm:p-8">
          <div className="flex items-center gap-3">
            <BrandMark />
          </div>
          <h1 className="mt-8 text-2xl font-semibold tracking-tight">
            {authMode === "sign-in" ? "Logga in på Osiris" : "Skapa ditt konto"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Logga in med ett verifierat konto för att komma åt dina projekt.
          </p>
          {authError && (
            <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
              {authError}
            </p>
          )}
          {authNotice && (
            <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">
              {authNotice}
            </p>
          )}
          {authFormError && (
            <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-xs leading-5 text-rose-700">
              {authFormError}
            </p>
          )}
          <form onSubmit={submitAuth} className="mt-6 space-y-4">
            <label className="block text-xs font-medium text-slate-600">
              E-post
              <input
                type="email"
                autoComplete="email"
                required
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                placeholder="du@exempel.se"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Lösenord
              <input
                type="password"
                autoComplete={authMode === "sign-in" ? "current-password" : "new-password"}
                minLength={8}
                required
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                placeholder="Minst 8 tecken"
              />
            </label>
            <button
              type="submit"
              disabled={authBusy}
              className="h-11 w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-violet-200 transition hover:brightness-105 disabled:cursor-wait disabled:opacity-60"
            >
              {authBusy
                ? "Vänta…"
                : authMode === "sign-in"
                  ? "Logga in"
                  : "Skapa konto"}
            </button>
          </form>
          <p className="mt-5 text-center text-xs text-slate-500">
            {authMode === "sign-in" ? "Har du inget konto?" : "Har du redan ett konto?"}{" "}
            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === "sign-in" ? "sign-up" : "sign-in");
                setAuthFormError("");
                setAuthNotice("");
              }}
              className="font-semibold text-violet-700 hover:text-violet-900"
            >
              {authMode === "sign-in" ? "Skapa konto" : "Logga in"}
            </button>
          </p>
        </section>
      </main>
    );
  }

  if (!activeProject) {
    return (
      <main className="osiris-theme relative min-h-dvh overflow-hidden bg-[#f7f8fc] text-slate-900">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-40 -top-56 size-[520px] rounded-full bg-violet-600/20 blur-[130px]" />
          <div className="absolute -right-36 top-20 size-[440px] rounded-full bg-cyan-500/10 blur-[130px]" />
          <div className="absolute left-1/2 top-[520px] size-[500px] -translate-x-1/2 rounded-full bg-indigo-600/10 blur-[150px]" />
        </div>

        <header className="relative z-10 flex h-[72px] items-center justify-between border-b border-white/[0.07] px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="Osiris">
            <BrandMark />
            <span className="text-lg font-semibold tracking-[-0.04em]">
              OSIRIS
            </span>
            <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[9px] font-medium tracking-[0.16em] text-white/45 sm:inline-flex">
              AI STUDIO
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/omarket"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white/70 px-3 py-2 text-xs font-medium text-emerald-800 shadow-sm transition hover:bg-emerald-50"
            >
              <OmarketMark small />
              Omarket
            </Link>
            <span className="hidden max-w-36 truncate text-[11px] text-slate-500 sm:inline">
              Sparas säkert
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white/65 transition hover:bg-white/[0.08] hover:text-white"
            >
              Logga ut
            </button>
          </div>
        </header>

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 pt-16 sm:px-8 sm:pt-24">
          <section className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-300/15 bg-violet-400/[0.07] px-3 py-1.5 text-[11px] text-violet-100/75">
              <span className="size-1.5 rounded-full bg-violet-300" />
              Din idé tar form här
            </div>
            <h1 className="text-balance text-4xl font-semibold tracking-[-0.055em] text-white sm:text-6xl">
              Vad vill du bygga{" "}
              <span className="bg-gradient-to-r from-violet-300 via-indigo-200 to-cyan-200 bg-clip-text text-transparent">
                idag?
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-white/45 sm:text-base">
              Skapa spel, 3D-världar, webbappar och AI-bilder med en
              genomarbetad, modern visuell stil.
            </p>

            <form
              onSubmit={startProject}
              className="mx-auto mt-10 rounded-2xl border border-white/80 bg-white/85 p-3 text-left shadow-[0_24px_100px_rgba(55,48,100,0.12)] backdrop-blur-2xl transition focus-within:border-violet-300 sm:p-4"
            >
              <textarea
                value={homePrompt}
                onChange={(event) => setHomePrompt(event.target.value)}
                onKeyDown={(event) =>
                  handlePromptKeyDown(event, startProjectFromPrompt)
                }
                placeholder={typeOptions.find((option) => option.type === selectedType)?.example}
                rows={3}
                className="min-h-[90px] w-full resize-y bg-transparent px-3 py-3 text-sm leading-6 text-slate-800 outline-none placeholder:text-slate-400 sm:min-h-[110px] sm:px-4 sm:text-base"
                aria-label="Beskriv vad du vill bygga"
              />
              <div className="flex flex-col gap-3 border-t border-slate-100 px-2 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {typeOptions.map((option) => {
                    const selected = selectedType === option.type;
                    return (
                      <button
                        key={option.type}
                        type="button"
                        onClick={() => setSelectedType(option.type)}
                        aria-pressed={selected}
                        title={option.description}
                        className={`rounded-lg border px-3 py-2 text-xs transition ${
                          selected
                            ? "border-violet-200 bg-violet-50 text-violet-800"
                            : "border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-800"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  <select
                    value={selectedModel}
                    onChange={(event) => setSelectedModel(event.target.value)}
                    aria-label="Välj AI-modell"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-slate-600 outline-none focus:border-violet-400"
                  >
                    {modelOptions.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.label} · {model.detail}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => startVoiceInput("home")}
                    aria-label="Använd röstinmatning"
                    title="Prata in din idé"
                    className="flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-violet-50 hover:text-violet-700"
                  >
                    <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true">
                      <rect x="7" y="2.5" width="6" height="10" rx="3" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5m-3 0h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </button>
                  <span className="hidden text-[10px] text-slate-400 sm:inline">
                    Skift + Enter för ny rad
                  </span>
                  <button
                    type="submit"
                    disabled={!homePrompt.trim() || isGenerating}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 px-4 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(99,64,210,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isGenerating ? "Skapar…" : "Skapa projekt"}
                    <span aria-hidden="true">↗</span>
                  </button>
                </div>
              </div>
            </form>

            {projectStoreError ? (
              <p role="alert" className="mt-4 text-left text-xs text-rose-700">
                {projectStoreError}
              </p>
            ) : null}
            {error ? (
              <p role="alert" className="mt-2 text-left text-xs text-rose-700">
                {error}
              </p>
            ) : null}
            {voiceError ? (
              <p role="alert" className="mt-2 text-left text-xs text-amber-700">
                {voiceError}
              </p>
            ) : null}
          </section>

          <section className="mx-auto mt-20 max-w-5xl">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.03em] text-white">
                  Mina projekt
                </h2>
                <p className="mt-1 text-xs text-white/35">
                  Dina senaste idéer, sparade automatiskt.
                </p>
              </div>
              {projectsLoading && sortedProjects.length === 0 ? (
                <div role="status" className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
                  Hämtar dina projekt från Supabase…
                </div>
              ) : sortedProjects.length > 0 ? (
                <span className="text-[11px] text-white/30">
                  {sortedProjects.length}{" "}
                  {sortedProjects.length === 1 ? "projekt" : "projekt"}
                </span>
              ) : null}
            </div>

            {sortedProjects.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sortedProjects.map((project) => (
                  <article
                    key={project.id}
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.035] p-4 text-left backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.055]"
                  >
                    <button
                      type="button"
                      onClick={() => openProject(project)}
                      className="absolute inset-0 z-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                      aria-label={`Öppna projektet ${project.name}`}
                    />
                    <div className="pointer-events-none relative z-10">
                      <div className="mb-5 flex items-start justify-between">
                        <div className="flex size-11 items-center justify-center rounded-xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 text-lg text-slate-500">
                          {project.type === "game"
                            ? "✳"
                            : project.type === "image"
                              ? "◉"
                              : "⌘"}
                        </div>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            deleteProject(project.id);
                          }}
                          className="pointer-events-auto relative z-20 flex size-8 items-center justify-center rounded-lg border border-transparent text-white/35 transition hover:border-red-300/15 hover:bg-red-400/10 hover:text-red-200"
                          aria-label={`Radera ${project.name}`}
                          title="Radera projekt"
                        >
                          <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true">
                            <path d="M4 6h12M8 6V4h4v2m2 0-.6 10H6.6L6 6m2.5 3v4m3-4v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>
                      <h3 className="line-clamp-2 min-h-10 text-sm font-medium leading-5 text-white/90">
                        {project.name}
                      </h3>
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <TypeBadge type={project.type} />
                        <time
                          dateTime={project.updatedAt}
                          className="truncate text-[10px] text-white/35"
                        >
                          {formatDate(project.updatedAt)}
                        </time>
                      </div>
                      {project.published ? (
                        <span className="mt-3 inline-flex items-center gap-1.5 text-[10px] text-emerald-200/70">
                          <span className="size-1.5 rounded-full bg-emerald-300" />
                          Publicerad
                        </span>
                      ) : null}
                      {project.isForSale && project.price !== null ? (
                        <span className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-700">
                          <OmarketMark small />
                          Omarket · {project.price} kr
                        </span>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-5 py-12 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.035] text-white/55">
                  <svg viewBox="0 0 24 24" fill="none" className="size-6" aria-hidden="true">
                    <path d="M5 5.5h14v13H5zM8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="mt-4 text-sm font-medium text-white/70">
                  Dina projekt samlas här
                </p>
                <p className="mt-1 text-xs text-white/35">
                  Skriv en idé ovan för att skapa ditt första projekt.
                </p>
              </div>
            )}
          </section>
          <footer className="mt-14 text-center text-[10px] text-white/25">
            OSIRIS · Forma idéer till upplevelser
          </footer>
        </div>
      </main>
    );
  }

  const projectTypeLabel =
    activeProject.type === "game"
      ? "Spel"
      : activeProject.type === "image"
        ? "Bild"
        : "Webbsida";
  const localPreviewPath = `/p/${encodeURIComponent(projectSlug || activeProject.slug)}`;

  return (
    <main className="osiris-theme flex h-dvh min-h-[580px] flex-col overflow-hidden bg-[#f7f8fc] text-slate-900">
      <header className="z-20 shrink-0 border-b border-white/[0.08] bg-[#0c0c10]/90 backdrop-blur-xl">
        <div className="flex h-[60px] items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={openHome}
              disabled={isGenerating}
              className="flex shrink-0 items-center gap-2.5 rounded-lg pr-2 text-white/80 transition hover:text-white disabled:opacity-40"
              aria-label="Tillbaka till Osiris startsida"
            >
              <BrandMark small />
              <span className="hidden text-sm font-semibold tracking-[-0.04em] sm:inline">
                OSIRIS
              </span>
            </button>
            <span className="hidden text-white/20 sm:inline">/</span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-white/85">
                {activeProject.name}
              </p>
              <p className="mt-0.5 text-[9px] text-white/35">
                {projectTypeLabel} · Sparat i Supabase
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openHome}
              disabled={isGenerating}
              className="hidden rounded-lg border border-white/10 bg-white/[0.035] px-3 py-2 text-[11px] text-white/60 transition hover:bg-white/[0.07] hover:text-white sm:inline-flex"
            >
              Alla projekt
            </button>
            <button
              type="button"
              onClick={publishProject}
              disabled={!activeProject.html || isGenerating}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-500 to-indigo-500 px-3.5 py-2 text-[11px] font-semibold text-white shadow-[0_4px_20px_rgba(99,64,210,0.22)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg viewBox="0 0 20 20" fill="none" className="size-3.5" aria-hidden="true">
                <path d="M10 13V4m0 0L6.5 7.5M10 4l3.5 3.5M4.5 11.5v3A1.5 1.5 0 0 0 6 16h8a1.5 1.5 0 0 0 1.5-1.5v-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Publicera
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="hidden rounded-lg border border-white/10 bg-white/[0.035] px-3 py-2 text-[10px] text-white/55 transition hover:bg-white/[0.07] hover:text-white sm:inline-flex"
            >
              Logga ut
            </button>
          </div>
        </div>
        <nav className="grid grid-cols-2 gap-1 border-t border-white/[0.06] p-1.5 md:hidden" aria-label="Växla panel">
          <button
            type="button"
            onClick={() => setMobilePane("chat")}
            aria-pressed={mobilePane === "chat"}
            className={`rounded-lg py-2 text-xs ${mobilePane === "chat" ? "bg-white/[0.09] text-white" : "text-white/45"}`}
          >
            Chatt
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("preview")}
            aria-pressed={mobilePane === "preview"}
            className={`rounded-lg py-2 text-xs ${mobilePane === "preview" ? "bg-white/[0.09] text-white" : "text-white/45"}`}
          >
            Förhandsvisning
          </button>
        </nav>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside
          className={`${
            mobilePane === "chat" ? "flex" : "hidden"
          } min-h-0 w-full flex-col border-r border-white/[0.08] bg-[#0d0d11] md:flex md:w-[360px] md:shrink-0 lg:w-[400px]`}
        >
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/[0.06] px-4">
            <div className="flex items-center gap-2 text-xs font-medium text-white/75">
              <svg viewBox="0 0 20 20" fill="none" className="size-4 text-violet-200/75" aria-hidden="true">
                <path d="M3 4.5h14v9H9l-4 3v-3H3v-9Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              </svg>
              Bygg med Osiris
            </div>
            <span className="text-[9px] text-white/30">
              {activeProject.messages.length} meddelanden
            </span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-4">
            {activeProject.messages.map((message, index) => (
              <div
                key={`${activeProject.id}-${index}`}
                className={`flex gap-2.5 ${
                  message.role === "user" ? "flex-row-reverse" : ""
                }`}
              >
                {message.role === "assistant" ? (
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-violet-300/15 bg-violet-400/[0.08]">
                    <BrandMark small />
                  </div>
                ) : null}
                <p
                  className={`max-w-[86%] whitespace-pre-wrap rounded-2xl px-3 py-2.5 text-xs leading-6 ${
                    message.role === "user"
                      ? "rounded-tr-md border border-violet-300/15 bg-violet-500/[0.14] text-white/85"
                      : "rounded-tl-md border border-white/[0.06] bg-white/[0.035] text-white/65"
                  }`}
                >
                  {message.content}
                </p>
              </div>
            ))}
            {isGenerating ? (
              <div className="flex items-center gap-2.5 text-xs text-white/45">
                <span className="flex size-7 items-center justify-center rounded-lg border border-violet-300/15 bg-violet-400/[0.08]">
                  <span className="size-2 animate-pulse rounded-full bg-violet-300" />
                </span>
                Osiris arbetar med projektet…
              </div>
            ) : null}
            <div ref={messagesEndRef} />
          </div>

          <div className="shrink-0 border-t border-white/[0.07] p-3 sm:p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="sr-only" htmlFor="workspace-model">
                Välj AI-modell
              </label>
              <select
                id="workspace-model"
                value={selectedModel}
                onChange={(event) => setSelectedModel(event.target.value)}
                className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-slate-600 outline-none focus:border-violet-400"
              >
                {modelOptions.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.label} · {model.detail}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => startVoiceInput("workspace")}
                aria-label="Använd röstinmatning"
                title="Prata in en ändring"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-violet-50 hover:text-violet-700"
              >
                <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true">
                  <rect x="7" y="2.5" width="6" height="10" rx="3" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5m-3 0h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            {error ? (
              <p
                role="alert"
                className="mb-2 rounded-lg border border-red-300/15 bg-red-400/[0.07] px-3 py-2 text-[11px] leading-5 text-red-200/85"
              >
                {error}
              </p>
            ) : null}
            <form
              onSubmit={submitWorkspacePrompt}
              className="rounded-xl border border-white/[0.11] bg-white/[0.035] p-2 transition focus-within:border-violet-300/30"
            >
              <textarea
                value={workspacePrompt}
                onChange={(event) => setWorkspacePrompt(event.target.value)}
                onKeyDown={(event) =>
                  handlePromptKeyDown(event, () => {
                    if (activeProject && workspacePrompt.trim()) {
                      void generateForProject(
                        activeProject.id,
                        workspacePrompt,
                        activeProject.html,
                        activeProject.messages,
                      );
                      setWorkspacePrompt("");
                    }
                  })
                }
                placeholder="Beskriv nästa ändring…"
                rows={3}
                disabled={isGenerating}
                aria-label="Beskriv en ändring"
                className="w-full resize-none bg-transparent px-2 py-1.5 text-xs leading-5 text-white outline-none placeholder:text-white/25 disabled:opacity-50"
              />
              <div className="flex items-center justify-between px-1 pb-0.5">
                <span className="text-[9px] text-white/25">
                  Skift + Enter för ny rad
                </span>
                <button
                  type="submit"
                  disabled={!workspacePrompt.trim() || isGenerating}
                  aria-label="Skicka ändring"
                  className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true">
                    <path d="M10 15V5m0 0L6 9m4-4 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </form>
          </div>
        </aside>

        <section
          className={`${
            mobilePane === "preview" ? "flex" : "hidden"
          } min-h-0 min-w-0 flex-1 flex-col bg-[#09090b] md:flex`}
        >
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#0c0c10] px-3 sm:px-5">
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.025] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                aria-pressed={activeTab === "preview"}
                className={`rounded-md px-2.5 py-1.5 text-[10px] transition sm:px-3 ${
                  activeTab === "preview"
                    ? "bg-white/[0.1] text-white"
                    : "text-white/40 hover:text-white/75"
                }`}
              >
                Förhandsvisning
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("code")}
                aria-pressed={activeTab === "code"}
                className={`rounded-md px-2.5 py-1.5 text-[10px] transition sm:px-3 ${
                  activeTab === "code"
                    ? "bg-white/[0.1] text-white"
                    : "text-white/40 hover:text-white/75"
                }`}
              >
                Visa kod
              </button>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/omarket"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white/70 px-3 py-2 text-[10px] font-medium text-emerald-800 shadow-sm transition hover:bg-emerald-50 sm:text-xs"
              >
                <OmarketMark small />
                <span className="hidden sm:inline">Omarket</span>
              </Link>
              <button
                type="button"
                onClick={undoProjectChange}
                disabled={activeProject.versions.length === 0 || isGenerating}
                className="rounded-md border border-white/[0.08] px-2.5 py-1.5 text-[10px] text-white/55 transition hover:bg-white/[0.05] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              >
                Ångra
              </button>
              <span className="hidden items-center gap-1.5 text-[9px] text-white/30 sm:inline-flex">
                <span className="size-1.5 rounded-full bg-emerald-300" />
                Live
              </span>
            </div>
          </div>
          <div className="min-h-0 flex-1 p-2.5 sm:p-4">
            <div className="h-full overflow-hidden rounded-xl border border-white/[0.09] bg-white shadow-[0_20px_70px_rgba(0,0,0,0.28)]">
              {activeProject.html ? (
                activeTab === "preview" ? (
                  <iframe
                    title={`Förhandsvisning: ${activeProject.name}`}
                    srcDoc={activeProject.html}
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    className="size-full border-0 bg-white"
                  />
                ) : (
                  <pre className="size-full overflow-auto bg-[#111114] p-4 text-[11px] leading-6 text-white/75 sm:p-6">
                    <code>{activeProject.html}</code>
                  </pre>
                )
              ) : (
                <div className="flex size-full flex-col items-center justify-center bg-[#101014] px-6 text-center">
                  <div className="flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.035]">
                    <span className="size-2 animate-pulse rounded-full bg-violet-300 shadow-[0_0_18px_rgba(167,139,250,0.85)]" />
                  </div>
                  <p className="mt-4 text-sm font-medium text-white/75">
                    Förhandsvisningen byggs
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-5 text-white/35">
                    När Osiris är klar visas din idé här.
                  </p>
                </div>
              )}
            </div>
          </div>
          <footer className="flex h-7 shrink-0 items-center justify-between px-4 text-[9px] text-white/25 sm:px-6">
            <span>OSIRIS · {activeProject.name}</span>
            <span>HTML · Canvas · SVG</span>
          </footer>
        </section>
      </div>

      {isPublishOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsPublishOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="publish-title"
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111115] p-5 shadow-[0_24px_100px_rgba(0,0,0,0.65)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <BrandMark small />
                <div>
                  <h2 id="publish-title" className="text-base font-semibold">
                    Publicera projekt
                  </h2>
                  <p className="mt-1 text-[11px] text-white/40">
                    Dela din Osiris-förhandsvisning
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPublishOpen(false)}
                className="flex size-8 items-center justify-center rounded-lg text-white/40 hover:bg-white/[0.06] hover:text-white"
                aria-label="Stäng"
              >
                ×
              </button>
            </div>

            <label
              htmlFor="project-domain"
              className="mb-2 mt-6 block text-[10px] font-medium uppercase tracking-[0.12em] text-white/40"
            >
              Önskat domännamn
            </label>
            <div className="flex items-center rounded-xl border border-white/10 bg-black/20 px-3.5 py-3 text-sm">
              <span className="min-w-0 truncate text-white/80">
                <input
                  id="project-domain"
                  value={projectSlug}
                  onChange={(event) =>
                    setProjectSlug(slugFromTitle(event.target.value))
                  }
                  className="min-w-0 flex-1 bg-transparent text-slate-800 outline-none"
                  aria-label="Slug för offentlig projektlänk"
                  maxLength={36}
                />
                <span className="shrink-0 text-slate-500">.osiris</span>
              </span>
            </div>
            <p className="mt-2 text-[10px] leading-5 text-white/35">
              Projektet sparas i Supabase. Endast ägarens verifierade konto kan
              öppna förhandsvisningen.
            </p>

            {activeProject.published ? (
              <div className="mt-5 rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5">
                <p className="text-[9px] font-medium uppercase tracking-[0.12em] text-white/35">
                  Privat förhandsvisningslänk
                </p>
                <a
                  href={localPreviewPath}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 block break-all text-xs text-cyan-200/90 underline decoration-cyan-200/25 underline-offset-4 hover:text-cyan-100"
                >
                  {typeof window === "undefined"
                    ? localPreviewPath
                    : `${window.location.origin}${localPreviewPath}`}
                </a>
              </div>
            ) : null}

            <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
              <div className="flex items-start gap-3">
                <OmarketMark />
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-semibold text-emerald-950">
                    Lista projektet på Omarket
                  </h3>
                  <p className="mt-1 text-[10px] leading-5 text-emerald-800/75">
                    Visa projektet för köpare. Betalning sker direkt mellan er.
                  </p>
                  {!activeProject.isForSale ? (
                    <label className="mt-3 block text-[10px] font-medium text-emerald-900">
                      Pris (SEK)
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={listPrice}
                        onChange={(event) => setListPrice(event.target.value)}
                        className="mt-1.5 h-10 w-full rounded-lg border border-emerald-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-emerald-500"
                        placeholder="t.ex. 299"
                      />
                    </label>
                  ) : (
                    <p className="mt-2 text-xs font-semibold text-emerald-800">
                      Listat för {activeProject.price} kr
                    </p>
                  )}
                  {marketNotice ? (
                    <p role="status" className="mt-2 text-[10px] text-emerald-900">
                      {marketNotice}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void toggleMarketListing()}
                    className="mt-3 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-[10px] font-semibold text-emerald-800 transition hover:bg-emerald-100"
                  >
                    {activeProject.isForSale
                      ? "Ta bort från Omarket"
                      : "Publicera på Omarket"}
                  </button>
                </div>
              </div>
            </div>

            {marketNotice && !activeProject.isForSale ? (
              <p role="status" className="mt-3 text-[10px] leading-5 text-slate-500">
                {marketNotice}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setIsPublishOpen(false)}
                className="rounded-lg border border-white/10 px-4 py-2.5 text-xs text-white/60 transition hover:bg-white/[0.05] hover:text-white"
              >
                Stäng
              </button>
              <button
                type="button"
                onClick={() => void savePublishingSettings()}
                className="rounded-lg bg-gradient-to-r from-violet-500 to-indigo-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:brightness-110"
              >
                {activeProject.published ? "Spara namn" : "Spara och publicera"}
              </button>
              {activeProject.published ? (
                <button
                  type="button"
                  onClick={() => void copyPreviewLink()}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {copied ? "Länk kopierad" : "Kopiera länk"}
                </button>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
