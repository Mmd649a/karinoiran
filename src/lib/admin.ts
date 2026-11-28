import { currentUser } from "@/lib/auth";

export async function requireAdmin() {
  const user = await currentUser();
  if (!user) return { user: null, status: 401 as const };
  if (user.role !== "ADMIN") return { user: null, status: 403 as const };
  return { user, status: 200 as const };
}
