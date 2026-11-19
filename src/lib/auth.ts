import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type AuthSnapshot = {
  session: Session | null;
  loading: boolean;
  error: string;
};

const initialSnapshot: AuthSnapshot = {
  session: null,
  loading: true,
  error: "",
};

let snapshot = initialSnapshot;
let started = false;
let subscription:
  | ReturnType<typeof supabase.auth.onAuthStateChange>["data"]["subscription"]
  | undefined;
let sessionRequest: Promise<void> | undefined;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function setSnapshot(next: AuthSnapshot) {
  snapshot = next;
  notify();
}

function startAuthListener() {
  if (started) return;
  started = true;

  const listener = supabase.auth.onAuthStateChange((_event, session) => {
    setSnapshot({ session, loading: false, error: "" });
  });
  subscription = listener.data.subscription;

  void ensureAnonymousSession();
}

export function ensureAnonymousSession() {
  if (sessionRequest) return sessionRequest;

  setSnapshot({ ...snapshot, loading: true, error: "" });
  sessionRequest = (async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (data.session) {
        setSnapshot({ session: data.session, loading: false, error: "" });
        return;
      }

      const anonymous = await supabase.auth.signInAnonymously();
      if (anonymous.error) throw anonymous.error;
      if (!anonymous.data.session) {
        throw new Error("Supabase returnerade ingen anonym session.");
      }
      setSnapshot({
        session: anonymous.data.session,
        loading: false,
        error: "",
      });
    } catch (error) {
      console.error("Could not create an anonymous Supabase session:", error);
      setSnapshot({
        session: null,
        loading: false,
        error:
          "Kunde inte starta en anonym Supabase-session. Aktivera Anonymous Sign-Ins i Supabase Authentication → Providers.",
      });
    } finally {
      sessionRequest = undefined;
    }
  })();

  return sessionRequest;
}

export function subscribeAuth(listener: () => void) {
  listeners.add(listener);
  startAuthListener();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      subscription?.unsubscribe();
      subscription = undefined;
      started = false;
    }
  };
}

export function getAuthSnapshot() {
  return snapshot;
}

export function getAuthServerSnapshot() {
  return initialSnapshot;
}

export function useAuth() {
  return useSyncExternalStore(
    subscribeAuth,
    getAuthSnapshot,
    getAuthServerSnapshot,
  );
}
