"use client";

import { usePathname } from "next/navigation";
import { domAnimation, LazyMotion, m, useReducedMotion } from "motion/react";

export default function PageMotion({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  return (
    <LazyMotion features={domAnimation} strict>
      <m.main
        key={pathname}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.28, ease: "easeOut" }}
      >
        {children}
      </m.main>
    </LazyMotion>
  );
}
