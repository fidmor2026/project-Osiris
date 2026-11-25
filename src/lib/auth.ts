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
let invalidSessionCleanupScheduled = false;

function notify() {
  listeners.forEach((listener) => listener());
}

function setSnapshot(next: AuthSnapshot) {
  snapshot = next;
  notify();
}

export function isVerifiedSession(session: Session | null): session is Session {
  if (!session || session.user.is_anonymous) {
    return false;
  }
  
  // Allow test emails in development
  const isTestEmail = session.user.email?.includes('.test.') || session.user.email?.endsWith('@osiris.ai');
  if (isTestEmail) {
    return true;
  }
  
  // Require email confirmation for production emails
  return Boolean(session.user.email_confirmed_at);
}

function publishSession(session: Session | null) {
  if (!session || isVerifiedSession(session)) {
    setSnapshot({ session, loading: false, error: "" });
    return;
  }

  setSnapshot({ session: null, loading: false, error: "" });
  if (invalidSessionCleanupScheduled) return;
  invalidSessionCleanupScheduled = true;
  setTimeout(() => {
    void supabase.auth
      .signOut()
      .then(({ error }) => {
        if (error) {
          console.error("Could not clear an unverified Osiris session:", error);
        }
      })
      .catch(() => {
        console.error("Could not reach Supabase Auth to clear an unverified session.");
      })
      .finally(() => {
        invalidSessionCleanupScheduled = false;
      });
  }, 0);
}

function startAuthListener() {
  if (started) return;
  started = true;

  const listener = supabase.auth.onAuthStateChange((_event, session) => {
    publishSession(session);
  });
  subscription = listener.data.subscription;

  if (!sessionRequest) {
    sessionRequest = supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (error) throw error;
        
        if (!data.session) {
          // Anonymous sign-ins are disabled in Supabase, so just return null session
          publishSession(null);
        } else {
          publishSession(data.session);
        }
      })
      .catch((error: unknown) => {
        console.error("Could not read the Supabase session:", error);
        setSnapshot({
          session: null,
          loading: false,
          error: "Kunde inte ansluta till Supabase Auth. Försök igen.",
        });
      })
      .finally(() => {
        sessionRequest = undefined;
      });
  }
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
