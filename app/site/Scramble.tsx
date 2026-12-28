"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/**
 * Decrypt effect: the text starts as random characters and each letter locks into place left to right.
 * It runs whenever `play` changes to a non-zero value (so a parent can trigger it on hover or on a role change).
 * Layout is reserved by an invisible copy of the real text, so the scrambled overlay never moves anything.
 */
export default function Scramble({ text, play, className }: { text: string; play: number; className?: string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(text);
  const raf = useRef(0);

  useEffect(() => {
    if (!play || reduced) return;
    const start = performance.now();
    const lock = [...text].map((_, i) => 140 + i * 42 + Math.random() * 240);
    let lastSwap = 0;
    const tick = (now: number) => {
      const el = now - start;
      let done = true;
      let out = "";
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === " " || el >= lock[i]) out += ch;
        else {
          done = false;
          out += CHARS[(Math.random() * CHARS.length) | 0];
        }
      }
      if (done) {
        setShown(text);
        return;
      }
      if (now - lastSwap > 45) {
        lastSwap = now;
        setShown(out);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf.current);
      setShown(text);
    };
  }, [play, text, reduced]);

  return (
    <span className={`pf-scr ${className ?? ""}`}>
      <span className="pf-scr__ghost">{text}</span>
      <span className="pf-scr__live" aria-hidden="true">
        {shown}
      </span>
    </span>
  );
}
