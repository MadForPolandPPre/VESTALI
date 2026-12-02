import { LogOut } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";

/** "Esci": signs out. It lives on the Profile page, not in the header, so it is hard to tap by mistake. */
export function LogoutButton() {
  return (
    <form action={logout}>
      <Button type="submit" variant="outline">
        <LogOut aria-hidden="true" />
        Esci dall&apos;account
      </Button>
    </form>
  );
}
