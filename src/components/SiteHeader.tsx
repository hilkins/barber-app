import Link from "next/link";

interface Props {
  /** Where the logo links to. Defaults to "/" */
  logoHref?: string;
  /** Logo text. Defaults to "Quincy's" */
  logoText?: string;
  /** Tailwind text-size class for the logo. Defaults to "text-xl" */
  logoSize?: string;
  /** Optional Tailwind max-width class applied to the inner container */
  maxWidth?: string;
  /** Right-side nav content */
  children?: React.ReactNode;
}

export default function SiteHeader({
  logoHref = "/",
  logoText = "Quincy's",
  logoSize = "text-xl",
  maxWidth,
  children,
}: Props) {
  return (
    <header
      className="relative"
      style={{
        background: "var(--charcoal)",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <div
        className={`${maxWidth ? `${maxWidth} mx-auto` : ""} px-6 py-4 flex justify-between items-center`}
      >
        <Link
          href={logoHref}
          className={`font-serif font-light italic tracking-wide ${logoSize}`}
          style={{ color: "var(--gold)" }}
        >
          {logoText}
        </Link>
        {children && <nav className="flex items-center gap-5">{children}</nav>}
      </div>
    </header>
  );
}
