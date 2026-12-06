import { API_URL, ApiError, getAccessToken, refreshSession } from "./api";

const urls = new Map<string, string>();

/**
 * Un <iframe> ne peut pas envoyer l'en-tête Authorization : on télécharge le PDF avec
 * le token, puis on l'affiche via une URL locale (blob) valable pour la session.
 */
export async function getPdfUrl(documentId: string): Promise<string> {
  const cached = urls.get(documentId);
  if (cached) return cached;

  const load = () => {
    const token = getAccessToken();
    return fetch(`${API_URL}/documents/${documentId}/file`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
  };

  let res = await load();
  if (res.status === 401 && (await refreshSession())) res = await load();
  if (!res.ok) throw new ApiError(res.status, "Document indisponible.");

  const url = URL.createObjectURL(await res.blob());
  urls.set(documentId, url);
  return url;
}
