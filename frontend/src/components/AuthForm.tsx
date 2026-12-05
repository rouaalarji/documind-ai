"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthProvider";

const COPY = {
  login: {
    title: "Se connecter",
    submit: "Se connecter",
    alt: "Pas encore de compte ?",
    altLink: "/register",
    altLabel: "Créer un compte",
  },
  register: {
    title: "Créer un compte",
    submit: "Créer mon compte",
    alt: "Déjà inscrit ?",
    altLink: "/login",
    altLabel: "Se connecter",
  },
} as const;

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const copy = COPY[mode];
  const { user, loading, signIn, signUp } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await (mode === "login" ? signIn : signUp)(email, password);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  const field =
    "mt-1.5 w-full rounded-md border border-line bg-panel px-3 py-2.5 text-sm placeholder:text-muted/70";

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden flex-col justify-between bg-ink p-12 text-paper lg:flex">
        <span className="text-lg font-semibold tracking-tight">DocuMind AI</span>
        <div className="max-w-md">
          <p className="text-3xl font-semibold leading-tight tracking-tight">
            Posez une question. Obtenez la réponse, et la page du PDF où elle se trouve.
          </p>
          <p className="mt-4 text-sm leading-relaxed opacity-70">
            Importez vos contrats, rapports et procédures. Chaque réponse cite ses sources.
          </p>
        </div>
        <span className="text-xs opacity-50">Vos documents restent privés.</span>
      </section>

      <section className="flex items-center justify-center p-6">
        <form onSubmit={onSubmit} className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>

          <label className="mt-8 block text-sm font-medium">
            Adresse e-mail
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nom@entreprise.com"
              className={field}
            />
          </label>

          <label className="mt-5 block text-sm font-medium">
            Mot de passe
            <input
              type="password"
              required
              minLength={mode === "register" ? 8 : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "8 caractères minimum" : ""}
              className={field}
            />
          </label>

          {error && (
            <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-7 w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-paper disabled:opacity-60"
          >
            {busy ? "Un instant…" : copy.submit}
          </button>

          <p className="mt-6 text-sm text-muted">
            {copy.alt}{" "}
            <Link href={copy.altLink} className="font-medium text-accent underline">
              {copy.altLabel}
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}
