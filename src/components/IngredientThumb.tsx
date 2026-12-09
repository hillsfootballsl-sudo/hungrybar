"use client";
import { useEffect, useState } from "react";
import { thumbLater, type ThumbKind } from "@/lib/pizzaPaint";

/** Realistic little picture of a topping (sauce dollop, cheese pile, pepperoni slices…) */
export function IngredientThumb({ visual, name, className }: { visual: string; name: string; className?: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    const t: ThumbKind = visual === "sauce" ? { kind: "sauce", name } : visual === "cheese" ? { kind: "cheese", name } : { kind: "piece", visual, name };
    thumbLater(t, (u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [visual, name]);
  return src ? <img src={src} alt="" className={className} /> : <span className={`block rounded-full bg-char-100 ${className ?? ""}`} />;
}
