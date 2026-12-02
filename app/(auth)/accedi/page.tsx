import type { Metadata } from "next";
import { Card } from "@/components/shared/card";
import { safeReturnTo } from "@/lib/return-to";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Accedi" };

type Props = { searchParams: Promise<{ next?: string | string[] }> };

export default async function AccediPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const returnTo = safeReturnTo(Array.isArray(next) ? next[0] : next);
  return (
    <Card>
      <h1 className="mb-6 text-3xl font-bold">Accedi</h1>
      <LoginForm returnTo={returnTo} />
    </Card>
  );
}
