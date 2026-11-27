import { redirect } from "@tanstack/react-router";
import { session } from "@/api/session";

/** For screens that only the owner may open. */
export function requireOwner() {
  if (session.get().user?.role !== "Owner") {
    throw redirect({ to: "/" });
  }
}
