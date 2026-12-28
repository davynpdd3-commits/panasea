"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export function MotionCard({ children, className, index = 0 }: {
  children: ReactNode; className?: string; index?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div className={className}
      initial={reduced ? false : { opacity: 0, y: 9 }}
      animate={{ opacity: 1, y: 0, transition: { duration: .32, delay: Math.min(index, 6) * .045, ease: "easeOut" } }}
      whileHover={reduced ? undefined : { y: -2, transition: { duration: .16 } }}>
      {children}
    </motion.div>
  );
}
