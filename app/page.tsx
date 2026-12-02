import { redirect } from "next/navigation";

// proxy.ts already sends logged-out users to /accedi.
export default function Root() {
  redirect("/home");
}
