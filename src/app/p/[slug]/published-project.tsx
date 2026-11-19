"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getPublishedProject } from "@/lib/projects";

type PublicProject = Awaited<ReturnType<typeof getPublishedProject>>;

export default function PublishedProject({ slug }: { slug: string }) {
  const [project, setProject] = useState<PublicProject>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getPublishedProject(slug)
      .then((result) => {
        if (active) setProject(result);
      })
      .catch((loadError: unknown) => {
        console.error("Could not load published Osiris project:", loadError);
        if (active) {
          setError("Projektet kunde inte hämtas från databasen.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#f7f8fc] text-sm text-slate-500">
        Laddar publicerat projekt…
      </main>
    );
  }

  if (error || !project) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-[#f7f8fc] px-5 text-center text-slate-900">
        <div className="flex size-14 items-center justify-center rounded-2xl border border-violet-100 bg-white text-xl font-bold text-violet-600 shadow-sm">
          O
        </div>
        <h1 className="mt-5 text-xl font-semibold">
          {error ? "Det gick inte att öppna projektet" : "Projektet hittades inte"}
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
          {error || "Länken är felaktig eller projektet har avpublicerats."}
        </p>
        <Link
          href="/"
          className="mt-6 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600 shadow-sm transition hover:bg-slate-50"
        >
          Till Osiris
        </Link>
      </main>
    );
  }

  return (
    <main className="relative h-dvh min-h-[320px] overflow-hidden bg-white">
      <iframe
        title={project.name}
        srcDoc={project.html}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="size-full border-0"
      />
      <Link
        href="/"
        className="fixed bottom-4 right-4 rounded-full border border-slate-200 bg-white/90 px-3.5 py-2 text-[10px] font-medium text-slate-600 shadow-lg backdrop-blur-xl transition hover:text-violet-700"
      >
        Skapad med Osiris
      </Link>
    </main>
  );
}
