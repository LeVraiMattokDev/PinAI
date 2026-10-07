"use client";

import { useEffect, useRef } from "react";

/**
 * Un fond de pixels qui scintillent depuis le centre quand on survole ou
 * qu'on atteint au clavier la carte qui le contient, et s'effacent quand on
 * la quitte.
 *
 * Adapté de PixelCard (React Bits) : le canevas et la classe Pixel sont
 * repris tels quels, mais le composant se pose dans une carte existante au
 * lieu d'en être une. Il écoute son parent, qui doit être positionné.
 * Mouvement réduit : les pixels apparaissent sans scintiller.
 */

class Pixel {
  width: number;
  height: number;
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  color: string;
  speed: number;
  size: number;
  sizeStep: number;
  minSize: number;
  maxSizeInteger: number;
  maxSize: number;
  delay: number;
  counter: number;
  counterStep: number;
  isIdle: boolean;
  isReverse: boolean;
  isShimmer: boolean;

  constructor(
    canvas: HTMLCanvasElement,
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    color: string,
    speed: number,
    delay: number
  ) {
    this.width = canvas.width;
    this.height = canvas.height;
    this.ctx = context;
    this.x = x;
    this.y = y;
    this.color = color;
    this.speed = this.getRandomValue(0.1, 0.9) * speed;
    this.size = 0;
    this.sizeStep = Math.random() * 0.4;
    this.minSize = 0.5;
    this.maxSizeInteger = 2;
    this.maxSize = this.getRandomValue(this.minSize, this.maxSizeInteger);
    this.delay = delay;
    this.counter = 0;
    this.counterStep = Math.random() * 4 + (this.width + this.height) * 0.01;
    this.isIdle = false;
    this.isReverse = false;
    this.isShimmer = false;
  }

  getRandomValue(min: number, max: number) {
    return Math.random() * (max - min) + min;
  }

  draw() {
    const centerOffset = this.maxSizeInteger * 0.5 - this.size * 0.5;
    this.ctx.fillStyle = this.color;
    this.ctx.fillRect(this.x + centerOffset, this.y + centerOffset, this.size, this.size);
  }

  appear() {
    this.isIdle = false;
    if (this.counter <= this.delay) {
      this.counter += this.counterStep;
      return;
    }
    if (this.size >= this.maxSize) {
      this.isShimmer = true;
    }
    if (this.isShimmer) {
      this.shimmer();
    } else {
      this.size += this.sizeStep;
    }
    this.draw();
  }

  disappear() {
    this.isShimmer = false;
    this.counter = 0;
    if (this.size <= 0) {
      this.isIdle = true;
      return;
    } else {
      this.size -= 0.1;
    }
    this.draw();
  }

  shimmer() {
    if (this.size >= this.maxSize) {
      this.isReverse = true;
    } else if (this.size <= this.minSize) {
      this.isReverse = false;
    }
    if (this.isReverse) {
      this.size -= this.speed;
    } else {
      this.size += this.speed;
    }
  }
}


export function FondPixels({ couleurs, ecart = 6, vitesse = 30 }: { couleurs: string[]; ecart?: number; vitesse?: number }) {
  const toile = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = toile.current;
    const hote = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !hote || !ctx) return;
    const sobre = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const v = sobre ? 0 : Math.min(100, Math.max(0, vitesse)) * 0.001;
    let pixels: Pixel[] = [];
    let image: number | null = null;
    let avant = performance.now();

    const preparer = () => {
      const r = hote.getBoundingClientRect();
      canvas.width = Math.floor(r.width);
      canvas.height = Math.floor(r.height);
      pixels = [];
      for (let x = 0; x < canvas.width; x += ecart) {
        for (let y = 0; y < canvas.height; y += ecart) {
          const d = Math.hypot(x - canvas.width / 2, y - canvas.height / 2);
          pixels.push(new Pixel(canvas, ctx, x, y, couleurs[Math.floor(Math.random() * couleurs.length)], v, sobre ? 0 : d));
        }
      }
    };
    const animer = (geste: "appear" | "disappear") => {
      if (image !== null) cancelAnimationFrame(image);
      const tour = () => {
        image = requestAnimationFrame(tour);
        const maintenant = performance.now();
        if (maintenant - avant < 1000 / 60) return;
        avant = maintenant;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let repos = true;
        for (const p of pixels) {
          p[geste]();
          if (!p.isIdle) repos = false;
        }
        if (repos && image !== null) cancelAnimationFrame(image);
      };
      image = requestAnimationFrame(tour);
    };
    const entre = () => animer("appear");
    const sort = () => animer("disappear");
    const focusEntre = (e: FocusEvent) => {
      if (!hote.contains(e.relatedTarget as Node | null)) entre();
    };
    const focusSort = (e: FocusEvent) => {
      if (!hote.contains(e.relatedTarget as Node | null)) sort();
    };
    preparer();
    const obs = new ResizeObserver(preparer);
    obs.observe(hote);
    hote.addEventListener("mouseenter", entre);
    hote.addEventListener("mouseleave", sort);
    hote.addEventListener("focusin", focusEntre);
    hote.addEventListener("focusout", focusSort);
    return () => {
      obs.disconnect();
      if (image !== null) cancelAnimationFrame(image);
      hote.removeEventListener("mouseenter", entre);
      hote.removeEventListener("mouseleave", sort);
      hote.removeEventListener("focusin", focusEntre);
      hote.removeEventListener("focusout", focusSort);
    };
  }, [couleurs, ecart, vitesse]);

  return <canvas ref={toile} aria-hidden style={{ position: "absolute", inset: 0, display: "block", pointerEvents: "none", opacity: 0.55 }} />;
}
