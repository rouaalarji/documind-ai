"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo, Wordmark } from "@/components/Logo";
import { useAuth } from "@/context/AuthProvider";

const COPY = {
  login: {
    title: "Bon retour",
    lead: "Connectez-vous pour retrouver vos documents et vos conversations.",
    submit: "Se connecter",
    alt: "Pas encore de compte ?",
    altLink: "/register",
    altLabel: "Créer un compte",
  },
  register: {
    title: "Créer votre compte",
    lead: "Importez vos PDF et posez-leur vos questions en quelques minutes.",
    submit: "Créer mon compte",
    alt: "Déjà inscrit ?",
    altLink: "/login",
    altLabel: "Se connecter",
  },
} as const;

function Chip({ n, color }: { n: number; color: string }) {
  return (
    <span
      className="mx-0.5 rounded-md px-1.5 py-0.5 align-[0.1em] font-mono text-[11px] font-bold text-white"
      style={{ backgroundColor: color }}
    >
      [{n}]
    </span>
  );
}

function SampleChat() {
  return (
    <div className="rounded-3xl bg-white/10 p-5 ring-1 ring-white/20 backdrop-blur-md">
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-white px-4 py-2.5 text-sm font-semibold text-slate-900">
          Quelles sont les formes de sociétés citées ?
        </p>
      </div>
      <div className="mt-4 flex gap-3">
        <Logo size={30} />
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white px-4 py-3 text-[13.5px] leading-6 text-slate-800 shadow-lift">
          La SNC engage solidairement ses associés
          <Chip n={1} color="rgb(37 99 235)" />. La SARL limite leur responsabilité à leurs apports
          <Chip n={2} color="rgb(5 150 105)" />.
          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {[
              ["1", "CON", "p. 4", "rgb(37 99 235)"],
              ["2", "STA", "p. 12", "rgb(5 150 105)"],
            ].map(([n, code, page, color]) => (
              <span
                key={n}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-xs font-semibold"
              >
                <span
                  className="grid h-5 w-5 place-items-center rounded-full font-mono text-[10px] font-bold text-white"
                  style={{ backgroundColor: color }}
                >
                  {n}
                </span>
                {code}
                <span className="font-mono font-medium text-slate-500">{page}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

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

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[linear-gradient(145deg,#0B1228_0%,#17338F_55%,#1698B8_115%)] p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 h-80 w-80 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="relative">
          <Wordmark light />
        </div>
        <div className="relative max-w-lg">
          <h2 className="text-[40px] font-extrabold leading-[1.08] tracking-tight">
            La réponse, et la page où elle se trouve.
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/75">
            Importez vos contrats, rapports et procédures. Chaque réponse est construite à partir de
            vos documents et cite sa source.
          </p>
          <div className="mt-10">
            <SampleChat />
          </div>
        </div>
        <p className="relative text-xs font-medium text-white/60">
          Vos documents restent privés et isolés par compte.
        </p>
      </section>

      <section className="flex items-center justify-center p-6">
        <form onSubmit={onSubmit} className="card w-full max-w-md p-8 shadow-lift">
          <div className="mb-8 lg:hidden">
            <Wordmark />
          </div>
          <h1 className="text-[28px] font-extrabold tracking-tight">{copy.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">{copy.lead}</p>

          <label className="mt-7 block text-sm font-bold">
            Adresse e-mail
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nom@entreprise.com"
              className="input mt-1.5"
            />
          </label>

          <label className="mt-5 block text-sm font-bold">
            Mot de passe
            <input
              type="password"
              required
              minLength={mode === "register" ? 8 : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "8 caractères minimum" : "Votre mot de passe"}
              className="input mt-1.5"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-primary mt-7 w-full !py-3.5 text-[15px]">
            {busy ? "Un instant…" : copy.submit}
          </button>

          <p className="mt-6 text-center text-sm text-slate-500">
            {copy.alt}{" "}
            <Link href={copy.altLink} className="font-bold text-accent hover:underline">
              {copy.altLabel}
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}
