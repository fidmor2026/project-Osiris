"use client";

import { useCallback, useSyncExternalStore } from "react";
import supabase from "@/lib/supabase";

export type ProjectType = "game" | "website" | "image";

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type Project = {
  id: string;
  slug: string;
  name: string;
  type: ProjectType;
  createdAt: string;
  updatedAt: string;
  html: string;
  versions: string[];
  messages: ChatMessage[];
  published: boolean;
  isForSale: boolean;
  price: number | null;
};

type ProjectRow = {
  id: string;
  slug: string;
  name: string;
  type: string;
  code: string;
  messages: unknown;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  owner_id: string;
  versions: unknown;
  is_for_sale: boolean;
  price: number | string | null;
};

export type ProjectStoreSnapshot = {
  projects: Project[];
  loading: boolean;
  loaded: boolean;
  error: string;
};

const serverSnapshot: ProjectStoreSnapshot = {
  projects: [],
  loading: true,
  loaded: false,
  error: "",
};
const snapshots = new Map<string, ProjectStoreSnapshot>();
const listeners = new Map<string, Set<() => void>>();

function getSnapshot(userId: string) {
  return snapshots.get(userId) ?? serverSnapshot;
}

function updateSnapshot(userId: string, next: ProjectStoreSnapshot) {
  snapshots.set(userId, next);
  listeners.get(userId)?.forEach((listener) => listener());
}

function parseMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) {
    throw new Error("Supabase returnerade en ogiltig meddelandelista.");
  }

  return value.map((message) => {
    if (
      typeof message !== "object" ||
      message === null ||
      !("role" in message) ||
      (message.role !== "user" && message.role !== "assistant") ||
      !("content" in message) ||
      typeof message.content !== "string"
    ) {
      throw new Error("Supabase returnerade ett ogiltigt chattmeddelande.");
    }
    return { role: message.role, content: message.content };
  });
}

function parseVersions(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((version) => typeof version === "string")) {
    throw new Error("Supabase returnerade en ogiltig versionshistorik.");
  }
  return value;
}

function mapProject(row: ProjectRow): Project {
  if (
    row.type !== "game" &&
    row.type !== "website" &&
    row.type !== "image"
  ) {
    throw new Error(`Supabase returnerade en okänd projekttyp: ${row.type}`);
  }

  const parsedPrice =
    row.price === null ? null : Number.parseFloat(String(row.price));
  if (parsedPrice !== null && !Number.isFinite(parsedPrice)) {
    throw new Error("Supabase returnerade ett ogiltigt projektpris.");
  }

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    type: row.type,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    html: row.code,
    versions: parseVersions(row.versions),
    messages: parseMessages(row.messages),
    published: row.is_published,
    isForSale: row.is_for_sale,
    price: parsedPrice,
  };
}

function mapProjects(rows: unknown): Project[] {
  if (!Array.isArray(rows)) {
    throw new Error("Supabase returnerade en ogiltig projektlista.");
  }
  return rows.map((row) => mapProject(row as ProjectRow));
}

async function loadProjects(userId: string) {
  updateSnapshot(userId, {
    ...getSnapshot(userId),
    loading: true,
    error: "",
  });

  // In development, load from localStorage instead
  if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
    try {
      const cached = JSON.parse(localStorage.getItem(`projects-${userId}`) || "[]") as Project[];
      updateSnapshot(userId, {
        projects: cached.sort(
          (first, second) =>
            new Date(second.updatedAt).getTime() -
            new Date(first.updatedAt).getTime(),
        ),
        loading: false,
        loaded: true,
        error: "",
      });
    } catch (loadError) {
      const message =
        loadError instanceof Error
          ? loadError.message
          : "Projekt från localStorage kunde inte läsas.";
      updateSnapshot(userId, {
        ...getSnapshot(userId),
        loading: false,
        loaded: true,
        error: message,
      });
    }
    return;
  }

  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, slug, name, type, code, messages, is_published, created_at, updated_at, owner_id, versions, is_for_sale, price",
    )
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    updateSnapshot(userId, {
      ...getSnapshot(userId),
      loading: false,
      loaded: true,
      error: error.message,
    });
    return;
  }

  try {
    updateSnapshot(userId, {
      projects: mapProjects(data),
      loading: false,
      loaded: true,
      error: "",
    });
  } catch (loadError) {
    const message =
      loadError instanceof Error
        ? loadError.message
        : "Projektdata från Supabase kunde inte läsas.";
    updateSnapshot(userId, {
      ...getSnapshot(userId),
      loading: false,
      loaded: true,
      error: message,
    });
  }
}

function subscribeToProjects(userId: string | null, listener: () => void) {
  if (!userId) return () => {};

  const userListeners = listeners.get(userId) ?? new Set<() => void>();
  userListeners.add(listener);
  listeners.set(userId, userListeners);

  if (!getSnapshot(userId).loaded && !getSnapshot(userId).loading) {
    void loadProjects(userId);
  } else if (!snapshots.has(userId)) {
    void loadProjects(userId);
  }

  return () => {
    userListeners.delete(listener);
    if (userListeners.size === 0) listeners.delete(userId);
  };
}

export function useProjects(userId: string | null) {
  const subscribe = useCallback(
    (listener: () => void) => subscribeToProjects(userId, listener),
    [userId],
  );
  const getUserSnapshot = useCallback(
    () => (userId ? getSnapshot(userId) : serverSnapshot),
    [userId],
  );

  return useSyncExternalStore(
    subscribe,
    getUserSnapshot,
    () => serverSnapshot,
  );
}

function updateCachedProject(userId: string, project: Project) {
  const current = getSnapshot(userId);
  updateSnapshot(userId, {
    ...current,
    projects: [
      project,
      ...current.projects.filter((item) => item.id !== project.id),
    ].sort(
      (first, second) =>
        new Date(second.updatedAt).getTime() -
        new Date(first.updatedAt).getTime(),
    ),
    loaded: true,
    error: "",
  });
}

export async function createProject(userId: string, project: Project) {
  // In development, skip Supabase and use localStorage instead
  if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
    const cached = JSON.parse(localStorage.getItem(`projects-${userId}`) || "[]") as Project[];
    cached.push(project);
    localStorage.setItem(`projects-${userId}`, JSON.stringify(cached));
    updateCachedProject(userId, project);
    return project;
  }

  const { data, error } = (await (supabase as any)
    .from("projects")
    .insert([{
      id: project.id,
      slug: project.slug,
      name: project.name,
      type: project.type,
      code: project.html,
      messages: project.messages,
      is_published: project.published,
      created_at: project.createdAt,
      updated_at: project.updatedAt,
      owner_id: userId,
      versions: project.versions,
      is_for_sale: project.isForSale,
      price: project.price,
    }])
    .select(
      "id, slug, name, type, code, messages, is_published, created_at, updated_at, owner_id, versions, is_for_sale, price",
    )
    .single()) as { data: ProjectRow | null; error: Error | null };

  if (error) throw error;
  const savedProject = mapProject(data as ProjectRow);
  updateCachedProject(userId, savedProject);
  return savedProject;
}

export async function updateProject(
  userId: string,
  projectId: string,
  changes: Partial<
    Pick<
      Project,
      | "name"
      | "slug"
      | "html"
      | "messages"
      | "versions"
      | "published"
      | "isForSale"
      | "price"
    >
  >,
) {
  // In development, skip Supabase and use localStorage instead
  if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
    const cached = JSON.parse(localStorage.getItem(`projects-${userId}`) || "[]") as Project[];
    const projectIndex = cached.findIndex(p => p.id === projectId);
    if (projectIndex === -1) throw new Error("Projektet hittades inte.");
    
    const updatedProject = { ...cached[projectIndex], updatedAt: new Date().toISOString(), ...changes };
    cached[projectIndex] = updatedProject;
    localStorage.setItem(`projects-${userId}`, JSON.stringify(cached));
    updateCachedProject(userId, updatedProject);
    return updatedProject;
  }

  const databaseChanges: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (changes.name !== undefined) databaseChanges.name = changes.name;
  if (changes.slug !== undefined) databaseChanges.slug = changes.slug;
  if (changes.html !== undefined) databaseChanges.code = changes.html;
  if (changes.messages !== undefined) {
    databaseChanges.messages = changes.messages;
  }
  if (changes.versions !== undefined) {
    databaseChanges.versions = changes.versions;
  }
  if (changes.published !== undefined) {
    databaseChanges.is_published = changes.published;
  }
  if (changes.isForSale !== undefined) {
    databaseChanges.is_for_sale = changes.isForSale;
  }
  if (changes.price !== undefined) databaseChanges.price = changes.price;

  const { data, error } = (await (supabase as any)
    .from("projects")
    .update(databaseChanges)
    .eq("id", projectId)
    .eq("owner_id", userId)
    .select(
      "id, slug, name, type, code, messages, is_published, created_at, updated_at, owner_id, versions, is_for_sale, price",
    )
    .single()) as { data: ProjectRow | null; error: Error | null };

  if (error) throw error;
  const updatedProject = mapProject(data as ProjectRow);
  updateCachedProject(userId, updatedProject);
  return updatedProject;
}

export async function deleteProject(userId: string, projectId: string) {
  // In development, skip Supabase and use localStorage instead
  if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
    const cached = JSON.parse(localStorage.getItem(`projects-${userId}`) || "[]") as Project[];
    const projectIndex = cached.findIndex(p => p.id === projectId);
    if (projectIndex === -1) throw new Error("Projektet hittades inte eller saknar ägare.");
    
    cached.splice(projectIndex, 1);
    localStorage.setItem(`projects-${userId}`, JSON.stringify(cached));
    
    const current = getSnapshot(userId);
    updateSnapshot(userId, {
      ...current,
      projects: current.projects.filter((project) => project.id !== projectId),
    });
    return;
  }

  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("owner_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Projektet hittades inte eller saknar ägare.");

  const current = getSnapshot(userId);
  updateSnapshot(userId, {
    ...current,
    projects: current.projects.filter((project) => project.id !== projectId),
  });
}

export async function getPublishedProject(slug: string, userId: string) {
  const { data, error } = await supabase
    .from("projects")
    .select("slug, name, type, code")
    .eq("slug", slug)
    .eq("owner_id", userId)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const project = data as unknown as { slug: string; name: string; type: string; code: string };
  if (
    project.type !== "game" &&
    project.type !== "website" &&
    project.type !== "image"
  ) {
    throw new Error("Supabase returnerade en okänd projekttyp.");
  }
  return {
    slug: project.slug,
    name: project.name,
    type: project.type,
    html: project.code,
  };
}

export type OmarketListing = {
  id: string;
  slug: string;
  name: string;
  type: ProjectType;
  price: number;
  updatedAt: string;
};

export async function getOmarketListings() {
  // Use direct query since the SQL function may not be available yet
  // Filter for published, for-sale projects with prices
  const { data, error } = await supabase
    .from("projects")
    .select("id, slug, name, type, price, updated_at")
    .eq("is_published", true)
    .eq("is_for_sale", true)
    .not("price", "is", null)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  const typedData = data as unknown as Array<{ id: string; slug: string; name: string; type: string; price: unknown; updated_at: string }>;
  if (!Array.isArray(typedData)) {
    throw new Error("Supabase returnerade en ogiltig Omarket-lista.");
  }
  return typedData.map((listing) => {
    if (
      listing.type !== "game" &&
      listing.type !== "website" &&
      listing.type !== "image"
    ) {
      throw new Error("Supabase returnerade en okänd Omarket-projekttyp.");
    }
    const price = Number.parseFloat(String(listing.price));
    if (!Number.isFinite(price)) {
      throw new Error("Supabase returnerade ett ogiltigt Omarket-pris.");
    }
    return {
      id: listing.id,
      slug: listing.slug,
      name: listing.name,
      type: listing.type,
      price,
      updatedAt: listing.updated_at,
    } satisfies OmarketListing;
  });
}
