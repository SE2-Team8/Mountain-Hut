import { useEffect, useState } from "react";

export default function useHikeClock(hikes) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const nowMs = now.getTime();
    const nextChange = hikes
        .filter((hike) => !hike.actualReturnDateTime)
        .flatMap((hike) => [new Date(hike.plannedStartDateTime).getTime(), new Date(hike.expectedReturnDateTime).getTime()])
        .filter((time) => time >= nowMs)
        .reduce((min, time) => Math.min(min, time), Infinity);
    const delay = Math.max(0, Math.min(nextChange, nowMs + 60000) - Date.now());
    const timer = setTimeout(() => setNow(new Date()), delay + 50);
    return () => clearTimeout(timer);
  }, [hikes, now]);

  return now;
}
