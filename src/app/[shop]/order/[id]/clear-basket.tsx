"use client";

import { useEffect } from "react";
import { useBasket } from "../../basket";

export function ClearBasket() {
  const { clear, ready } = useBasket();
  useEffect(() => {
    if (ready) clear();
  }, [ready, clear]);
  return null;
}
