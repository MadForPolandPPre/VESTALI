"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { fieldErrorsOf, isAdult, personalSchema, type FieldErrors, type SignupInput } from "@/lib/validation";
import { withReturnTo } from "@/lib/return-to";
import { signup } from "../actions";
import { FieldError, FormAlert } from "../form-message";

type Field = Exclude<keyof SignupInput, "isVolunteer">;

const EMPTY: SignupInput = {
  firstName: "",
  lastName: "",
  birthDate: "",
  city: "",
  email: "",
  password: "",
  isVolunteer: false,
};

export function SignupForm({ returnTo }: { returnTo: string | null }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [values, setValues] = useState<SignupInput>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [underage, setUnderage] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [pending, startTransition] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);

  function goTo(next: 1 | 2) {
    setStep(next);
    // Move focus to the step title so screen readers and keyboard users follow along.
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function update(field: Field, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
  }

  // Step 1: quick check in the browser. The server checks everything again.
  function onNext(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(undefined);
    const parsed = personalSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrorsOf(parsed.error));
      setUnderage(false);
      return;
    }
    setErrors({});
    if (!isAdult(parsed.data.birthDate)) {
      setUnderage(true);
      return;
    }
    setUnderage(false);
    goTo(2);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(undefined);
    startTransition(async () => {
      // On success the server redirects to step 3 (/benvenuto).
      const result = (await signup({ ...values, returnTo })) ?? {};
      setErrors(result.fieldErrors ?? {});
      setUnderage(!!result.underage);
      setFormError(result.error);
      setNeedsConfirmation(!!result.needsConfirmation);
      if (result.step && result.step !== step) goTo(result.step);
    });
  }

  if (needsConfirmation) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-secondary-soft text-secondary-strong">
          <MailCheck aria-hidden="true" className="size-8" />
        </span>
        <h1 className="text-3xl font-bold">Controlla la tua email</h1>
        <p className="mt-3">
          Ti abbiamo inviato un link a <strong>{values.email}</strong>. Aprilo per confermare l&apos;account, poi accedi.
        </p>
        <p className="mt-3 text-muted-foreground">
          Se vuoi, dopo l&apos;accesso potrai aggiungere informazioni sulla tua salute dal tuo profilo.
        </p>
        <Button asChild size="lg" className="mt-8 w-full">
          <Link href={withReturnTo("/accedi", returnTo)}>Vai alla pagina di accesso</Link>
        </Button>
      </div>
    );
  }

  const field = (name: Field, label: string, props: React.ComponentProps<typeof Input> = {}, hint?: string) => {
    const describedBy = [hint && `${name}-hint`, errors[name] && `${name}-error`].filter(Boolean).join(" ");
    return (
      <div>
        <Label htmlFor={name}>{label}</Label>
        {hint && (
          <p id={`${name}-hint`} className="mt-1 text-muted-foreground">
            {hint}
          </p>
        )}
        <Input
          id={name}
          name={name}
          className="mt-2"
          value={values[name]}
          onChange={(e) => update(name, e.target.value)}
          aria-invalid={!!errors[name]}
          aria-describedby={describedBy || undefined}
          {...props}
        />
        <FieldError id={`${name}-error`} message={errors[name]} />
      </div>
    );
  };

  return (
    <div>
      <p className="font-bold text-muted-foreground">Passo {step} di 3</p>
      <h1 ref={headingRef} tabIndex={-1} className="mt-1 mb-6 text-3xl font-bold focus:outline-none">
        {step === 1 ? "Parlaci di te" : "Crea il tuo accesso"}
      </h1>

      {formError && <FormAlert>{formError}</FormAlert>}

      {step === 1 ? (
        <form onSubmit={onNext} noValidate>
          {underage && (
            <FormAlert title="Per iscriverti devi avere almeno 18 anni">
              Chi si iscrive annota le proprie abitudini e può incontrare altre persone per il volontariato. Per
              proteggere i più giovani, l&apos;iscrizione è aperta solo dai 18 anni in su. Se hai sbagliato a scrivere
              la data di nascita, correggila qui sotto.
            </FormAlert>
          )}
          <div className="space-y-6">
            {field("firstName", "Nome", { autoComplete: "given-name" })}
            {field("lastName", "Cognome", { autoComplete: "family-name" })}
            {field("birthDate", "Data di nascita", { type: "date", autoComplete: "bday", max: today() })}
            {field("city", "Città", { autoComplete: "address-level2" })}
          </div>
          <Button type="submit" size="lg" className="mt-8 w-full">
            Avanti
          </Button>
        </form>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <div className="space-y-6">
            {field("email", "Email", { type: "email", autoComplete: "email" })}
            {field("password", "Password", { type: "password", autoComplete: "new-password" }, "Almeno 8 caratteri.")}

            <div className="rounded-lg border-2 border-border bg-background p-4">
              <Label htmlFor="isVolunteer">Vuoi fare volontariato?</Label>
              <p id="isVolunteer-hint" className="mt-1 text-muted-foreground">
                Facoltativo. Puoi cambiare idea quando vuoi dal tuo profilo.
              </p>
              <Switch
                id="isVolunteer"
                className="mt-3"
                checked={values.isVolunteer}
                onChange={(e) => setValues((v) => ({ ...v, isVolunteer: e.target.checked }))}
                aria-describedby="isVolunteer-hint"
              />
            </div>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
            <Button type="button" variant="outline" size="lg" className="sm:flex-1" onClick={() => goTo(1)}>
              Indietro
            </Button>
            <Button type="submit" size="lg" className="sm:flex-1" disabled={pending}>
              {pending ? "Creazione in corso…" : "Crea account"}
            </Button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center">
        Hai già un account?{" "}
        <Link href={withReturnTo("/accedi", returnTo)} className="font-bold text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong">
          Accedi
        </Link>
      </p>
    </div>
  );
}

function today() {
  return new Date().toISOString().slice(0, 10);
}
