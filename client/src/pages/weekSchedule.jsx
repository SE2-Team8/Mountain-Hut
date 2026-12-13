import { useState, useEffect, useCallback, useRef } from "react";
import { Plus, ChevronLeft, ChevronRight, Copy, CalendarDays } from "lucide-react";
import api from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLocalDateValue, getWeekRange, formatWeekDate } from "@/utils/date";
import { Link } from "react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import CopyWeekSchedule from "@/components/ui/copyWeekSchedule";
import { TimeSlotMenuEditor } from "@/components/ui/slotMenuEditor";
import { toast } from "sonner";
import { MenuSelectionType } from "@/components/ui/slotMenuSelect";

function getWeekDays(weekStart) {
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(weekStart);
        d.setUTCDate(d.getUTCDate() + i);
        return d;
    });
};

function toUtcDateKey(date) {
    return new Date(date).toISOString().slice(0, 10);
};

function formatTime(date) {
    return new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "UTC",
    }).format(new Date(date));
};

function PageWeeklySchedule() {
    const [targetDay, setTargetDay] = useState(() => new Date());
    const targetWeek = getWeekRange(targetDay);
    const currentWeekStart = getWeekRange(new Date())[0];
    const isCurrentWeek = toUtcDateKey(targetWeek[0]) === toUtcDateKey(currentWeekStart);
    const [weekSlots, setWeekSlots] = useState([]);
    const [selectedSlot, setSelectedSlot] = useState(null);
    const [copyOpen, setCopyOpen] = useState(false);
    const dateInputRef = useRef(null);

    const fetchTimeSlots = useCallback(async (from, to, isCurrent = () => true) => {
        try {
            const response = await api.timeslots.getAll({
                from: from.toISOString(),
                to: to.toISOString(),
            });

            if (!isCurrent()) return;

            if (response?.success && Array.isArray(response.data)){
                setWeekSlots(response.data)
            } else {
                setWeekSlots([]);
            }
        } catch {
            if (isCurrent()) setWeekSlots([]);
        }
    }, []);

    useEffect(() => {
        let active = true;
        fetchTimeSlots(targetWeek[0], targetWeek[1], () => active);
        return () => { active = false; };
    }, [targetDay, fetchTimeSlots])

    const days = getWeekDays(targetWeek[0]);

    const todayKey = getLocalDateValue();

    const slotsByDay = weekSlots.reduce((acc, slot) => {
        const key = toUtcDateKey(slot.startDateTime);
        if (!acc[key]) acc[key] = [];
        acc[key].push(slot);
        return acc;
    }, {});

    return (
        <section className="mx-auto max-w-7xl py-8">
            <Card className="border-white/70 bg-card/95 shadow-xl shadow-black/5 backdrop-blur-sm">
                <CardContent className="py-4">
                    <div className="flex items-center justify-center gap-4">
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Previous week"
                            onClick={() => {
                                const d = new Date(targetDay);
                                d.setUTCDate(d.getUTCDate() - 7);
                                setTargetDay(d);
                            }}
                        >
                            <ChevronLeft className="size-4" />
                        </Button>

                        <div className="relative">
                            <Button
                                type="button"
                                variant="ghost"
                                className="gap-2 px-3 text-base font-semibold text-foreground sm:text-lg"
                                aria-label="Select week from calendar"
                                onClick={() => dateInputRef.current?.showPicker?.()}
                            >
                                <CalendarDays className="size-4 text-primary" aria-hidden="true" />
                                <span>
                                {formatWeekDate(targetWeek[0])}{" - "}{formatWeekDate(targetWeek[1])}
                                </span>
                            </Button>

                            <input
                                ref={dateInputRef}
                                type="date"
                                tabIndex={-1}
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 opacity-0"
                                value={toUtcDateKey(targetDay)}
                                onChange={(e) => {
                                if (!e.target.value) return;
                                setTargetDay(new Date(`${e.target.value}T00:00:00.000Z`));
                                }}
                            />
                        </div>

                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Next week"
                            onClick={() => {
                                const d = new Date(targetDay);
                                d.setUTCDate(d.getUTCDate() + 7);
                                setTargetDay(d);
                            }}
                        >
                            <ChevronRight className="size-4" />
                        </Button>

                        <Button
                            disabled={isCurrentWeek}
                            className="ml-2 text-base font-semibold"
                            onClick={() => setTargetDay(new Date())}
                        >
                            Today
                        </Button>
                    </div>

                    <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
                        {days.map((day) => {
                            const dayKey = toUtcDateKey(day);
                            const daySlots = (slotsByDay[dayKey] ?? []).sort(
                                (a, b) => new Date(a.startDateTime) - new Date(b.startDateTime)
                            );

                            const dayName = new Intl.DateTimeFormat("en-US", {
                                weekday: "short",
                                timeZone: "UTC",
                            }).format(day);

                            const dayNumber = new Intl.DateTimeFormat("en-US", {
                                day: "numeric",
                                month: "short",
                                timeZone: "UTC",
                            }).format(day);

                            return (
                                <div key={dayKey} className="flex min-h-64 flex-col rounded-xl border bg-background/60 p-3">
                                    {/* Column header */}
                                    <div className="mb-4 border-b pb-3 text-center">
                                        <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{dayName}</p>
                                        <p className="text-base font-bold">{dayNumber}</p>
                                    </div>

                                    {/* Time slots list for the day */}
                                    <div className="flex flex-1 flex-col gap-3">
                                        {
                                            daySlots.map((slot) => (
                                            <Button
                                                key={slot.timeSlotId}
                                                type="button"
                                                variant="outline"
                                                className="h-auto min-h-16 w-full justify-center py-4 text-sm font-semibold xl:text-base"
                                                onClick={() => setSelectedSlot(slot)}
                                            >
                                                {formatTime(slot.startDateTime)}{" - "}{formatTime(slot.endDateTime)}
                                            </Button>
                                            ))
                                        }

                                        {dayKey >= todayKey && (
                                            <div className="flex gap-3">
                                                <Button type="button" variant="outline" asChild>
                                                    <Link
                                                        to={`/capacity?${new URLSearchParams({ date: dayKey })}`}
                                                        viewTransition
                                                        aria-label={`Create time slot on ${dayKey}`}
                                                    >
                                                        <Plus />
                                                    </Link>
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>

            <div className="mt-6 flex flex-col items-center gap-2">
                <Button size="lg" className="w-auto px-6" variant={copyOpen ? "secondary" : "default"}
                    disabled={weekSlots.length === 0}
                    onClick={() => setCopyOpen((open) => !open)}>
                    <Copy />{copyOpen ? "Hide copy schedule" : "Copy this week's schedule"}
                </Button>
                {weekSlots.length === 0 && (
                    <p className="text-sm text-muted-foreground">There are no time slots to copy in this week.</p>
                )}
            </div>

            {copyOpen && weekSlots.length > 0 && (
                <CopyWeekSchedule
                    key={toUtcDateKey(targetWeek[0])}
                    sourceWeekStart={targetWeek[0]}
                    onClose={() => setCopyOpen(false)}
                />
            )}

            <AlertDialog
                open={Boolean(selectedSlot)}
                onOpenChange={(open) => {
                    if (!open) setSelectedSlot(null);
                }}
            >
                <AlertDialogContent className="!max-w-4xl">
                    {selectedSlot && (
                    <>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="text-2xl">Time slot details</AlertDialogTitle>
                            <AlertDialogDescription className="text-base">
                                {formatWeekDate(new Date(selectedSlot.startDateTime))}
                            </AlertDialogDescription>
                        </AlertDialogHeader>

                        <dl className="grid gap-4 py-2 sm:grid-cols-3">
                            <div>
                                <dt className="text-base text-foreground">Start time</dt>
                                <dd className="text-lg font-semibold text-muted-foreground">
                                {formatTime(selectedSlot.startDateTime)}
                                </dd>
                            </div>

                            <div>
                                <dt className="text-base text-foreground">End time</dt>
                                <dd className="text-lg font-semibold text-muted-foreground">
                                {formatTime(selectedSlot.endDateTime)}
                                </dd>
                            </div>

                            <div>
                                <dt className="text-base text-foreground">Free seats</dt>
                                <dd className="text-lg font-semibold text-muted-foreground">
                                {selectedSlot.freeSeats}
                                </dd>
                            </div>

                            {selectedSlot.totalSeats !== undefined && (
                                <div>
                                <dt className="text-base text-foreground">Total seats</dt>
                                <dd className="text-lg font-semibold text-muted-foreground">
                                    {selectedSlot.totalSeats}
                                </dd>
                                </div>
                            )}
							    <div className="sm:col-span-3">
									<TimeSlotMenuEditor 
										timeSlot={selectedSlot} 
										onMenuSaved={async (savedData) => {
											const currentMenu = selectedSlot.menu;
											try {
												// update the menu for this specific slot
												let slotStartTime = new Date(selectedSlot.startDateTime).toISOString();
												let body = {};
												if (savedData.selectionType == MenuSelectionType.Text)
													body.menuText = savedData.menuText;
												else if (savedData.selectionType == MenuSelectionType.CopyFromSlot)
													body.menuCopyFromTimeSlotId = savedData.menuCopyFromSlotId;
												else if (savedData.selectionType == MenuSelectionType.None)
													body.menuDeleted = true;
												
												const updateMenuRes = await api.timeslots.updateMenu(slotStartTime, body);
												
												if (updateMenuRes.success) {
													// refresh selected slot from server
													const timeslotRefreshRes = await api.timeslots.get(slotStartTime);
													const updatedSlot = timeslotRefreshRes.data; 

													// update the modal so the View Mode shows the new text instantly
													setSelectedSlot(updatedSlot);

													// update the weekSlots array so the main calendar is in sync
													setWeekSlots((prevSlots) => 
														prevSlots.map((slot) => 
															slot.timeSlotId === updatedSlot.timeSlotId ? updatedSlot : slot
														)
													);

													toast.success("Menu updated");
													return updatedSlot.menu ?? "";
												}
												else {
													return currentMenu;
												}
											} catch (error) {
												toast.error("Failed to update menu");
												return currentMenu;
											}
										}}
									/>
								</div>

                        </dl>

                        <AlertDialogFooter>
                            <AlertDialogAction className="text-base">Close</AlertDialogAction>
                        </AlertDialogFooter>
                    </>
                    )}
                </AlertDialogContent>
                </AlertDialog>
        </section>
    )
}

export default PageWeeklySchedule;