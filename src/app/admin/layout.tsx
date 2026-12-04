import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/user-auth";
import {
  ShieldAlert,
  Film,
  FileText,
  Image,
  Tv,
  FolderKanban,
  Flag,
  Settings,
  History,
  LayoutDashboard,
  Megaphone,
  Tags,
  Inbox,
  RefreshCw,
  Users,
} from "lucide-react";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?callbackUrl=/admin");
  }
  if (!["OWNER", "ADMIN", "EDITOR", "MODERATOR"].includes(user.role)) {
    redirect("/");
  }
  const navItems = [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "Titles", href: "/admin/titles", icon: Film },
    { label: "Images", href: "/admin/images", icon: Image },
    { label: "Where to Watch", href: "/admin/availability", icon: Tv },
    { label: "Banners & Promos", href: "/admin/banners", icon: Megaphone },
    { label: "Homepage Builder", href: "/admin/homepage", icon: FolderKanban },
    { label: "Landing Pages", href: "/admin/landing-pages", icon: FileText },
    { label: "Taxonomy", href: "/admin/taxonomy", icon: Tags },
    { label: "Suggestions Inbox", href: "/admin/suggestions", icon: Inbox },
    { label: "Moderation Queue", href: "/admin/moderation", icon: Flag },
    { label: "Metadata Imports", href: "/admin/imports", icon: RefreshCw },
    { label: "Site Settings", href: "/admin/settings", icon: Settings },
    ...(user.role === "OWNER"
      ? [{ label: "Staff & Permissions", href: "/admin/staff", icon: Users }]
      : []),
    { label: "Audit Log", href: "/admin/audit-log", icon: History },
  ];

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-[calc(100vh-4rem)] bg-bg">
      {/* Admin Sidebar */}
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-border bg-surface p-4 flex flex-col gap-6">
        <div className="flex items-center gap-2 px-2 py-1 text-xs font-semibold text-accent uppercase tracking-wider">
          <ShieldAlert className="w-4 h-4" />
          <span>Staff Control Center</span>
        </div>

        <nav className="flex flex-col gap-1 text-xs">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2.5 px-3 py-2 rounded-ctl text-muted hover:text-text hover:bg-surface-2 transition-colors font-medium"
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-4 border-t border-border/50 text-[11px] text-faint px-2">
          <p>RBAC Enforced</p>
          <p>Audit logging active</p>
        </div>
      </aside>

      {/* Admin Content Area */}
      <main className="flex-1 p-6 md:p-8 overflow-y-auto">{children}</main>
    </div>
  );
}
