"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

interface Props {
  className?: string;
  style?: React.CSSProperties;
}

export function LogoutButton({ className, style }: Props) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <button onClick={handleLogout} className={className} style={style}>
      Déconnexion
    </button>
  );
}
