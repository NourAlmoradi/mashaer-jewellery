"use client";

import { useEffect, useState } from "react";
import type { Offer } from "@/lib/offers";

/** Counts down from the seconds the server gave, so a wrong device clock changes nothing. */
export function useSecondsLeft(offer: Offer | null): number {
  const [left, setLeft] = useState(offer?.secondsLeft ?? 0);
  useEffect(() => {
    if (offer?.state !== "open") return;
    const deadline = Date.now() + offer.secondsLeft * 1000;
    const tick = () => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [offer]);
  return left;
}
