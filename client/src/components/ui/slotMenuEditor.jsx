import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Pencil, Check, X, Loader2 } from "lucide-react";
import { TimeSlotMenuSelect, MenuSelectionType, menuSelectionValid } from "./slotMenuSelect";

export function TimeSlotMenuEditor({ timeSlot, onMenuSaved }) {
	const [isEditing, setIsEditing] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	// store the draft data here
	const [draftData, setDraftData] = useState({
	selectionType: timeSlot.menu ? MenuSelectionType.Text : MenuSelectionType.None,
	menuText: timeSlot.menu ?? "",
	menuCopyFromSlotId: -1,
	});

	// send the draft data upwards
	const handleSave = async () => {
		setIsSaving(true);
		try {
			const newMenu = await onMenuSaved?.(draftData);
			setDraftData(prev => ({ ...prev, menuText: newMenu }));
			setIsEditing(false);
		} catch (error) {
			console.error("Failed to save menu", error);
		} finally {
			setIsSaving(false);
		}
	};

  	const handleCancel = () => {
		// reset back to the original timeSlot data
		setDraftData({
			selectionType: timeSlot.menu ? MenuSelectionType.Text : MenuSelectionType.None,
			menuText: timeSlot.menu ?? "",
			menuCopyFromSlotId: -1,
		});
		setIsEditing(false);
	};

  	const canSave = menuSelectionValid(draftData);
	const canEdit = new Date(timeSlot.startDateTime).getTime() > Date.now();

  // view mode
  if (!isEditing) {
	return (
		<div className="flex flex-col gap-2"> 
			<div className="flex items-center justify-between mt-2">
				<dt className="text-base font-medium text-muted-foreground">Menu</dt>
				{
					canEdit && <Button 
					variant="outline" 
					size="sm" 
					onClick={() => setIsEditing(true)} 
					className="h-7 gap-1.5 px-2 text-xs"
				>
					<Pencil className="h-3 w-3" />
					Edit menu
				</Button>
				}
			</div>

			<dd className="text-lg font-semibold text-muted-foreground">
				{draftData.menuText ? (
					<div className="max-h-48 overflow-y-auto rounded-md border bg-muted/20 p-4 mt-2">
						<div
							className="prose prose-sm max-w-none dark:prose-invert
									   [--tw-prose-body:var(--muted-foreground)]
									   [--tw-prose-headings:var(--muted-foreground)]
									   [--tw-prose-bold:var(--muted-foreground)]
									   [--tw-prose-bullets:var(--muted-foreground)]
									   [--tw-prose-counters:var(--muted-foreground)]
									   [--tw-prose-links:var(--muted-foreground)]"
							dangerouslySetInnerHTML={{ __html: draftData.menuText }}
						/>
					</div>
				) : (
					<p className="font-normal text-muted-foreground mt-2">No menu associated with this slot.</p>
				)}
			</dd>
		</div>
	);
}

// edit mode
  return (
	<div className="sm:col-span-2 space-y-4 rounded-xl border bg-card p-4 shadow-sm mt-2">
	  
	  <TimeSlotMenuSelect 
	  	initialMenu={timeSlot.menu}
		onChange={setDraftData} 
	  />

	  <div className="flex justify-end gap-2 pt-2 border-t mt-4">
		<Button type="button" variant="outline" onClick={handleCancel} disabled={isSaving}>
		  <X className="mr-2 h-4 w-4" /> Cancel
		</Button>
		<Button type="button" onClick={handleSave} disabled={isSaving || !canSave}>
		  {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
		  Save changes
		</Button>
	  </div>
	</div>
  );
}
