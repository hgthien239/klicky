import Link from "next/link";
export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand-mark ${light ? "brand-mark-light" : ""}`}
      aria-label="Klicky home"
    >
      <img
        className="brand-logo-image"
        src="/assets/klicky-mark.webp"
        alt="Klicky"
      />
    </Link>
  );
}
