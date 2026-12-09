"use client";

import { useEffect, useRef } from "react";

export type VisualTheme = "editorial" | "minimal" | "dark";

interface ThemeBackdropProps {
  theme: VisualTheme;
}

interface ThemeArtPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  glowColor: string;
  glowX: number;
  glowY: number;
  moonCore?: string;
  moonHalo?: string;
  moonX?: number;
  moonY?: number;
  moonRadius?: number;
  farHill: string;
  midHill: string;
  pagodaColor: string;
  branchDark: string;
  branchMid: string;
  blossomDeep: string;
  blossomMid: string;
  blossomLight: string;
  petalFill: string;
}

const ART_PALETTES: Record<VisualTheme, ThemeArtPalette> = {
  editorial: {
    skyTop: "#DCE8F2",
    skyMid: "#EBF2F7",
    skyBottom: "#F6F9FC",
    glowColor: "rgba(255, 255, 255, 0.85)",
    glowX: 0.72,
    glowY: 0.16,
    farHill: "rgba(176, 198, 218, 0.34)",
    midHill: "rgba(143, 172, 198, 0.28)",
    pagodaColor: "rgba(116, 148, 178, 0.26)",
    branchDark: "#3E3238",
    branchMid: "#5D4B52",
    blossomDeep: "rgba(226, 134, 158, 0.42)",
    blossomMid: "rgba(244, 176, 194, 0.48)",
    blossomLight: "rgba(255, 224, 232, 0.62)",
    petalFill: "rgba(244, 168, 188, 0.72)",
  },
  dark: {
    skyTop: "#130F0E",
    skyMid: "#241915",
    skyBottom: "#382218",
    glowColor: "rgba(232, 134, 72, 0.30)",
    glowX: 0.56,
    glowY: 0.32,
    moonCore: "rgba(255, 228, 196, 0.42)",
    moonHalo: "rgba(244, 168, 108, 0.14)",
    moonX: 0.56,
    moonY: 0.24,
    moonRadius: 56,
    farHill: "rgba(52, 34, 26, 0.68)",
    midHill: "rgba(34, 22, 18, 0.84)",
    pagodaColor: "rgba(24, 16, 14, 0.86)",
    branchDark: "#160E0C",
    branchMid: "#2F1C17",
    blossomDeep: "rgba(198, 78, 56, 0.48)",
    blossomMid: "rgba(238, 122, 88, 0.54)",
    blossomLight: "rgba(255, 186, 154, 0.52)",
    petalFill: "rgba(242, 132, 98, 0.74)",
  },
  minimal: {
    skyTop: "#F6EFE9",
    skyMid: "#FAF5F0",
    skyBottom: "#FDFBF9",
    glowColor: "rgba(255, 244, 236, 0.9)",
    glowX: 0.76,
    glowY: 0.15,
    farHill: "rgba(222, 204, 192, 0.30)",
    midHill: "rgba(206, 184, 170, 0.24)",
    pagodaColor: "rgba(186, 162, 148, 0.22)",
    branchDark: "#4B3836",
    branchMid: "#6D534F",
    blossomDeep: "rgba(224, 132, 128, 0.36)",
    blossomMid: "rgba(244, 178, 172, 0.44)",
    blossomLight: "rgba(255, 226, 222, 0.60)",
    petalFill: "rgba(238, 164, 158, 0.68)",
  },
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawPagodaSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  scale: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;

  ctx.fillRect(-1.5, -135, 3, 24);

  const tiers = [
    { y: -112, w: 34, h: 10 },
    { y: -88, w: 46, h: 12 },
    { y: -62, w: 58, h: 13 },
    { y: -34, w: 72, h: 15 },
  ];

  tiers.forEach((t, i) => {
    if (i < tiers.length - 1) {
      ctx.fillRect(-t.w * 0.32, t.y + 4, t.w * 0.64, 22);
    } else {
      ctx.fillRect(-t.w * 0.34, t.y + 4, t.w * 0.68, 34);
    }

    ctx.beginPath();
    ctx.moveTo(-t.w * 0.62, t.y + 4);
    ctx.quadraticCurveTo(-t.w * 0.25, t.y + 2, 0, t.y - t.h * 0.5);
    ctx.quadraticCurveTo(t.w * 0.25, t.y + 2, t.w * 0.62, t.y + 4);
    ctx.quadraticCurveTo(t.w * 0.28, t.y + t.h * 0.75, 0, t.y + t.h * 0.65);
    ctx.quadraticCurveTo(-t.w * 0.28, t.y + t.h * 0.75, -t.w * 0.62, t.y + 4);
    ctx.closePath();
    ctx.fill();
  });

  ctx.restore();
}

function drawBlossomCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  palette: ThemeArtPalette,
  rand: () => number
) {
  const wash = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, radius);
  wash.addColorStop(0, palette.blossomMid);
  wash.addColorStop(0.65, palette.blossomDeep);
  wash.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  const count = Math.floor(5 + rand() * 5);
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * radius * 0.65;
    const bx = cx + Math.cos(angle) * dist;
    const by = cy + Math.sin(angle) * dist;
    const petalR = 3.5 + rand() * 4.5;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = rand() > 0.45 ? palette.blossomLight : palette.blossomMid;

    for (let p = 0; p < 5; p++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(
        0,
        -petalR * 0.65,
        petalR * 0.42,
        petalR * 0.72,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBranchSystem(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  angle: number,
  length: number,
  thickness: number,
  depth: number,
  palette: ThemeArtPalette,
  rand: () => number
) {
  if (depth <= 0 || length < 10) return;

  const endX = startX + Math.cos(angle) * length;
  const endY = startY + Math.sin(angle) * length;
  const ctrlX = (startX + endX) * 0.5 + (rand() - 0.5) * length * 0.24;
  const ctrlY = (startY + endY) * 0.5 + (rand() - 0.5) * length * 0.24;

  ctx.strokeStyle = depth > 3 ? palette.branchDark : palette.branchMid;
  ctx.lineWidth = thickness;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
  ctx.stroke();

  if (depth <= 4) {
    drawBlossomCluster(ctx, endX, endY, 20 + rand() * 26, palette, rand);
  }

  const branches = depth > 4 ? 2 : rand() > 0.35 ? 2 : 1;
  for (let b = 0; b < branches; b++) {
    const spread = (b === 0 ? -1 : 1) * (0.24 + rand() * 0.28);
    drawBranchSystem(
      ctx,
      endX,
      endY,
      angle + spread,
      length * (0.72 + rand() * 0.14),
      Math.max(1, thickness * 0.66),
      depth - 1,
      palette,
      rand
    );
  }
}

export function ThemeBackdrop({ theme }: ThemeBackdropProps) {
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const petalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = staticCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function paintScene() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const palette = ART_PALETTES[theme];
      const rand = seededRandom(
        theme === "editorial" ? 104729 : theme === "dark" ? 224737 : 350377
      );

      // 1. Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, palette.skyTop);
      sky.addColorStop(0.55, palette.skyMid);
      sky.addColorStop(1, palette.skyBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 2. Atmospheric glow
      const gx = w * palette.glowX;
      const gy = h * palette.glowY;
      const glowR = Math.max(w, h) * 0.3;
      const glow = ctx.createRadialGradient(gx, gy, 8, gx, gy, glowR);
      glow.addColorStop(0, palette.glowColor);
      glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // 3. Twilight moon (Dark theme)
      if (
        palette.moonCore &&
        palette.moonHalo &&
        palette.moonX !== undefined &&
        palette.moonY !== undefined &&
        palette.moonRadius !== undefined
      ) {
        const mx = w * palette.moonX;
        const my = h * palette.moonY;
        const mr = palette.moonRadius;

        const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 2.8);
        halo.addColorStop(0, palette.moonHalo);
        halo.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette.moonCore;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Distant misty ridge
      ctx.fillStyle = palette.farHill;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.56);
      ctx.bezierCurveTo(
        w * 0.22,
        h * 0.44,
        w * 0.42,
        h * 0.62,
        w * 0.68,
        h * 0.52
      );
      ctx.bezierCurveTo(
        w * 0.84,
        h * 0.46,
        w * 0.94,
        h * 0.54,
        w,
        h * 0.5
      );
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // 5. Midground ridge + pagoda silhouette on left
      ctx.fillStyle = palette.midHill;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.66);
      ctx.bezierCurveTo(
        w * 0.18,
        h * 0.58,
        w * 0.36,
        h * 0.72,
        w * 0.58,
        h * 0.68
      );
      ctx.bezierCurveTo(
        w * 0.8,
        h * 0.64,
        w * 0.92,
        h * 0.72,
        w,
        h * 0.68
      );
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      drawPagodaSilhouette(
        ctx,
        Math.max(130, w * 0.13),
        h * 0.63,
        0.92,
        palette.pagodaColor
      );

      // 6. Right-side sweeping cherry-blossom branches
      drawBranchSystem(
        ctx,
        w + 12,
        h * 0.26,
        Math.PI * 0.88,
        Math.min(220, w * 0.19),
        11.5,
        6,
        palette,
        rand
      );
      drawBranchSystem(
        ctx,
        w + 8,
        h * 0.08,
        Math.PI * 0.78,
        Math.min(170, w * 0.14),
        8.5,
        5,
        palette,
        rand
      );

      // 7. Bottom-left framing branch
      drawBranchSystem(
        ctx,
        -10,
        h * 0.86,
        -Math.PI * 0.18,
        Math.min(150, w * 0.13),
        8,
        5,
        palette,
        rand
      );
    }

    paintScene();
    window.addEventListener("resize", paintScene);
    return () => window.removeEventListener("resize", paintScene);
  }, [theme]);

  useEffect(() => {
    const canvas = petalCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reducedMotion) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const palette = ART_PALETTES[theme];
    const petals = Array.from({ length: 18 }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      size: 3 + (i % 4) * 1.2,
      speedY: 0.00045 + (i % 5) * 0.00012,
      driftAmp: 0.012 + (i % 3) * 0.006,
      phase: i * 0.8,
      rot: i * 0.5,
      rotSpeed: 0.012 + (i % 3) * 0.005,
    }));

    let rafId = 0;

    function renderPetals(now: number) {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== Math.floor(w * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = palette.petalFill;
      for (const p of petals) {
        p.y += p.speedY;
        if (p.y > 1.04) {
          p.y = -0.04;
          p.x = 0.45 + ((p.x * 1.7) % 0.55);
        }
        p.rot += p.rotSpeed;

        const px = (p.x + Math.sin(now * 0.001 + p.phase) * p.driftAmp) * w;
        const py = p.y * h;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(renderPetals);
    }

    rafId = window.requestAnimationFrame(renderPetals);
    return () => window.cancelAnimationFrame(rafId);
  }, [theme]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <canvas ref={staticCanvasRef} className="h-full w-full" />
      <canvas ref={petalCanvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}