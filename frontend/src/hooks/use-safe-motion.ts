import { useReducedMotion } from "motion/react";

export function useSafeMotion(fullY: number = 16) {
  const reduce = useReducedMotion();
  return {
    reduce: Boolean(reduce),
    initial: { opacity: 0, y: reduce ? 0 : fullY },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduce ? 0 : -fullY },
  };
}
