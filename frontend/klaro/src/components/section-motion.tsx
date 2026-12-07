"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export default function SectionMotion({ children, className }: { children: ReactNode; className: string }) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const animation = gsap.matchMedia(root);
    animation.add("(prefers-reduced-motion: no-preference)", () => {
      const letters = root.current?.querySelectorAll("[data-wordmark]");
      if (letters?.length) {
        gsap.from(letters, {
          yPercent: 45, rotateX: -68, opacity: 0, stagger: 0.075, duration: 0.9, ease: "power3.out",
        });
      }
      const intro = root.current?.querySelectorAll("[data-intro]");
      if (intro?.length) {
        gsap.from(intro, { opacity: 0, y: 20, stagger: 0.10, duration: 0.75, ease: "power3.out" });
      }
      gsap.utils.toArray<HTMLElement>("[data-reveal]", root.current).forEach((section, index) => {
        gsap.from(section, {
          opacity: 0,
          y: 40,
          duration: 0.9,
          delay: 0.3 + (index % 2) * 0.15,
          ease: "power3.out",
          scrollTrigger: { trigger: section, start: "top 80%", once: true },
        });
      });
    });
    return () => animation.revert();
  }, []);

  return <div ref={root} className={className}>{children}</div>;
}
