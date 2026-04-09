import { requireAuth } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import PublicNav from "@/components/PublicNav";

export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();

  // Staff aren't clients — send them to their dashboard
  if (user.roles.includes("owner") || user.roles.includes("barber")) {
    redirect("/admin");
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <SiteHeader logoSize="text-2xl" maxWidth="max-w-5xl">
        <PublicNav isLoggedIn={true} isStaff={false} />
      </SiteHeader>
      <main className="max-w-5xl mx-auto px-6 py-10">{children}</main>
    </div>
  );
}
