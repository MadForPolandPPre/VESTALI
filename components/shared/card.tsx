import { cn } from "@/lib/utils";

type CardProps = React.ComponentProps<"section"> & {
  /** Optional heading rendered inside the card. */
  title?: string;
};

export function Card({ title, className, children, ...props }: CardProps) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-6 sm:p-8", className)} {...props}>
      {title && <h2 className="mb-4 text-2xl leading-snug font-bold">{title}</h2>}
      {children}
    </section>
  );
}
