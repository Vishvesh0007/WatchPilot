import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/user-auth";

export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?callbackUrl=/admin/staff");
  }
  if (user.role !== "OWNER") {
    redirect("/admin");
  }
  return <>{children}</>;
}
