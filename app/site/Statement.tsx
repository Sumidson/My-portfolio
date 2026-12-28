"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { statement } from "./content";

function Word({ w, p, a, b }: { w: string; p: MotionValue<number>; a: number; b: number }) {
  const opacity = useTransform(p, [a, b], [0.16, 1]);
  return (
    <motion.span style={{ opacity }}>
      {w}{" "}
    </motion.span>
  );
}

/** One big sentence that lights up word by word as you scroll past it. */
export default function Statement() {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.88", "end 0.5"] });
  const words = statement.split(" ");

  return (
    <p ref={ref} className="pf-statement">
      {reduced
        ? statement
        : words.map((w, n) => <Word key={n} w={w} p={scrollYProgress} a={n / words.length} b={(n + 1) / words.length} />)}
    </p>
  );
}
