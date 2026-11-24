"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getOmarketListings } from "@/lib/projects";
import type { OmarketListing } from "@/lib/projects";
import { isVerifiedSession, useAuth } from "@/lib/auth";

function priceText(price: number) {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
    maximumFractionDigits: 2,
  }).format(price);
}

export default function OmarketPage() {
  const { session, loading: authLoading } = useAuth();
  const signedIn = isVerifiedSession(session);
  const userId = signedIn ? session.user.id : null;
  const [listings, setListings] = useState<OmarketListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      setLoading(false);
      setListings([]);
      return;
    }

    let active = true;
    setLoading(true);
    void getOmarketListings(userId)
      .then((result) => {
        if (active) setListings(result);
      })
      .catch((loadError: unknown) => {
        console.error("Could not load Omarket listings:", loadError);
        if (active) setError("Omarket kunde inte läsa listningarna från Supabase.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, userId]);

  return (
    <main className="min-h-dvh bg-[#f7f8fc] text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-7">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-lg text-white shadow-md shadow-violet-200">
              O
            </span>
            <span className="text-sm font-bold tracking-[0.12em]">OSIRIS</span>
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
            <span aria-hidden="true">◈</span>
            Omarket
          </span>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-7 sm:pt-20">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-[11px] font-medium text-emerald-800 shadow-sm">
            <span aria-hidden="true">◈</span>
            OSIRIS MARKETPLACE
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
            Upptäck projekt på{" "}
            <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
              Omarket
            </span>
          </h1>
          <p className="mt-4 text-sm leading-7 text-slate-500 sm:text-base">
            Bläddra bland spel, webbplatser och kreativa projekt som skapare
            erbjuder till försäljning.
          </p>
        </div>

        {authLoading ? (
          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Kontrollerar inloggning…
          </div>
        ) : !signedIn ? (
          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-8">
            <h2 className="text-sm font-semibold">Logga in för att öppna Omarket</h2>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              Marknadsplatsen är privat och kräver ett verifierat Osiris-konto.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-slate-700"
            >
              Till inloggning
            </Link>
          </div>
        ) : loading ? (
          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Hämtar Omarket-listningar…
          </div>
        ) : error ? (
          <p role="alert" className="mt-12 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
            {error}
          </p>
        ) : listings.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-2xl text-emerald-700">
              ◈
            </span>
            <h2 className="mt-4 text-sm font-semibold">Marknadsplatsen väntar på sina första projekt</h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-slate-500">
              Publicerade projekt som skaparen har listat till försäljning dyker upp här.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-slate-700"
            >
              Skapa ett projekt
            </Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <article
                key={listing.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="flex h-36 items-center justify-center bg-gradient-to-br from-violet-100 via-indigo-50 to-cyan-100">
                  <span className="flex size-14 items-center justify-center rounded-2xl border border-white/80 bg-white/70 text-2xl text-violet-700 shadow-sm">
                    {listing.type === "game" ? "✳" : listing.type === "image" ? "◉" : "⌘"}
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                    {listing.type === "game" ? "Spel" : listing.type === "image" ? "Bild" : "Webbsida"}
                  </p>
                  <h2 className="mt-1 truncate text-sm font-semibold">{listing.name}</h2>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-emerald-700">
                      {priceText(listing.price)}
                    </span>
                    <Link
                      href={`/p/${encodeURIComponent(listing.slug)}`}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-medium text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                    >
                      Förhandsvisa
                    </Link>
                  </div>
                  <p className="mt-3 text-[10px] leading-5 text-slate-400">
                    Förmedla köp direkt med skaparen. Checkout ingår inte ännu.
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
