import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import * as zod from "zod";
import { Navigate } from "react-router";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import api from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import useUserStore from "@/store/user";
import { dateAndTimeStringsToDate, formatDateTime } from "@/utils/date";
import { useSearchParams } from "react-router";
import { getLocalDateValue } from "@/utils/date";
import { TimeSlotMenuSelect, MenuSelectionType, menuSelectionValid } from "@/components/ui/slotMenuSelect";

const STAFF_ROLES = new Set(["EMPLOYEE", "WARDEN"]);

function hasTimeSlotOverlap(values, slots) {
  const { date, startTime, endTime } = values;

  if (!date || !startTime || !endTime) return false;

  const start = dateAndTimeStringsToDate(date, startTime).getTime();
  const end = dateAndTimeStringsToDate(date, endTime).getTime();

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return false;
  }

  return slots.some(
    (slot) =>
      new Date(slot.startDateTime).getTime() < end &&
      new Date(slot.endDateTime).getTime() > start
  );
}

function createCapacitySchema(slots) {
  const baseShape = {
    date: zod.iso.date("Choose a valid date."),
    startTime: zod.iso.time("Choose a valid start time."),
    endTime: zod.iso.time("Choose a valid end time."),
	menuSelection: zod.any()
  };

  const manualSchema = zod.object({
    ...baseShape,
    mode: zod.literal("manual"),
    tables: zod.array(
      zod.object({
        tableNumber: zod.coerce.number().int().positive("Enter a positive table number."),
        totalSeats: zod.coerce.number().int().positive("Enter a positive seat count."),
      })
    ).min(1, "Add at least one table."),
  });

  const copySchema = zod.object({
    ...baseShape,
    mode: zod.literal("copy"),
    tablesCopyFromTimeSlotId: zod.string().min(1, "Choose an existing slot to copy its table setup."),
  });

  return zod.discriminatedUnion("mode", [manualSchema, copySchema])
    .superRefine((values, context) => {
      const startTime = dateAndTimeStringsToDate(values.date, values.startTime).getTime();
      const endTime = dateAndTimeStringsToDate(values.date, values.endTime).getTime()

      if (!Number.isNaN(startTime) && startTime < Date.now()) {
        context.addIssue({ code: "custom", path: ["startTime"], message: "The start must be in the future." });
      }

      if (!Number.isNaN(startTime) && !Number.isNaN(endTime) && endTime <= startTime) {
        context.addIssue({ code: "custom", path: ["endTime"], message: "End must be after the start." });
      }

      if (values.mode === "manual") {
        const usedTableNumbers = new Set();
        values.tables.forEach((table, index) => {
          if (usedTableNumbers.has(table.tableNumber)) {
            context.addIssue({ code: "custom", path: ["tables", index, "tableNumber"], message: "Table numbers must be unique." });
          }
          usedTableNumbers.add(table.tableNumber);
        });
      } else if (values.mode === "copy") {
        const sourceExists = slots.some((slot) => String(slot.timeSlotId) === values.tablesCopyFromTimeSlotId);
        if (!sourceExists) {
          context.addIssue({ code: "custom", path: ["tablesCopyFromTimeSlotId"], message: "Choose an existing slot to copy its table setup." });
        }
      }

      if (!menuSelectionValid(values.menuSelection)) {
        context.addIssue({ 
          code: "custom", 
          path: ["menuSelection"], 
          message: "Please provide a valid menu." 
        });
      }
    });
}

function PageCapacity() {
  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get("date");
  const today = getLocalDateValue();

  const isValidFutureDate =
    typeof dateParam === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(dateParam) &&
    !Number.isNaN(new Date(dateParam).getTime()) &&
    dateParam >= today;

  const initialDate = isValidFutureDate ? dateParam : today;

  const user = useUserStore((state) => state.user);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState(false);
  const requestId = useRef(0);

  const loadSlots = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setSlotsLoading(true);
    setSlotsError(false);

    try {
      const response = await api.timeslots.getAll();
      if (currentRequest !== requestId.current) return;

      if (response?.success) {
        setSlots(response.data);
      } else {
        setSlotsError(true);
      }
    } catch {
      if (currentRequest === requestId.current) setSlotsError(true);
    } finally {
      if (currentRequest === requestId.current) setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSlots();
    return () => { requestId.current += 1; };
  }, [loadSlots]);

  const sortedSlots = useMemo(() => [...slots].sort(
    (a, b) => new Date(b.startDateTime).getTime() - new Date(a.startDateTime).getTime()
  ), [slots]);

  const formSchema = useMemo(() => createCapacitySchema(slots), [slots]);

  const form = useForm({
    resolver: zodResolver(formSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      date: initialDate,
      startTime: "",
      endTime: "",
      mode: "manual",
      tablesCopyFromTimeSlotId: "",
      tables: [{ tableNumber: "1", totalSeats: "" }],
	  menuSelection: {
        selectionType: MenuSelectionType.None,
        menuText: "",
        menuCopyFromSlotId: -1,
      },
    },
  });

  const { control, handleSubmit, setValue, clearErrors, reset, formState } = form;
  const mode = useWatch({ control, name: "mode" }) ?? "manual";
  const tablesValue = useWatch({ control, name: "tables" }) ?? [];
  const { fields, append, remove } = useFieldArray({ control, name: "tables" });
  const tableCapacity = tablesValue.reduce((sum, table) => sum + (Number(table.totalSeats) || 0), 0);

  const date = useWatch({ control, name: "date" });
  const startTime = useWatch({ control, name: "startTime" });
  const endTime = useWatch({ control, name: "endTime" });

  const hasOverlap = hasTimeSlotOverlap(
    { date, startTime, endTime },
    slots
  );

  if (!user) return <Navigate to="/auth/login" replace />;
  if (!STAFF_ROLES.has(user.role)) return <Navigate to="/" replace />;

  async function handleCreateSlot(values) {
    if (hasTimeSlotOverlap(values, slots)) return;

	const menuData = values.menuSelection;

	let body = {
      startDateTime: dateAndTimeStringsToDate(values.date, values.startTime).toISOString(),
      endDateTime: dateAndTimeStringsToDate(values.date, values.endTime).toISOString(),
      ...(values.mode === "copy"
        ? { tablesCopyFromTimeSlotId: Number(values.tablesCopyFromTimeSlotId) }
        : { tables: values.tables }),
    };

	// define menu field
	if (menuData.selectionType == MenuSelectionType.Text)
		body.menuText = menuData.menuText;
	else if (menuData.selectionType == MenuSelectionType.CopyFromSlot)
		body.menuCopyFromTimeSlotId = menuData.menuCopyFromSlotId;
	else
		body.menuText = "";

	console.log(body);

    const response = await api.timeslots.create(body);

    if (response?.success) {
      toast.success("Time slot capacity saved.");

      reset({
        ...form.getValues(),
        date: "",
        startTime: "",
        endTime: "",
      });

      await loadSlots();
    }
  }

  return (
    <section className="mx-auto max-w-3xl py-8">
      <Card className="border-white/70 bg-card/95 shadow-xl shadow-black/5 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>New service slot</CardTitle>
          <CardDescription>
            Choose when the meal is served, then enter the tables or copy the setup of a previous slot.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(handleCreateSlot)}>
            <fieldset disabled={formState.isSubmitting} className="contents">
              <FieldGroup>
                <Controller
                  name="date"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="capacity-date">Date</FieldLabel>
                      <Input {...field} id="capacity-date" type="date"
                        aria-invalid={fieldState.invalid} />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Controller
                    name="startTime"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="capacity-start-time">From</FieldLabel>
                        <Input {...field} id="capacity-start-time" type="time" step="60"
                          aria-invalid={fieldState.invalid} />
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                      </Field>
                    )}
                  />
                  <Controller
                    name="endTime"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="capacity-end-time">To</FieldLabel>
                        <Input {...field} id="capacity-end-time" type="time" step="60"
                          aria-invalid={fieldState.invalid} />
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                      </Field>
                    )}
                  />
                </div>
                {hasOverlap && (
                  <div className="text-center">
                    <FieldError>
                      An existing slot overlaps the selected time range.
                    </FieldError>
                  </div>
                )}

                <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
                  <div>
                    <p className="font-medium">Table setup</p>
                    <p className="mt-1 text-sm text-muted-foreground">Create a new set or copy one from a previous slot.</p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button type="button" variant={mode === "manual" ? "default" : "outline"} className="justify-start"
                      onClick={() => {
                        setValue("mode", "manual", { shouldDirty: true });
                        clearErrors(["tables", "tablesCopyFromTimeSlotId"]);
                      }}>
                      Enter tables
                    </Button>
                    <Button type="button" variant={mode === "copy" ? "default" : "outline"} className="justify-start"
                      onClick={() => {
                        setValue("mode", "copy", { shouldDirty: true });
                        clearErrors("tables");
                      }}>
                      Copy a setup
                    </Button>
                  </div>

                  {mode === "manual" ? (
                    <div className="space-y-3">
                      {fields.map((table, index) => (
                        <div key={table.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3 rounded-lg border bg-background p-3">
                          <Controller
                            name={`tables.${index}.tableNumber`}
                            control={control}
                            render={({ field, fieldState }) => (
                              <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={`table-number-${table.id}`}>Table number</FieldLabel>
                                <Input {...field} id={`table-number-${table.id}`} type="number" min="1" step="1" inputMode="numeric"
                                  placeholder={`${index + 1}`} aria-invalid={fieldState.invalid} />
                                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                              </Field>
                            )}
                          />
                          <Controller
                            name={`tables.${index}.totalSeats`}
                            control={control}
                            render={({ field, fieldState }) => (
                              <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={`table-seats-${table.id}`}>Seats</FieldLabel>
                                <Input {...field} id={`table-seats-${table.id}`} type="number" min="1" step="1" inputMode="numeric"
                                  placeholder="e.g. 4" aria-invalid={fieldState.invalid} />
                                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                              </Field>
                            )}
                          />
                          <Button type="button" variant="ghost" size="icon"
                            disabled={fields.length === 1} onClick={() => remove(index)}>
                            <Trash2 className="text-muted-foreground" />
                          </Button>
                        </div>
                      ))}
                      {(formState.errors.tables?.message || formState.errors.tables?.root?.message) && (
                        <FieldError>{formState.errors.tables.message || formState.errors.tables.root.message}</FieldError>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <Button type="button" variant="outline" onClick={() => append({
                          tableNumber: String(Math.max(0, ...tablesValue.map((t) => Number(t.tableNumber) || 0)) + 1),
                          totalSeats: ""
                        })}>
                          <Plus />Add table
                        </Button>
                        <p className="text-sm text-muted-foreground">
                          {fields.length} {fields.length === 1 ? "table" : "tables"} · {tableCapacity} {tableCapacity === 1 ? "seat" : "seats"} total
                        </p>
                      </div>
                    </div>
                  ) : (
                    <Controller
                      name="tablesCopyFromTimeSlotId"
                      control={control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel htmlFor="copy-slot">Copy tables from</FieldLabel>
                          <select {...field} id="copy-slot"
                            disabled={slotsLoading || slotsError || sortedSlots.length === 0}
                            aria-invalid={fieldState.invalid}
                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50">
                            <option value="">Choose a previous slot</option>
                            {sortedSlots.map((slot) => (
                              <option key={slot.timeSlotId} value={slot.timeSlotId}>
                                {formatDateTime(slot.startDateTime)} – {formatDateTime(slot.endDateTime)}
                              </option>
                            ))}
                          </select>
                          {slotsLoading && <p className="text-sm text-muted-foreground">Loading slots…</p>}
                          {slotsError && (
                            <div className="flex flex-wrap items-center gap-3">
                              <p className="text-sm text-destructive">Existing slots could not be loaded.</p>
                              <Button type="button" variant="outline" size="sm" onClick={loadSlots}>Try again</Button>
                            </div>
                          )}
                          {!slotsLoading && !slotsError && sortedSlots.length === 0 && (
                            <p className="text-sm text-muted-foreground">Create a slot with tables first; you can reuse its setup later.</p>
                          )}
                          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                      )}
                    />
                  )}
                </div>
					<div className="space-y-3 rounded-xl border bg-muted/30 p-4">
					<p className="font-medium">Menu Selection</p>
					
					<Controller
						name="menuSelection"
						control={control}
						render={({ field, fieldState }) => (
							<>
						<div className="space-y-2">
							<TimeSlotMenuSelect 
							initialMenu={field.value?.menuText || ""} 
							onChange={field.onChange} 
							/>
							{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
						</div>
						{/* <pre className="mt-4 text-sm">{JSON.stringify(field.value, null, 2)}</pre> */}
						</>
						)}
					/>
				</div>

                <Button type="submit" size="lg" className="w-full rounded-xl" disabled={formState.isSubmitting || slotsLoading}>
                  {formState.isSubmitting ? "Saving slot…" : "Save slot capacity"}
                </Button>
              </FieldGroup>
            </fieldset>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

export default PageCapacity;