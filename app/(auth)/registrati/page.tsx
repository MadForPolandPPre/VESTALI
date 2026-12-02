import type { Metadata } from "next";
import { Card } from "@/components/shared/card";
import { safeReturnTo } from "@/lib/return-to";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Registrati" };

type Props = { searchParams: Promise<{ next?: string | string[] }> };

export default async function RegistratiPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const returnTo = safeReturnTo(Array.isArray(next) ? next[0] : next);
  return (
    <Card>
      <SignupForm returnTo={returnTo} />
    </Card>
  );
}
