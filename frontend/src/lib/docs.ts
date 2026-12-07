const PALETTE_SIZE = 8;

/** Teinte stable (1 à 8) dérivée de l'identifiant : un document garde sa couleur partout. */
export function docColor(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % PALETTE_SIZE) + 1;
}

/** Code court de 3 lettres tiré du nom de fichier. */
export function docCode(filename: string): string {
  const base = filename
    .replace(/\.pdf$/i, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]/g, "");
  return (base.slice(0, 3) || "DOC").toUpperCase();
}

export const solid = (color: number) => `rgb(var(--d${color}))`;
export const tint = (color: number, alpha: number) => `rgb(var(--d${color}) / ${alpha})`;
