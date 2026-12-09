import { useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RichTextEditor } from "./RichTextEditor";

export const MenuSelectionType = Object.freeze({
  Text: "TEXT",
  CopyFromSlot: "COPY",
  None: "NONE",
});

export function TimeSlotMenuSelect({ initialMenu, onChange }) {
	const [selectedType, setSelectedType] = useState(initialMenu? MenuSelectionType.Text : MenuSelectionType.None);
	const [textString, setTextString] = useState(initialMenu ?? "");
	const [copyFromSlotId, setCopyFromSlotId] = useState(-1);

	useEffect(() => {
		onChange?.({
			selectionType: selectedType,
			menuText: textString,
			menuCopyFromSlotId: copyFromSlotId,
		});
	}, [selectedType, textString, copyFromSlotId, onChange]);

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

		{/* Show only the extra input for the currently selected option */}
      {selectedType === MenuSelectionType.Text && (
		<div className="flex w-full flex-col gap-2 pt-2">
			<Label htmlFor="menu-editor" className="text-sm text-muted-foreground">
			Edit the menu text:
			</Label>
			
			<RichTextEditor 
			value={textString} 
			onChange={setTextString} 
			/>
		</div>
		)}

      {selectedType === MenuSelectionType.CopyFromSlot && (
        <div className="flex items-center gap-2 pl-1">
			{/* TODO */}
        </div>
      )}

	  {selectedType === MenuSelectionType.None && (
		<div className="flex w-full flex-col gap-2 pt-2">
			<Label htmlFor="menu-editor" className="text-sm text-muted-foreground">
			No menu will be associated with this slot.
			</Label>

		</div>
      )}
	</div>

      
    // </div>
  );
}