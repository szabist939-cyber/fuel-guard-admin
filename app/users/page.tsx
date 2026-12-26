import { requireSessionOrRedirect } from "@/lib/auth";
import { UsersClient } from "./users-client";

export default async function UsersPage() {
  const session = await requireSessionOrRedirect();
  return <UsersClient currentUid={session.uid} currentRole={session.role} />;
}
