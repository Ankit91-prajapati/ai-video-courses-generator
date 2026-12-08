import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="VidCourse home">
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect x="1" y="1" width="26" height="26" rx="7" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
        <path d="M11 9.5v9l7.5-4.5L11 9.5Z" fill="var(--primary)" />
        <path d="M5 22.5h18" stroke="var(--track-slides)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="font-heading text-lg font-semibold tracking-tight">VidCourse</span>
    </Link>
  );
}
