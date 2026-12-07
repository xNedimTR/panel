import type { SessionUser } from "./types";

const KEY = "primevpay_user";

export function getSession(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export function setSession(u: SessionUser) {
  localStorage.setItem(KEY, JSON.stringify(u));
}

export function clearSession() {
  localStorage.removeItem(KEY);
}
