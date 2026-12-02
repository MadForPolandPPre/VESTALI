import { z } from "zod";

export const MIN_AGE = 18;

/** Age in whole years on `today` (UTC) for a YYYY-MM-DD birth date. */
export function ageInYears(birthDate: string, today = new Date()) {
  const [y, m, d] = birthDate.split("-").map(Number);
  const ty = today.getUTCFullYear();
  const tm = today.getUTCMonth() + 1;
  const td = today.getUTCDate();
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return age;
}

export function isAdult(birthDate: string) {
  return ageInYears(birthDate) >= MIN_AGE;
}

function isRealPastDate(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const exists = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return exists && y >= 1900 && date.getTime() <= Date.now();
}

const requiredText = (message: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, { error: message })
    .max(max, { error: `Massimo ${max} caratteri.` });

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Scrivi un indirizzo email valido, per esempio nome@esempio.it." }));

/** Sign-up, step 1. */
export const personalSchema = z.object({
  firstName: requiredText("Scrivi il tuo nome.", 60),
  lastName: requiredText("Scrivi il tuo cognome.", 60),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Inserisci la tua data di nascita." })
    .refine(isRealPastDate, { error: "Controlla la data di nascita: non sembra corretta." }),
  city: requiredText("Scrivi la città in cui vivi.", 80),
});

/** Sign-up, step 2. */
export const accountSchema = z.object({
  email,
  password: z
    .string()
    .min(8, { error: "La password deve avere almeno 8 caratteri." })
    .max(72, { error: "La password può avere al massimo 72 caratteri." }),
  isVolunteer: z.boolean(),
});

export const signupSchema = personalSchema.extend(accountSchema.shape);
export type SignupInput = z.input<typeof signupSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { error: "Scrivi la tua password." }),
});
export type LoginInput = z.input<typeof loginSchema>;

export type FieldErrors = Partial<Record<string, string>>;

/** First error message for each field, ready to show under the inputs. */
export function fieldErrorsOf(error: z.ZodError): FieldErrors {
  const flat = z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
  return Object.fromEntries(
    Object.entries(flat)
      .filter(([, messages]) => messages && messages.length > 0)
      .map(([field, messages]) => [field, messages![0]]),
  );
}
