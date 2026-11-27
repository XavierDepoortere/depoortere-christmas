import Link from "next/link";

export default function BackLink() {
  return (
    <Link
      href="/demo"
      className="fixed top-3 left-3 z-50 rounded-full bg-black/40 px-3 py-1.5 text-sm text-white backdrop-blur-sm"
      style={{ top: "max(0.75rem, env(safe-area-inset-top))" }}
    >
      ← démos
    </Link>
  );
}
