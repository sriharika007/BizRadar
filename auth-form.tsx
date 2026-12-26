"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { logIn, lookAround, safeNext, signUp, useAccount } from "@/lib/account";
import { forgetSpots } from "@/lib/spots";
import { cn } from "@/lib/utils";

type Busy = "form" | "guest" | null;

export function AuthForm() {
  const params = useSearchParams();
  const fresh = params.get("new") === "1";
  const next = safeNext(params.get("next"));
  const router = useRouter();
  const { status, user } = useAccount();
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  // Someone who is logged in already has no business here. A guest may still sign up.
  const inside = status === "in" && !user?.guest;
  useEffect(() => {
    if (inside && !busy) router.replace(next);
  }, [inside, busy, router, next]);

  async function run(what: Exclude<Busy, null>, work: () => Promise<void>) {
    setBusy(what);
    setError(null);
    try {
      await work();
      forgetSpots();
      router.push(next);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const data = new FormData(form.current!);
    const [name, email, password] = ["name", "email", "password"].map((key) => String(data.get(key) ?? "")) as [string, string, string];
    if (fresh && !name.trim()) return setError("Enter your name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(email.trim())) return setError("Enter an email address like name@example.com.");
    if (fresh && password.length < 8) return setError("Use at least 8 characters for the password.");
    if (!password) return setError("Enter your password.");
    void run("form", () => (fresh ? signUp({ name, email, password }) : logIn({ email, password })));
  }
  const switchTo = (to: boolean) => {
    const query = new URLSearchParams(params);
    if (to) query.set("new", "1");
    else query.delete("new");
    setError(null);
    history.replaceState(null, "", `/login/${query.size ? `?${query}` : ""}`);
  };

  return (
    <div className="w-full max-w-md">
      <h1 className="heading-md">{fresh ? "Create your account" : "Log in"}</h1>
      <p className="mt-2 text-muted">{fresh ? "Save the spots you check and compare them side by side." : "Pick up your spots where you left them."}</p>

      <div role="group" aria-label="Log in or create an account" className="mt-6 grid grid-cols-2 rounded-full bg-ink/7 p-1">
        {[false, true].map((to) => (
          <button key={String(to)} type="button" aria-pressed={fresh === to} onClick={() => switchTo(to)} className={cn("h-11 rounded-full font-medium transition-colors duration-300", fresh === to ? "bg-ink text-ground" : "hover:bg-ink/8")}>
            {to ? "Create account" : "Log in"}
          </button>
        ))}
      </div>

      <form ref={form} onSubmit={submit} noValidate className="mt-6 space-y-4.5">
        {fresh && <TextField label="Your name" name="name" autoComplete="name" maxLength={80} required />}
        <TextField label="Email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={200} required />
        <div className="relative">
          <TextField
            label="Password"
            name="password"
            type={shown ? "text" : "password"}
            autoComplete={fresh ? "new-password" : "current-password"}
            maxLength={200}
            required
            hint={fresh ? "At least 8 characters. It cannot be reset by email yet, so keep it somewhere safe." : undefined}
          />
          <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} className="absolute top-0 right-0 text-base leading-6 text-link">
            {shown ? "Hide" : "Show"}
            <span className="sr-only"> the password</span>
          </button>
        </div>
        <p role="alert" className="text-alert empty:hidden">
          {error}
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={busy !== null}>
          {busy === "form" ? (fresh ? "Creating your account" : "Logging in") : fresh ? "Create account" : "Log in"}
        </Button>
      </form>

      {!user?.guest && (
        <div className="mt-6 border-t border-line pt-6">
          <Button tone="outline" size="lg" className="w-full" disabled={busy !== null} onClick={() => run("guest", lookAround)}>
            {busy === "guest" ? "Opening BizRadar" : "Try it without an account"}
          </Button>
          <p className="mt-3 small text-muted">Your spots are kept for 3 days. Create an account within that time and they stay.</p>
        </div>
      )}
    </div>
  );
}
