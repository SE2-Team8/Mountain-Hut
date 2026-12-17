import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import api from "@/api";
import ActiveHikeCard from "@/components/ui/activeHikeCard";
import useHikeClock from "@/hooks/useHikeClock";
import useUserStore from "@/store/user";
import { groupActiveHikes } from "@/utils/hikes";

function ActiveHikeList({ title, hikes, emptyMessage, now, expandedId, onToggle }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title} ({hikes.length})</h2>
      {hikes.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          {emptyMessage}
        </p>
      ) : (
        <ul className="grid gap-3" aria-label={title}>
          {hikes.map((hike) => (
            <li key={hike.hikeId}>
              <ActiveHikeCard
                hike={hike}
                now={now}
                expanded={expandedId === hike.hikeId}
                onToggle={() => onToggle(hike.hikeId)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PageActiveHikes() {
  const user = useUserStore((state) => state.user);
  const isStaff = user?.role === "EMPLOYEE" || user?.role === "WARDEN";
  const [hikes, setHikes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const now = useHikeClock(hikes);

  useEffect(() => {
    if (!isStaff) return;
    let active = true;
    let timer;

    async function loadHikes() {
      const response = await api.hikes.getActive();
      if (!active) return;
      if (response?.success && Array.isArray(response.data)) {
        setHikes(response.data);
        setError(false);
      } else {
        setError(true);
      }
      setLoading(false);
      // Pick up new departures and confirmed returns while staff monitor the page.
      timer = setTimeout(loadHikes, 60000);
    }

    void loadHikes();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isStaff]);

  if (!user) return <Navigate to="/auth/login" replace />;
  if (!isStaff) return <Navigate to="/" replace />;

  const { late, ongoing } = groupActiveHikes(hikes, now);
  function toggleHike(hikeId) {
    setExpandedId((id) => id === hikeId ? null : hikeId);
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6 py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Active hikes</h1>
        <p className="text-muted-foreground">Select a hiker to see their route and expected return.</p>
      </header>

      {loading ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground" role="status">
          Loading active hikes…
        </p>
      ) : error ? (
        <p className="rounded-xl border border-destructive/20 bg-destructive/5 p-8 text-center text-destructive" role="alert">
          Active hikes could not be loaded. Retrying in one minute.
        </p>
      ) : (
        <>
          <ActiveHikeList title="Late" emptyMessage="No hikers are overdue." hikes={late}
            now={now} expandedId={expandedId} onToggle={toggleHike} />
          <ActiveHikeList title="In progress" emptyMessage="No hikes in progress." hikes={ongoing}
            now={now} expandedId={expandedId} onToggle={toggleHike} />
        </>
      )}
    </section>
  );
}

export default PageActiveHikes;
