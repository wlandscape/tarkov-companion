import { useEffect, useState } from 'react';

export function useNow(every: number) {
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => tick(Date.now()), every);
    return () => window.clearInterval(timer);
  }, [every]);
  return now;
}
export const clock = (milliseconds: number) => {
  const s = Math.max(0, Math.ceil(milliseconds / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
