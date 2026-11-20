"use client";

import Link from "next/link";
import { useTheme } from "@/context/ThemeContext";

export default function Logo({ light = false }: { light?: boolean }) {
  const { theme } = useTheme();
  const logo =
    light || theme === "dark" ? "klicky-logo-dark" : "klicky-logo-light";

  return (
    <Link
      href="/"
      className={`brand-mark ${light ? "brand-mark-light" : ""}`}
      aria-label="Klicky home"
    >
      <img
        className="brand-logo-image"
        src={`/assets/${logo}.webp`}
        alt="Klicky"
      />
    </Link>
  );
}
