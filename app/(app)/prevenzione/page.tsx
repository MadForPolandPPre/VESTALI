import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = { title: "Prevenzione" };

export default function PrevenzionePage() {
  return (
    <>
      <PageHeader title="Prevenzione" />
      <EmptyState icon={Construction} title="In costruzione" description="Questa sezione sarà disponibile presto." />
    </>
  );
}
