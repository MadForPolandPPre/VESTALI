import type { Metadata } from "next";
import { Card } from "@/components/shared/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Accedi" };

export default function AccediPage() {
  return (
    <Card>
      <h1 className="mb-6 text-3xl font-bold">Accedi</h1>
      <LoginForm />
    </Card>
  );
}
