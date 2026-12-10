import { useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RichTextEditor } from "./RichTextEditor";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { CalendarDays } from "lucide-react";
import api from "@/api";
import { formatDateTime } from "@/utils/date";
import { stripHtml } from "@/utils/stripHtml";

export const MenuSelectionType = Object.freeze({
  Text: "TEXT",
  CopyFromSlot: "COPY",
  None: "NONE",
});

export const menuSelectionValid = (menuSelection) => (
	(menuSelection.selectionType === MenuSelectionType.None) ||
	(menuSelection.selectionType === MenuSelectionType.Text && stripHtml(menuSelection.menuText).trim().length > 0) ||
	(menuSelection.selectionType === MenuSelectionType.CopyFromSlot && menuSelection.menuCopyFromSlotId > 0)
);

export function TimeSlotMenuSelect({ initialMenu, onChange }) {
	const [selectedType, setSelectedType] = useState(initialMenu? MenuSelectionType.Text : MenuSelectionType.None);
	const [textString, setTextString] = useState(initialMenu ?? "");
	const [copyFromSlotId, setCopyFromSlotId] = useState(-1);

	const [date, setDate] = useState("");
	const [slots, setSlots] = useState([]);
	const [loadingSlots, setLoadingSlots] = useState(false);
	const [errorLoadingSlots, setErrorLoadingSlots] = useState(false);

	useEffect(() => {
		onChange?.({
			selectionType: selectedType,
			menuText: textString,
			menuCopyFromSlotId: copyFromSlotId,
		});
	}, [selectedType, textString, copyFromSlotId, onChange]);

	const handleDateChange = async (dateStr) => {
		console.log(dateStr);

		if (dateStr != date) {
			setCopyFromSlotId(-1);
		}
		setDate(dateStr);

		try {
			// formatted as ISO 8601
			const startOfDayUTC = `${dateStr}T00:00:00.000Z`;
			const endOfDayUTC = `${dateStr}T23:59:59.999Z`;

			if (Number.isNaN(new Date(startOfDayUTC).getTime())) {
				return;
			}

			setErrorLoadingSlots(false);
			setLoadingSlots(true);
			const response = await api.timeslots.getAll({
				from: startOfDayUTC,
				to: endOfDayUTC,
			});

			const sortedSlots = response.data.sort((a, b) => a.startDateTime.localeCompare(b.startDateTime));
			setSlots(sortedSlots);

			console.log("Slots:", response);
		}
		catch (error) {
			console.log(error);
			setErrorLoadingSlots(true);
		}
		finally {
			setLoadingSlots(false);
		}

	};

	const dateIsValid = date && !Number.isNaN(new Date(date).getTime());

  return (
    <div className="space-y-4">
      {/* <div className="space-y-3 rounded-xl border bg-muted/30 p-4"> */}
		<div className="">
		{/* <p className="font-medium">Menu Selection</p> */}
		<p className="mt-1 text-sm text-muted-foreground">Define a new menu if you want, or copy one from another slot.</p>
		</div>
			<div className="grid gap-2 sm:grid-cols-3">
				<Button type="button" variant={selectedType === MenuSelectionType.None ? "default" : "outline" } className="justify-start"
					onClick={() => {setSelectedType(MenuSelectionType.None);}}>
					No menu
				</Button>
				<Button type="button" variant={selectedType === MenuSelectionType.Text ? "default" : "outline" } className="justify-start"
					onClick={() => {setSelectedType(MenuSelectionType.Text);}}>
					Edit text
				</Button>
				<Button type="button" variant={selectedType === MenuSelectionType.CopyFromSlot ? "default" : "outline" } className="justify-start"
					onClick={() => {setSelectedType(MenuSelectionType.CopyFromSlot);}}>
					Copy from slot
				</Button>
				
			</div>

		{selectedType === MenuSelectionType.None && (
		<div className="flex w-full flex-col gap-2 pt-2">
			<Label htmlFor="menu-editor" className="text-sm text-muted-foreground">
			No menu will be associated with this time slot.
			</Label>
		</div>
		)}

      {selectedType === MenuSelectionType.Text && (
		<div className="flex w-full flex-col gap-2 pt-2">
			<Label htmlFor="menu-editor" className="text-sm text-foreground">
			Edit the menu text:
			</Label>
			
			<RichTextEditor 
			value={textString} 
			onChange={setTextString} 
			/>
		</div>
		)}

      {selectedType === MenuSelectionType.CopyFromSlot && (
		<div className="flex flex-col gap-4 pt-2">
			{/* Date Selector */}
			<Field>
			<FieldLabel htmlFor="availability-date">
				<CalendarDays aria-hidden="true" className="size-4" /> Select a slot date:
			</FieldLabel>
			<Input
				id="availability-date"
				type="date"
				value={date}
				onChange={(e) => {
				
				handleDateChange(e.target.value);
				}}
			/>
			</Field>

			{/* Available Slots */}
			<Field className="mt-2">
			<FieldLabel>Available slots</FieldLabel>

			{!dateIsValid ? (
				<p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
				Choose a valid date.
				</p>
			) : loadingSlots ? (
				<p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
				Loading available times...
				</p>
			) : errorLoadingSlots ? (
				<p className="rounded-xl border border-dashed p-4 text-center text-sm text-destructive">
				Could not load timeslots.
				</p>
			): slots.length === 0 ? (
				<p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
				No slots available on this date.
				</p>
			) : (
				<div className="grid gap-2 sm:grid-cols-2 mt-2">
				{slots.map((slot) => {
					const isSelected = copyFromSlotId === slot.timeSlotId;
					return (
					<Button
						key={slot.timeSlotId}
						type="button"
						variant={isSelected ? "default" : "outline"}
						className="h-auto min-h-14 justify-between px-4 py-2 text-left"
						onClick={() => {
						setCopyFromSlotId(slot.timeSlotId);
						}}
					>
						<span className="font-semibold">{formatDateTime(new Date(slot.startDateTime))}</span>
					</Button>
					);
				})}
				</div>
			)}
			</Field>
		</div>
		)}
    </div>
  );
}