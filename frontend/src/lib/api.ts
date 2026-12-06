export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface User {
  id: string;
  email: string;
  created_at: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Access token gardé en mémoire uniquement (le refresh token vit dans un cookie httpOnly).
let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const getAccessToken = () => accessToken;

async function parseError(res: Response): Promise<ApiError> {
  let message = "Une erreur est survenue.";
  try {
    const body = await res.json();
    if (typeof body.detail === "string") message = body.detail;
    else if (Array.isArray(body.detail)) message = "Les informations saisies sont invalides.";
  } catch {
    /* corps non JSON */
  }
  return new ApiError(res.status, message);
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  return fetch(`${API_URL}${path}`, { ...init, headers, credentials: "include" });
}

export async function refreshSession(): Promise<boolean> {
  const res = await request("/auth/refresh", { method: "POST" });
  if (!res.ok) {
    setAccessToken(null);
    return false;
  }
  setAccessToken((await res.json()).access_token);
  return true;
}

/** Requête authentifiée : tente un refresh automatique en cas de 401. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await request(path, init);
  if (res.status === 401 && (await refreshSession())) res = await request(path, init);
  if (!res.ok) throw await parseError(res);
  return res.status === 204 ? (undefined as T) : res.json();
}

export async function login(email: string, password: string): Promise<void> {
  const res = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await parseError(res);
  setAccessToken((await res.json()).access_token);
}

export async function register(email: string, password: string): Promise<void> {
  const res = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await parseError(res);
}

export async function logout(): Promise<void> {
  await request("/auth/logout", { method: "POST" });
  setAccessToken(null);
}

export const fetchMe = () => apiFetch<User>("/me");
