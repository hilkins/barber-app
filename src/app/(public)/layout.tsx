import { getUser } from "@/lib/auth/session";
import SiteHeader from "@/components/SiteHeader";
import PublicNav from "@/components/PublicNav";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  const isStaff =
    user?.roles.includes("owner") || user?.roles.includes("barber");

  return (
    <div>
      <SiteHeader logoSize="text-2xl" maxWidth="max-w-5xl">
        <PublicNav isLoggedIn={!!user} isStaff={!!isStaff} />
      </SiteHeader>
      {children}
    </div>
  );
}
