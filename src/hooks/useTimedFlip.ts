import { useCallback, useEffect, useRef, useState } from 'react';
export const WORD_FLIP_MS = 1500;
export function useTimedFlip(duration = WORD_FLIP_MS) {
  const [flipped, setFlipped] = useState<Set<string>>(new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const reset = useCallback(() => {
    timers.current.forEach(clearTimeout); timers.current.clear(); setFlipped(new Set());
  }, []);
  useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current.clear(); }, []);
  const flip = useCallback((key: string) => {
    clearTimeout(timers.current.get(key));
    setFlipped(old => new Set(old).add(key));
    timers.current.set(key, setTimeout(() => {
      setFlipped(old => { const next = new Set(old); next.delete(key); return next; });
      timers.current.delete(key);
    }, duration));
  }, [duration]);
  return { flipped, flip, reset };
}
