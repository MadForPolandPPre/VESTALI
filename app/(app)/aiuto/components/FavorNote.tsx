import { Info } from "lucide-react";

/** Under "Chiedi un favore": favours are small courtesies between neighbours, not care or emergencies. */
export function FavorNote() {
  return (
    <p className="mt-3 flex items-start gap-2 text-base text-muted-foreground">
      <Info aria-hidden="true" className="mt-1 size-5 shrink-0" />
      <span>
        Per piccole cortesie tra vicini, non per cure, bisogni di salute o emergenze. Per un&apos;emergenza chiama il{" "}
        <strong className="text-foreground">112</strong>; per la guardia medica il{" "}
        <strong className="text-foreground">116 117</strong>.
      </span>
    </p>
  );
}
