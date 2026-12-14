import { useMemo, useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import * as zod from "zod";
import { Link, Navigate, useNavigate } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, Clock, MapPin, Plus, Trash2 } from "lucide-react";
import api from "@/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel, MandatoryLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import useUserStore from "@/store/user";
import { getLocalDateValue } from "@/utils/date";
import { POPULAR_HIKES, formatDuration } from "@/utils/hikes";

const MAX_PASSAGE_POINTS = 10;

// hikes happen at real local times: read date and time in the browser's time zone
const toLocalDate = (date, time) => new Date(`${date}T${time}`);

const toLocalTimeValue = (date) =>
    `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

const hikeSchema = zod.object({
    mode: zod.enum(["manual", "popular"]),
    popularId: zod.string(),
    destination: zod.string(),
    route: zod.string(),
    passagePoints: zod.array(zod.object({ value: zod.string() })),
    departureDate: zod.iso.date("Choose a valid date."),
    departureTime: zod.iso.time("Choose a valid time."),
    returnDate: zod.iso.date("Choose a valid date."),
    returnTime: zod.iso.time("Choose a valid time."),
}).superRefine((values, context) => {
    if (values.mode === "popular") {
        if (!POPULAR_HIKES.some((hike) => hike.id === values.popularId)) {
            context.addIssue({ code: "custom", path: ["popularId"], message: "Choose one of the popular hikes." });
        }
    } else {
        if (!values.destination.trim()) {
            context.addIssue({ code: "custom", path: ["destination"], message: "Enter the destination." });
        }
        if (!values.route.trim()) {
            context.addIssue({ code: "custom", path: ["route"], message: "Describe the route." });
        }
    }

    const start = toLocalDate(values.departureDate, values.departureTime).getTime();
    const end = toLocalDate(values.returnDate, values.returnTime).getTime();
    if (!Number.isNaN(start) && start <= Date.now()) {
        context.addIssue({ code: "custom", path: ["departureTime"], message: "The departure must be in the future." });
    }
    if (!Number.isNaN(start) && !Number.isNaN(end) && end <= start) {
        context.addIssue({ code: "custom", path: ["returnTime"], message: "The return must be after the departure." });
    }
});

function toRequestBody(values) {
    const source = values.mode === "popular"
        ? POPULAR_HIKES.find((hike) => hike.id === values.popularId)
        : {
            destination: values.destination.trim(),
            route: values.route.trim(),
            passagePoints: values.passagePoints.map((point) => point.value.trim()).filter(Boolean),
        };

    return {
        destination: source.destination,
        route: source.route,
        passagePoints: source.passagePoints,
        plannedStartDateTime: toLocalDate(values.departureDate, values.departureTime).toISOString(),
        expectedReturnDateTime: toLocalDate(values.returnDate, values.returnTime).toISOString(),
    };
}

function DateTimeFields({ control, legend, dateName, timeName, idPrefix }) {
    return (
        <fieldset className="space-y-3">
            <legend className="mb-3 font-medium">{legend}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
                <Controller
                    name={dateName}
                    control={control}
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <MandatoryLabel htmlFor={`${idPrefix}-date`}>Date</MandatoryLabel>
                            <Input {...field} id={`${idPrefix}-date`} type="date" aria-invalid={fieldState.invalid} />
                            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                    )}
                />
                <Controller
                    name={timeName}
                    control={control}
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <MandatoryLabel htmlFor={`${idPrefix}-time`}>Time</MandatoryLabel>
                            <Input {...field} id={`${idPrefix}-time`} type="time" step="60" aria-invalid={fieldState.invalid} />
                            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                    )}
                />
            </div>
        </fieldset>
    );
}

function PopularHikePicker({ value, onChange, error }) {
    return (
        <div className="space-y-2">
            <div role="radiogroup" aria-label="Popular hikes" className="grid gap-3 sm:grid-cols-2">
                {POPULAR_HIKES.map((hike) => {
                    const selected = value === hike.id;
                    return (
                        <button
                            key={hike.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => onChange(hike.id)}
                            className={cn(
                                "flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors outline-none",
                                "focus-visible:ring-3 focus-visible:ring-ring/50",
                                selected
                                    ? "border-emerald-400 bg-emerald-100 dark:border-emerald-600 dark:bg-emerald-900/40"
                                    : "bg-background hover:bg-muted"
                            )}
                        >
                            <span className="font-semibold">{hike.destination}</span>
                            <span className="text-sm text-muted-foreground">{hike.route}</span>
                            <span className="flex items-start gap-1.5 text-sm">
                                <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                                {hike.passagePoints.join(" → ")}
                            </span>
                            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                                {formatDuration(hike.durationMinutes)}
                            </span>
                        </button>
                    );
                })}
            </div>
            {error && <FieldError errors={[error]} />}
        </div>
    );
}

function PageCreateHike() {
    const user = useUserStore((state) => state.user);
    const navigate = useNavigate();
    const today = useMemo(() => getLocalDateValue(), []);

    const form = useForm({
        resolver: zodResolver(hikeSchema),
        mode: "onSubmit",
        reValidateMode: "onChange",
        defaultValues: {
            mode: "manual",
            popularId: "",
            destination: "",
            route: "",
            passagePoints: [],
            departureDate: today,
            departureTime: "",
            returnDate: today,
            returnTime: "",
        },
    });

    const { control, handleSubmit, setValue, clearErrors, setError, formState } = form;
    const mode = useWatch({ control, name: "mode" });
    const { fields, append, remove } = useFieldArray({ control, name: "passagePoints" });
    const popularId = useWatch({ control, name: "popularId" });
    const departureDate = useWatch({ control, name: "departureDate" });
    const departureTime = useWatch({ control, name: "departureTime" });
    const selectedPopular = mode === "popular" ? POPULAR_HIKES.find((hike) => hike.id === popularId) : undefined;
    const isSubmitted = formState.isSubmitted;

    // with a popular hike, fill in the expected return from the departure and the estimated duration.
    useEffect(() => {
        if (!selectedPopular || !departureDate || !departureTime) return;
        const start = toLocalDate(departureDate, departureTime);
        if (Number.isNaN(start.getTime())) return;

        const end = new Date(start.getTime() + selectedPopular.durationMinutes * 60 * 1000);
        const options = { shouldDirty: true, shouldValidate: isSubmitted };
        setValue("returnDate", getLocalDateValue(end), options);
        setValue("returnTime", toLocalTimeValue(end), options);
    }, [selectedPopular, departureDate, departureTime, setValue, isSubmitted]);

    if (!user) return <Navigate to="/auth/login" replace />;
    if (user.role !== "HIKER") return <Navigate to="/" replace />;

    function switchMode(nextMode) {
        setValue("mode", nextMode, { shouldDirty: true });
        clearErrors(["popularId", "destination", "route"]);
    }

    async function handleCreate(values) {
        const response = await api.hikes.create(toRequestBody(values));

        if (response?.success) {
            toast.success("Hike registered. Have a good hike!");
            navigate("/hikes", { viewTransition: true });
        } else if (response?.response?.status === 409) {
            setError("root", { message: "You already have a hike registered in this period. Choose different times." });
        }
    }

    return (
        <section className="mx-auto max-w-3xl space-y-4 py-8">
            <Button variant="ghost" asChild className="w-auto">
                <Link to="/hikes" viewTransition><ArrowLeft />My hikes</Link>
            </Button>

            <Card className="border-white/70 bg-card/95 shadow-xl shadow-black/5 backdrop-blur-sm">
                <CardHeader>
                    <CardTitle>Register a hike</CardTitle>
                    <CardDescription>
                        Tell the hut where you are going and when you expect to be back.
                        Hikes start and end at the hut.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit(handleCreate)} noValidate>
                        <fieldset disabled={formState.isSubmitting} className="contents">
                            <FieldGroup>
                                <div className="space-y-4 rounded-xl border bg-muted/30 p-4">
                                    <div>
                                        <p className="font-medium">The hike</p>
                                        <p className="mt-1 text-sm text-muted-foreground">Describe it yourself or pick a popular one.</p>
                                    </div>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        <Button type="button" variant={mode === "manual" ? "default" : "outline"}
                                            className="justify-start" aria-pressed={mode === "manual"}
                                            onClick={() => switchMode("manual")}>
                                            Enter it manually
                                        </Button>
                                        <Button type="button" variant={mode === "popular" ? "default" : "outline"}
                                            className="justify-start" aria-pressed={mode === "popular"}
                                            onClick={() => switchMode("popular")}>
                                            Pick a popular hike
                                        </Button>
                                    </div>

                                    {mode === "popular" ? (
                                        <Controller
                                            name="popularId"
                                            control={control}
                                            render={({ field, fieldState }) => (
                                                <PopularHikePicker value={field.value} onChange={field.onChange} error={fieldState.error} />
                                            )}
                                        />
                                    ) : (
                                        <div className="space-y-4">
                                            <Controller
                                                name="destination"
                                                control={control}
                                                render={({ field, fieldState }) => (
                                                    <Field data-invalid={fieldState.invalid}>
                                                        <MandatoryLabel htmlFor="hike-destination">Destination</MandatoryLabel>
                                                        <Input {...field} id="hike-destination" placeholder="e.g. Viso Mozzo"
                                                            aria-invalid={fieldState.invalid} />
                                                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                                                    </Field>
                                                )}
                                            />
                                            <Controller
                                                name="route"
                                                control={control}
                                                render={({ field, fieldState }) => (
                                                    <Field data-invalid={fieldState.invalid}>
                                                        <MandatoryLabel htmlFor="hike-route">Route</MandatoryLabel>
                                                        <Textarea {...field} id="hike-route" rows={3}
                                                            placeholder="e.g. via the Chiaretto lake"
                                                            aria-invalid={fieldState.invalid} />
                                                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                                                    </Field>
                                                )}
                                            />

                                            <div className="space-y-2">
                                                <p className="text-sm font-medium">Passage points</p>
                                                <p className="text-sm text-muted-foreground">Optional: the places you will pass through, in order.</p>
                                                {fields.map((point, index) => (
                                                    <Controller
                                                        key={point.id}
                                                        name={`passagePoints.${index}.value`}
                                                        control={control}
                                                        render={({ field }) => (
                                                            <div className="flex items-center gap-2">
                                                                <FieldLabel htmlFor={`passage-${point.id}`} className="sr-only">
                                                                    Passage point {index + 1}
                                                                </FieldLabel>
                                                                <span className="w-6 text-right text-sm text-muted-foreground" aria-hidden="true">{index + 1}.</span>
                                                                <Input {...field} id={`passage-${point.id}`} placeholder="e.g. Fiorenza Lake" />
                                                                <Button type="button" variant="ghost" size="icon"
                                                                    aria-label={`Remove passage point ${index + 1}`}
                                                                    onClick={() => remove(index)}>
                                                                    <Trash2 className="text-muted-foreground" />
                                                                </Button>
                                                            </div>
                                                        )}
                                                    />
                                                ))}
                                                <Button type="button" variant="outline" size="sm"
                                                    disabled={fields.length >= MAX_PASSAGE_POINTS}
                                                    onClick={() => append({ value: "" })}>
                                                    <Plus />Add passage point
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <DateTimeFields control={control} legend="Planned departure"
                                    dateName="departureDate" timeName="departureTime" idPrefix="departure" />
                                <div className="space-y-2">
                                    <DateTimeFields control={control} legend="Expected return"
                                        dateName="returnDate" timeName="returnTime" idPrefix="return" />
                                    {selectedPopular && (
                                        <p className="text-sm text-muted-foreground">
                                            Filled in from the estimated duration ({formatDuration(selectedPopular.durationMinutes)}).
                                            You can change it.
                                        </p>
                                    )}
                                </div>

                                {formState.errors.root && (
                                    <p className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
                                        {formState.errors.root.message}
                                    </p>
                                )}

                                <Button type="submit" size="lg" className="w-full rounded-xl" disabled={formState.isSubmitting}>
                                    {formState.isSubmitting ? "Registering…" : "Register hike"}
                                </Button>
                            </FieldGroup>
                        </fieldset>
                    </form>
                </CardContent>
            </Card>
        </section>
    );
}

export default PageCreateHike;