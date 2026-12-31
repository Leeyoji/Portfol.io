import { useEffect, useState } from 'react';

const msToNextMinute = (d: Date) => 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 50;

/** The current time, refreshed on each minute boundary instead of every second. */
export const useMinuteClock = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        const t = new Date();
        setNow(t);
        schedule();
      }, msToNextMinute(new Date()));
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  return now;
};
