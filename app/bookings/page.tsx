import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

/** The dashboard is the canonical, complete My Meetings view. */
export default async function BookingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  redirect("/dashboard");
}
