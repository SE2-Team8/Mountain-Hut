import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, X } from "lucide-react";
import { toast } from "sonner";
import api from "@/api";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card";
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
import { formatWeekDate, getWeekRange } from "@/utils/date";
import { Checkbox } from "./checkbox";
import { Label } from "./label";

// everithing in UTC
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const dateKey = (date) => new Date(date).toISOString().slice(0, 10);

function addDays(date, days) {
    const d = new Date(date);
    d.setUTCDate(d.getUTCDate() + days);
    return d;
}

function startOfMonth(date) {
    const d = new Date(date);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

function addMonths(monthStart, months) {
    return new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + months, 1));
}

// the monday of every week that has at least on day in the month
function getMonthWeeks(monthStart) {
    const lastDay = addDays(addMonths(monthStart, 1), -1);
    const weeks = [];
    for (let week = getWeekRange(monthStart)[0]; week <= lastDay; week = addDays(week, 7)) weeks.push(week);
    return weeks;
}

function formatWeek(weekStart) {
    return `${formatWeekDate(weekStart)} - ${formatWeekDate(addDays(weekStart, 6))}`;
}

const formatMonth = (monthStart) => 
    new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC"}).format(monthStart);

const isPastWeek = (weekStart) => weekStart.getTime() < Date.now();

function getWeekContent(info) {
    if (!info) return "unknown";
    if (info.hasReservations) return "reserved";
    if (info.hasTimeslots) return "scheduled";
    return "empty";
}

const CONTENT_STYLE = {
    unknown: "bg-background opacity-60",
    empty: "bg-background",
    scheduled: "border-amber-400 bg-amber-200 text-amber-950 dark:border-amber-600 dark:bg-amber-800/50 dark:text-amber-50",
    reserved: "border-red-300 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-900/40 dark:text-red-100",
};

const CONTENT_HOVER = {
    empty: "hover:bg-muted",
    scheduled: "hover:bg-amber-300 dark:hover:bg-amber-700/60",
};

const SELECTED_STYLE = "border-primary bg-primary text-primary-foreground hover:bg-primary/90";
const SOURCE_STYLE = "ring-2 ring-primary ring-offset-2 ring-offset-background";
const PAST_STYLE = "opacity-45";

const CONTENT_LABEL = {
    unknown: "loading",
    empty: "no time slots",
    scheduled: "has time slots",
    reserved: "has reservations",
};

function getWeekLabel(content, isSource, isPast) {
    if (isSource) return `the week being copied, ${CONTENT_LABEL[content]}`;
    if (isPast) return `${CONTENT_LABEL[content]}, already started so it cannot be changed`;
    if (content === "scheduled") return "has time slots, they will be replaced";
    if (content === "reserved") return "has reservations, it cannot be replaced";
    return CONTENT_LABEL[content];
}

const LEGEND = [
    { style: CONTENT_STYLE.empty, label: "No time slots" },
    { style: CONTENT_STYLE.scheduled, label: "Has time slots (will be replaced)" },
    { style: CONTENT_STYLE.reserved, label: "Has reservations (cannot be replaced)" },
    { style: SELECTED_STYLE, label: "Selected" },
    { style: cn(CONTENT_STYLE.empty, SOURCE_STYLE), label: "Week being copied" },
    { style: cn(CONTENT_STYLE.empty, PAST_STYLE), label: "Already started (cannot be selected)" },
];

function CopyWeekSchedule({ sourceWeekStart, onClose, onCopied }) {
    const sourceKey = dateKey(sourceWeekStart);
    const [month, setMonth] = useState(() => startOfMonth(addDays(sourceWeekStart, 7)));
    const [weeksInfo, setWeeksInfo] = useState({});
    const [loadError, setLoadError] = useState(false);
    const [reloadCount, setReloadCount] = useState(0);
    const [selected, setSelected] = useState({});
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [copyMenus, setCopyMenus] = useState(false);
    const cardRef = useRef(null);

    const weeks = getMonthWeeks(month);
    const firstAllowedMonth = startOfMonth(new Date());
    const selectedWeeks = Object.values(selected).sort((a, b) => a.weekStart - b.weekStart);
    const replacedCount = selectedWeeks.filter((w) => w.hasTimeslots).length;

    useEffect(() => {
        cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, []);

    const monthKey = dateKey(month);
    useEffect(() => {
        let active = true;
        const monthWeeks = getMonthWeeks(new Date(monthKey));
        const fromDate = monthWeeks[0];
        const toDate = addDays(monthWeeks[monthWeeks.length - 1], 6);

        api.timeslots.getWeeklySchedule({ fromDate: fromDate.toISOString(), toDate: toDate.toISOString() })
            .then((response) => {
                if (!active) return;
                if (response?.success && Array.isArray(response.data)) {
                    setLoadError(false);
                    setWeeksInfo((previous) => {
                        const next = { ...previous };
                        response.data.forEach((week) => { next[dateKey(week.weekStartDate)] = week; });
                        return next;
                    });
                } else {
                    setLoadError(true);
                }
            });

        return () => { active = false; };
    }, [monthKey, reloadCount]);

    const reloadWeeksInfo = useCallback(() => {
        setWeeksInfo({});
        setReloadCount((count) => count + 1);
    }, []);

    function toggleWeek(weekStart, info) {
        const key = dateKey(weekStart);
        setSelected((previous) => {
            const next = { ...previous };
            if (next[key]) delete next[key];
            else next[key] = { weekStart, hasTimeslots: Boolean(info?.hasTimeslots) };
            return next;
        });
    }

    function removeWeek(key) {
        setSelected((previous) => {
            const next = { ...previous };
            delete next[key];
            return next;
        });
    }

    async function handleCopy(event) {
        // keep the dialog open until the request has finished
        event.preventDefault();
        setSubmitting(true);

        const response = await api.timeslots.copySchedule({
            fromDate: sourceWeekStart.toISOString(),
            toDates: selectedWeeks.map((w) => w.weekStart.toISOString()),
			copyMenus,
        });

        setSubmitting(false);
        setConfirmOpen(false);

        if (response?.success) {
            toast.success(`Schedule copied into ${selectedWeeks.length} ${selectedWeeks.length === 1 ? "week" : "weeks"}.`);
            setSelected({});
            reloadWeeksInfo();
            onCopied?.();
        } else if (response?.response?.status === 409) {
            // someone booked in one of the weeks in the meantime: show the new state
            reloadWeeksInfo();
            setSelected({});
        }
    }

    return (
        <Card ref={cardRef} className="mt-6 scroll-mt-20 border-white/70 bg-card/95 shadow-xl shadow-black/5 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div className="space-y-1.5">
                    <CardTitle className="text-xl">Copy schedule</CardTitle>
                    <CardDescription className="text-base">
                        Copying the week of{" "}
                        <span className="font-semibold text-foreground">{formatWeek(sourceWeekStart)}</span>.
                        Choose the weeks to paste it into: their current time slots will be replaced.
                    </CardDescription>
                </div>
                <Button variant="ghost" size="icon" aria-label="Close copy schedule" onClick={onClose}>
                    <X className="size-4" />
                </Button>
            </CardHeader>

            <CardContent className="space-y-6">
                <div className="mx-auto max-w-md space-y-3">
                    <div className="flex items-center justify-between">
                        <Button variant="outline" size="icon" aria-label="Previous month"
                            disabled={month <= firstAllowedMonth}
                            onClick={() => setMonth((m) => addMonths(m, -1))}>
                            <ChevronLeft className="size-4" />
                        </Button>
                        <span className="text-base font-semibold">{formatMonth(month)}</span>
                        <Button variant="outline" size="icon" aria-label="Next month"
                            onClick={() => setMonth((m) => addMonths(m, 1))}>
                            <ChevronRight className="size-4" />
                        </Button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 px-1 text-center text-xs font-semibold uppercase text-muted-foreground">
                        {DAY_NAMES.map((day) => <span key={day}>{day}</span>)}
                    </div>

                    <div className="space-y-1">
                        {weeks.map((weekStart) => {
                            const key = dateKey(weekStart);
                            const info = weeksInfo[key];
                            const content = getWeekContent(info);
                            const isSource = key === sourceKey;
                            const isPast = isPastWeek(weekStart);
                            const isSelected = Boolean(selected[key]);
                            const selectable = !isSource && !isPast && (content === "scheduled" || content === "empty");
                            const label = getWeekLabel(content, isSource, isPast);

                            return (
                                <button
                                    key={key}
                                    type="button"
                                    disabled={!selectable}
                                    aria-pressed={selectable ? isSelected : undefined}
                                    aria-label={`Week of ${formatWeek(weekStart)}: ${label}`}
                                    title={label}
                                    onClick={() => toggleWeek(weekStart, info)}
                                    className={cn(
                                        "grid w-full grid-cols-7 gap-1 rounded-lg border p-1 text-sm transition-colors",
                                        "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                                        isSelected ? SELECTED_STYLE : CONTENT_STYLE[content],
                                        selectable && !isSelected && CONTENT_HOVER[content],
                                        !selectable && "cursor-not-allowed",
                                        isSource && SOURCE_STYLE,
                                        isPast && !isSource && PAST_STYLE
                                    )}
                                >
                                    {DAY_NAMES.map((_, index) => {
                                        const day = addDays(weekStart, index);
                                        const inMonth = day.getUTCMonth() === month.getUTCMonth();
                                        return (
                                            <span key={index} className={cn("py-1.5 font-medium", !inMonth && "opacity-50")}>
                                                {day.getUTCDate()}
                                            </span>
                                        );
                                    })}
                                </button>
                            );
                        })}
                    </div>

                    {loadError && (
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <p className="text-sm text-destructive">The weeks could not be loaded.</p>
                            <Button variant="outline" size="sm" onClick={reloadWeeksInfo}>Try again</Button>
                        </div>
                    )}

                    <ul className="grid gap-2 pt-2 text-sm text-muted-foreground sm:grid-cols-2">
                        {LEGEND.map(({ style, label }) => (
                            <li key={label} className="flex items-center gap-2">
                                <span className={cn("size-4 shrink-0 rounded border", style)} aria-hidden="true" />
                                {label}
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="space-y-2 rounded-xl border bg-muted/30 p-4">
                    <p className="font-medium">
                        Selected weeks{selectedWeeks.length > 0 && ` (${selectedWeeks.length})`}
                    </p>
                    {selectedWeeks.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No week selected yet: click a week in the calendar.</p>
                    ) : (
                        <ul className="space-y-1">
                            {selectedWeeks.map(({ weekStart, hasTimeslots }) => {
                                const key = dateKey(weekStart);
                                return (
                                    <li key={key} className="flex items-center justify-between gap-3 rounded-lg border border-l-4 border-primary/25 border-l-primary bg-card px-3 py-2 shadow-sm">
                                        <span className="text-sm font-medium text-foreground">
                                            {formatWeek(weekStart)}
                                            {hasTimeslots && (
                                                <span className="ml-2 rounded-md bg-amber-200 px-1.5 py-0.5 text-xs font-medium text-amber-950 dark:bg-amber-800/60 dark:text-amber-50">current slots will be replaced</span>
                                            )}
                                        </span>
                                        <Button variant="ghost" size="icon" aria-label={`Remove week of ${formatWeek(weekStart)}`}
                                            onClick={() => removeWeek(key)}>
                                            <X className="size-4" />
                                        </Button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-4">
                    <Checkbox id="copy-menus" checked={copyMenus} className="mt-0.5"
                        onCheckedChange={(checked) => setCopyMenus(checked === true)} />
                    <div className="space-y-1">
                        <Label htmlFor="copy-menus" className="font-medium">Copy the menus too</Label>
                        <p className="text-sm text-muted-foreground">
                            Each copied time slot gets the menu of the slot it comes from.
                            If unchecked, the copied slots have no menu.
                        </p>
                    </div>
                </div>

                <Button size="lg" className="w-full rounded-xl" disabled={selectedWeeks.length === 0}
                    onClick={() => setConfirmOpen(true)}>
                    <Copy />Copy schedule
                </Button>
            </CardContent>

            <AlertDialog open={confirmOpen} onOpenChange={(open) => { if (!submitting) setConfirmOpen(open); }}>
                <AlertDialogContent className="sm:max-w-lg">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-xl">Copy the schedule?</AlertDialogTitle>
                        <AlertDialogDescription className="text-base">
                            The time slots and tables{copyMenus && ", with their menus,"} of the week of {formatWeek(sourceWeekStart)} will be copied into{" "}
                            {selectedWeeks.length} {selectedWeeks.length === 1 ? "week" : "weeks"}.
                            {replacedCount > 0 && ` The existing time slots of ${replacedCount} of them will be deleted and replaced.`}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-6 text-sm">
                        {selectedWeeks.map(({ weekStart }) => <li key={dateKey(weekStart)}>{formatWeek(weekStart)}</li>)}
                    </ul>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={submitting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction disabled={submitting} onClick={handleCopy}>
                            {submitting ? "Copying…" : "Confirm"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Card>
    );
}

export default CopyWeekSchedule;