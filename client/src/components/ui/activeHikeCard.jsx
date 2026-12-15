import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { formatLocalDateTime } from "@/utils/date";
import { HikeStatus, getHikeStatus, formatLateness } from "@/utils/hikes";

const STATUS_BADGE = {
  [HikeStatus.ONGOING]: { label: "In progress", className: "bg-emerald-200 text-emerald-950 dark:bg-emerald-800/60 dark:text-emerald-50" },
  [HikeStatus.LATE]: { label: "Late", className: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-100" },
}

function HikeDetail({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

export default function ActiveHikeCard({ hike, now, expanded, onToggle }) {
  const status = getHikeStatus(hike, now);
  const badge = STATUS_BADGE[status];
  const lateness = status === HikeStatus.LATE
    ? formatLateness(hike.expectedReturnDateTime, now)
    : null;
  const detailsId = `hike-details-${hike.hikeId}`;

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
                    <p className="wrap-anywhere font-medium">
                        {hike.hikerFullName}
                    </p>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", badge.className)}>
                        {lateness ? `${lateness} late` : badge.label}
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
            <dl id={detailsId} className="grid gap-4 border-t px-6 py-4 wrap-anywhere sm:grid-cols-2">
                <HikeDetail label="Hiker">{hike.hikerFullName}</HikeDetail>
                <HikeDetail label="Destination">{hike.destination}</HikeDetail>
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
                {lateness && <HikeDetail label="Lateness">{lateness}</HikeDetail>}
            </dl>
        )}
    </Card>
  );
}
