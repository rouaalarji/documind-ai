import { API_URL, ApiError, apiFetch, getAccessToken, refreshSession } from "./api";

export type DocumentStatus = "pending" | "processing" | "ready" | "failed";

export interface DocumentItem {
  id: string;
  filename: string;
  status: DocumentStatus;
  size_bytes: number;
  page_count: number | null;
  chunk_count: number | null;
  error: string | null;
  created_at: string;
}

export const listDocuments = () => apiFetch<DocumentItem[]>("/documents");

export const deleteDocument = (id: string) =>
  apiFetch<void>(`/documents/${id}`, { method: "DELETE" });

function uploadMessage(status: number): string {
  if (status === 413) return "Fichier trop volumineux (20 Mo maximum).";
  if (status === 415) return "Seuls les fichiers PDF sont acceptés.";
  if (status === 401) return "Votre session a expiré. Reconnectez-vous.";
  return "L'envoi a échoué. Réessayez.";
}

// XMLHttpRequest plutôt que fetch : seul moyen d'obtenir la progression de l'envoi.
function send(file: File, onProgress: (percent: number) => void): Promise<DocumentItem> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/documents`);
    xhr.withCredentials = true;
    const token = getAccessToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText));
      else reject(new ApiError(xhr.status, uploadMessage(xhr.status)));
    };
    xhr.onerror = () => reject(new ApiError(0, "Connexion au serveur impossible."));

    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

export async function uploadDocument(
  file: File,
  onProgress: (percent: number) => void,
): Promise<DocumentItem> {
  try {
    return await send(file, onProgress);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && (await refreshSession())) {
      return send(file, onProgress);
    }
    throw err;
  }
}
