"use client";

import { useEffect } from "react";

// Content remains visible by default, including when scripts or motion are disabled.
export function RevealSections() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -5% 0px" });
    document.querySelectorAll(".section-head, .hero-facts, .turn-col, .thread-grid, .thread-map, .how-steps > li, .ledger, .proof-figures, .close-line")
      .forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return null;
}
