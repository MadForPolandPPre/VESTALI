"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { withReturnTo } from "@/lib/return-to";
import { login, type AuthResult } from "../actions";
import { FieldError, FormAlert } from "../form-message";

export function LoginForm({ returnTo }: { returnTo: string | null }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [result, setResult] = useState<AuthResult>({});
  const [pending, startTransition] = useTransition();
  const errors = result.fieldErrors ?? {};

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      // On success the server redirects to returnTo (or /home).
      setResult((await login({ email, password, returnTo })) ?? {});
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {result.error && <FormAlert>{result.error}</FormAlert>}

      <div className="space-y-6">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="mt-2"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          <FieldError id="email-error" message={errors.email} />
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className="mt-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : undefined}
          />
          <FieldError id="password-error" message={errors.password} />
        </div>
      </div>

      <Button type="submit" size="lg" className="mt-8 w-full" disabled={pending}>
        {pending ? "Accesso in corso…" : "Accedi"}
      </Button>

      <p className="mt-6 text-center">
        Non hai ancora un account?{" "}
        <Link href={withReturnTo("/registrati", returnTo)} className="font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong">
          Registrati
        </Link>
      </p>
    </form>
  );
}
