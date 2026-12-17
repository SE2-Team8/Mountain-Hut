import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { CalendarDays, ChevronRight, ChevronDown, CircleCheck, Mountain, Plus, X } from "lucide-react";
import { toast } from "sonner";
import api from "@/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import useUserStore from "@/store/user";
import { formatLocalDateTime } from "@/utils/date";
import { HikeStatus, getHikeStatus, sortHikesByStart } from "@/utils/hikes";

const STATUS_BADGE = {
  [HikeStatus.PLANNED]: { label: "Planned", className: "bg-muted text-muted-foreground" },
  [HikeStatus.ONGOING]: { label: "In progress", className: "bg-emerald-200 text-emerald-950 dark:bg-emerald-800/60 dark:text-emerald-50" },
  [HikeStatus.LATE]: { label: "Late", className: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-100" },
  [HikeStatus.RETURNED]: { label: "Returned", className: "bg-primary/10 text-primary" },
  [HikeStatus.CANCELLED]: { label: "Cancelled", className: "bg-destructive/10 text-destructive" },
}

const ACTIONS = {
  confirm: {
    title: "Confirm your safe return?",
    description: "The hut will know that you are back and will stop expecting you.",
    confirmLabel: "Confirm return",
    successMessage: "Safe return confirmed. Welcome back!",
    call: (hikeId) => api.hikes.close(hikeId),
  },
  cancel: {
    title: "Cancel this hike?",
    description: "The hut will no longer expect you on this hike. This cannot be undone.",
    confirmLabel: "Cancel hike",
    successMessage: "Hike cancelled.",
    call: (hikeId) => api.hikes.close(hikeId),
  },
}

function HikeDetail({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function HikeCard({ hike, now, expanded, onToggle, onAction }) {
  const status = getHikeStatus(hike, now);
  const badge = STATUS_BADGE[status];
  const detailsId = `hike-details-${hike.hikeId}`;
  const canConfirm = status === HikeStatus.ONGOING || status === HikeStatus.LATE;
  const canCancel = status === HikeStatus.PLANNED;

  return (
    <Card className={cn("gap-0 py-0", status === HikeStatus.LATE && "border-red-300 dark:border-red-800")}>
        <button
            type="button"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={onToggle}
            className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
            <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                    <p className={cn("truncate font-medium", status === HikeStatus.CANCELLED && "text-muted-foreground line-through")}>
                        {hike.destination}
                    </p>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", badge.className)}>
                        {badge.label}
                    </span>
                </div>
                <p className="text-sm text-muted-foreground">
                    {formatLocalDateTime(hike.plannedStartDateTime)} → {formatLocalDateTime(hike.expectedReturnDateTime)}
                </p>
            </div>
            <ChevronDown
                className={cn("size-5 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")}
                aria-hidden="true"
            />
        </button>

        {expanded && (
            <dl id={detailsId} className="grid gap-4 border-t px-6 py-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    <HikeDetail label="Route">{hike.route}</HikeDetail>
                </div>
                <div className="sm:col-span-2">
                    <HikeDetail label="Passage points">
                        {hike.passagePoints?.length > 0 ? (
                            <ol className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                                <li className="flex items-center gap-2">
                                    Mountain Hut<span className="text-muted-foreground" aria-hidden="true">→</span>
                                </li>
                                {hike.passagePoints.map((point, index) => (
                                    <li key={`${point}-${index}`} className="flex items-center gap-2">
                                        {index > 0 && <span className="text-muted-foreground" aria-hidden="true">→</span>}
                                        {point}
                                    </li>
                                ))}
                                <li className="flex items-center gap-2">
                                    <span className="text-muted-foreground" aria-hidden="true">→</span>Mountain Hut
                                </li>
                            </ol>
                        ) : (
                            <span className="text-muted-foreground">None</span>
                        )}
                    </HikeDetail>
                </div>
                <HikeDetail label="Planned departure">{formatLocalDateTime(hike.plannedStartDateTime)}</HikeDetail>
                <HikeDetail label="Expected return">{formatLocalDateTime(hike.expectedReturnDateTime)}</HikeDetail>
                {hike.actualReturnDateTime && (
                  <HikeDetail label={status === HikeStatus.CANCELLED ? "Cancelled at" : "Returned at"}>
                      {formatLocalDateTime(hike.actualReturnDateTime)}
                  </HikeDetail>
                )}
            </dl>
        )}

        {(canConfirm || canCancel) && (
            <CardContent className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-3">
                {status === HikeStatus.LATE ? (
                    <p className="text-sm font-medium text-red-700 dark:text-red-300" role="status">
                        You were expected back at {formatLocalDateTime(hike.expectedReturnDateTime)}.
                    </p>
                ) : <span />}
                {canConfirm ? (
                    <Button size="sm" onClick={() => onAction(hike, "confirm")}>
                        <CircleCheck />Confirm safe return
                    </Button>
                ) : (
                    <Button size="sm" variant="outline" onClick={() => onAction(hike, "cancel")}>
                        <X />Cancel hike
                    </Button>
                )}
            </CardContent>
        )}
    </Card>
  );
}

function PageHikes() {
  const user = useUserStore((state) => state.user);
  const [hikes, setHikes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [pending, setPending] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let active = true;
    api.hikes.getAll()
      .then((response) => {
        if (!active) return;
        if (response?.success && Array.isArray(response.data)) {
          setHikes(sortHikesByStart(response.data));
          setError(false);
        } else {
          setError(true);
        }
      })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadCount]);

  // keep the "late" badges up to date while the page stays open
  useEffect(() => {
    const nowMs = Date.now();
    const nextChange = hikes
        .filter((hike) => !hike.actualReturnDateTime)
        .flatMap((hike) => [new Date(hike.plannedStartDateTime).getTime(), new Date(hike.expectedReturnDateTime).getTime()])
        .filter((time) => time > nowMs)
        .reduce((min, time) => Math.min(min, time), Infinity);
    const delay = Math.min(nextChange - nowMs, 60 * 1000)
    const timer = setTimeout(() => setNow(new Date()), delay + 50);
    return () => clearTimeout(timer);
  }, [hikes, now]);

  if (!user) return <Navigate to="/auth/login" replace />;
  if (user.role !== "HIKER") return <Navigate to="/" replace />;

  async function handleConfirmAction(event) {
    // keep the dialog open until the request has finished
    event.preventDefault();
    const { hike, action } = pending;
    setSubmitting(true);
    const response = await ACTIONS[action].call(hike.hikeId);
    setSubmitting(false);
    setPending(null);

    if (response?.success) toast.success(ACTIONS[action].successMessage);
    setReloadCount((count) => count + 1);
  }

  const lateCount = hikes.filter((hike) => getHikeStatus(hike, now) === HikeStatus.LATE).length;
  const action = pending ? ACTIONS[pending.action] : null;

  return (
    <section className="mx-auto max-w-3xl space-y-6 py-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
                <h1 className="text-3xl font-semibold tracking-tight">My Hikes</h1>
                <p className="text-muted-foreground">Let the hut know where you are going and when you expect to be back.</p>
            </div>
            <Button asChild className="w-full sm:w-auto">
                <Link to="/hikes/new" viewTransition><Plus />Register a hike</Link>
            </Button>
        </header>

        {lateCount > 0 && (
            <p className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100" role="alert">
                {lateCount === 1 ? "One of your hikes is" : `${lateCount} of your hikes are`} past the expected return time.
                If you are back, please confirm your safe return.
            </p>
        )}

        {loading ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground" role="status">
                Loading your hikes…
            </p>
        ) : error ? (
            <p className="rounded-xl border border-destructive/20 bg-destructive/5 p-8 text-center text-destructive" role="alert">
                Your hikes could not be loaded. Please try again.
            </p>
        ) : hikes.length === 0 ? (
            <Card>
                <CardHeader className="items-center text-center">
                    <Mountain className="mb-2 size-8 text-muted-foreground" aria-hidden="true" />
                    <CardTitle>No hikes registered yet</CardTitle>
                    <CardDescription>Register your hike before leaving, so the hut knows when to expect you back.</CardDescription>
                </CardHeader>
                <CardContent className="flex justify-center">
                    <Button asChild>
                        <Link to="/hikes/new" viewTransition>Register a hike</Link>
                    </Button>
                </CardContent>
            </Card>
        ) : (
            <ul className="grid gap-3" aria-label="Your hikes">
                {hikes.map((hike) => (
                    <li key={hike.hikeId}>
                        <HikeCard
                            hike={hike}
                            now={now}
                            expanded={expandedId === hike.hikeId}
                            onToggle={() => setExpandedId((id) => (id === hike.hikeId ? null : hike.hikeId))}
                            onAction={(selected, actionName) => setPending({ hike: selected, action: actionName })}
                        />
                    </li>
                ))}
            </ul>
        )}

        <AlertDialog open={Boolean(pending)} onOpenChange={(open) => { if (!open && !submitting) setPending(null); }}>
            <AlertDialogContent className="sm:max-w-lg">
                {pending && (
                    <>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="text-xl">{action.title}</AlertDialogTitle>
                            <AlertDialogDescription className="text-base">
                                {pending.hike.destination}, {formatLocalDateTime(pending.hike.plannedStartDateTime)}.{"\n"}
                                {action.description}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={submitting}>Back</AlertDialogCancel>
                            <AlertDialogAction disabled={submitting} onClick={handleConfirmAction}>
                                {submitting ? "Saving…" : action.confirmLabel}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </>
                )}
            </AlertDialogContent>
        </AlertDialog>
    </section>
  );
}

export default PageHikes;
