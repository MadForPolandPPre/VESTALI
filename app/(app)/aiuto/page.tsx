import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = { title: "Aiuto e Volontariato" };

export default function AiutoPage() {
  return (
    <>
      <PageHeader title="Aiuto e Volontariato" />
      <EmptyState icon={Construction} title="In costruzione" description="Questa sezione sarà disponibile presto." />
    </>
  );
}
