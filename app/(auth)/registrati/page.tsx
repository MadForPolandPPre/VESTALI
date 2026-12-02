import type { Metadata } from "next";
import { Card } from "@/components/shared/card";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Registrati" };

export default function RegistratiPage() {
  return (
    <Card>
      <SignupForm />
    </Card>
  );
}
