import type { SessionData } from "./types";

const sessions = new Map<string, SessionData>();

const SESSION_TTL = 2 * 60 * 60 * 1000; // 2 hours

export function createSession(id: string): SessionData {
  const session: SessionData = {
    id,
    files: [],
    records: [],
    taxYears: [],
    calculations: [],
    createdAt: Date.now(),
  };
  sessions.set(id, session);

  // Auto-cleanup
  setTimeout(() => sessions.delete(id), SESSION_TTL);

  return session;
}

export function getSession(id: string): SessionData | undefined {
  return sessions.get(id);
}

export function deleteSession(id: string): void {
  sessions.delete(id);
}
