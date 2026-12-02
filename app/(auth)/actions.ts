"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { safeReturnTo, withReturnTo } from "@/lib/return-to";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsOf, isAdult, loginSchema, personalSchema, signupSchema, type FieldErrors } from "@/lib/validation";

export type AuthResult = {
  /** General message shown above the form. */
  error?: string;
  fieldErrors?: FieldErrors;
  /** Sign-up only: which step to show the errors on. */
  step?: 1 | 2;
  underage?: boolean;
  /** Sign-up only: Supabase is set to require email confirmation. */
  needsConfirmation?: boolean;
};

const GENERIC_ERROR = "Qualcosa non ha funzionato. Riprova tra qualche minuto.";

export async function login(input: unknown): Promise<AuthResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Prima di accedere, conferma il tuo indirizzo con il link che ti abbiamo inviato per email." };
    }
    if (error.code === "invalid_credentials") {
      return { error: "Email o password non corretti. Controlla e riprova." };
    }
    return { error: GENERIC_ERROR };
  }

  revalidatePath("/", "layout");
  // Back to the page the guest came from (internal paths only), otherwise Home.
  redirect(safeReturnTo(returnToOf(input)) ?? "/home");
}

/** The optional `returnTo` sent by the login and sign-up forms. Checked with safeReturnTo before use. */
function returnToOf(input: unknown): unknown {
  return input && typeof input === "object" && "returnTo" in input ? input.returnTo : null;
}

export async function signup(input: unknown): Promise<AuthResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = fieldErrorsOf(parsed.error);
    const onStepOne = Object.keys(personalSchema.shape).some((field) => fieldErrors[field]);
    return { fieldErrors, step: onStepOne ? 1 : 2 };
  }

  const { firstName, lastName, birthDate, city, email, password, isVolunteer } = parsed.data;

  // Adults only. The database enforces this too (see supabase/migrations).
  if (!isAdult(birthDate)) return { underage: true, step: 1 };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Read by the database trigger that creates the profile row.
      data: { first_name: firstName, last_name: lastName, birth_date: birthDate, city, is_volunteer: isVolunteer },
    },
  });

  if (error) {
    switch (error.code) {
      case "user_already_exists":
      case "email_exists":
        return { step: 2, fieldErrors: { email: "Esiste già un account con questa email. Prova ad accedere." } };
      case "weak_password":
        return { step: 2, fieldErrors: { password: "Questa password è troppo facile da indovinare. Scegline un'altra." } };
      case "email_address_invalid":
        return { step: 2, fieldErrors: { email: "Questo indirizzo email non è accettato. Prova con un altro." } };
      default:
        return { error: GENERIC_ERROR };
    }
  }

  if (!data.session) return { needsConfirmation: true };

  // The account exists now. Step 3 (health, optional) is at /benvenuto.
  revalidatePath("/", "layout");
  // Step 3 (health) keeps the return-to link and sends the person back there afterwards.
  redirect(withReturnTo("/benvenuto", safeReturnTo(returnToOf(input))));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/accedi");
}
