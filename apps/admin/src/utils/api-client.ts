const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(
      (err as { error?: string }).error ?? `Request failed: ${res.status}`,
    );
  }

  return res.json() as Promise<T>;
}

export async function signInAdmin(email: string, password: string) {
  return apiFetch<{
    user: { id: string; email: string; name: string; role?: string };
  }>("/api/auth/sign-in/email", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function signOutAdmin() {
  return apiFetch("/api/auth/sign-out", { method: "POST" });
}

export async function getSession() {
  return apiFetch<{
    user?: { id: string; email: string; name: string; role?: string };
  }>("/api/auth/get-session");
}
