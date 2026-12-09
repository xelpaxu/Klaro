"use client";

import { useEffect, useRef } from "react";
import { prepareGaze } from "@/features/landing/kwago-gaze";
import styles from "./landing.module.css";

const width = 922;
const height = 680;
const rim = 535;
const artworkWidth = 720;
const artworkLeft = (width - artworkWidth) / 2;
const frameRows = [[171, 312], [410, 616], [663, 906], [978, 1214]];
const columns = 4;
const frameCount = frameRows.length * columns;
const frameTime = 1000 / 24;
const topInset = 38;

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function entranceFrame(sheet: HTMLImageElement, frame: number) {
  const [top, bottom] = frameRows[Math.floor(frame / columns)];
  const column = frame % columns;
  const left = Math.round(column * sheet.width / columns);
  const right = Math.round((column + 1) * sheet.width / columns);
  const frameHeight = bottom - top;
  const grip = Math.max(0, frame - 3) * 4;
  const drawHeight = Math.min(frameHeight * 2.75, rim + grip - topInset);
  return {
    crop: [left, top, right - left, frameHeight] as [number, number, number, number],
    y: rim + grip - drawHeight,
    height: drawHeight,
  };
}

export default function KwagoMascot() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let disposed = false;
    let detach: (() => void) | undefined;
    Promise.all([
      loadImage("/peeking-sprite.png"),
      loadImage("/eye-sprite.png"),
    ]).then(([peek, gaze]) => {
      if (disposed) return;
      const rest = entranceFrame(peek, frameCount - 1);
      const eyes = prepareGaze(peek, gaze, rest.crop);
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const start = performance.now();
      const entranceDuration = frameCount * frameTime + 110;
      const offsets = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
      let last = start;
      let scheduled = 0;
      let targetX = 0;
      let targetY = 0;

      function repaint() {
        if (!scheduled) scheduled = requestAnimationFrame(draw);
      }

      function draw(now: number) {
        scheduled = 0;
        const elapsed = Math.max(0, now - start);
        const dt = Math.max(0, Math.min(50, now - last));
        const ease = motion.matches ? 1 : 1 - Math.exp(-dt / 100);
        last = now;
        ctx!.clearRect(0, 0, width, height);

        if (!motion.matches && elapsed < entranceDuration) {
          const frame = Math.min(frameCount - 1, Math.floor(elapsed / frameTime));
          const pose = entranceFrame(peek, frame);
          ctx!.drawImage(peek, ...pose.crop, artworkLeft, pose.y, artworkWidth, pose.height);
          repaint();
          return;
        }

        const targets = eyes.targets(targetX, targetY);
        let moving = false;
        for (const [i, offset] of offsets.entries()) {
          const dx = targets[i].x - offset.x;
          const dy = targets[i].y - offset.y;
          offset.x += dx * ease;
          offset.y += dy * ease;
          if (Math.abs(dx) + Math.abs(dy) > 0.02) moving = true;
        }
        eyes.draw(ctx!, artworkLeft, rest.y, artworkWidth, rest.height, offsets);
        if (!motion.matches && moving) repaint();
      }

      function track(event: PointerEvent) {
        if (motion.matches) return;
        const rect = canvas!.getBoundingClientRect();
        const dx = (event.clientX - rect.left - rect.width * 0.51) / (rect.width * 0.42);
        const dy = (event.clientY - rect.top - rect.height * 0.53) / (rect.height * 0.42);
        const norm = Math.max(1, Math.hypot(dx, dy));
        targetX = dx / norm;
        targetY = dy / norm;
        repaint();
      }

      function center() {
        targetX = 0;
        targetY = 0;
        repaint();
      }

      window.addEventListener("pointermove", track, { passive: true });
      window.addEventListener("pointercancel", center);
      window.addEventListener("blur", center);
      document.documentElement.addEventListener("pointerleave", center);
      motion.addEventListener("change", center);
      repaint();
      detach = () => {
        cancelAnimationFrame(scheduled);
        window.removeEventListener("pointermove", track);
        window.removeEventListener("pointercancel", center);
        window.removeEventListener("blur", center);
        document.documentElement.removeEventListener("pointerleave", center);
        motion.removeEventListener("change", center);
      };
    }).catch(() => {
      // The composer stays usable if the decorative artwork can't be loaded.
    });

    return () => {
      disposed = true;
      detach?.();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.composerMascot} width={width} height={height} aria-hidden="true" />;
}
