import { MenuSelectionType } from "@/components/ui/slotMenuSelect";
import httpClient from "@/lib/http-client";

const timeslotsApi = {
    getAll: (fromDate, toDate) =>{
		let params = {}
		if (fromDate)
			params.from = fromDate
		if (toDate)
			params.to = toDate

		return httpClient.get(`/timeslots`, params);
	},
    get: (timeSlotStart) => {
		return httpClient.get(`/timeslots/${timeSlotStart}`);
	},
    create: (startDateTime, endDateTime, tablesList, tablesCopySlotId, menuText, menuCopySlotId) => {
		let body = {
			startDateTime: startDateTime,
			endDateTime: endDateTime,
		};

		// set tables field
		if (tablesList)
			body.tables = tablesList;
		else
			body.tablesCopyFromTimeSlotId = tablesCopySlotId;

		// set menu field
		if (menuCopySlotId)
			body.menuCopyFromTimeSlotId = menuCopySlotId;
		else
			body.menuText = menuText ?? ""

		return httpClient.post(`/timeslots`, body);
	},
    checkAvailability: (timeSlotStart, partySize) => {
		let params = {
			start: timeSlotStart,
			partySize: partySize,
		}
		return httpClient.get(`/timeslots/availability`, params);
	},
    getWeeklySchedule: (fromDate, toDate) => {
		let params = {};
		if (fromDate)
			params.fromDate = fromDate
		if (toDate)
			params.toDate = toDate
		
		return httpClient.get(`/timeslots/weekly-schedule`, params)
	},
    copySchedule: (fromDate, toDates, copyMenus) => {
		let data = {
			fromDate: fromDate,
			toDates: toDates,
			copyMenus: copyMenus
		};
		return httpClient.post(`/timeslots/copy-schedule`, data);
	},
    updateMenu: (timeSlotStart, menuChangeSelection, menuText, copyFromSlotId) => 
	{
		let body = {};
		if (menuChangeSelection == MenuSelectionType.Text)
			body.menuText = menuText;
		else if (menuChangeSelection == MenuSelectionType.CopyFromSlot)
			body.menuCopyFromTimeSlotId = copyFromSlotId;
		else if (menuChangeSelection == MenuSelectionType.None)
			body.menuDeleted = true;

		return httpClient.patch(`/timeslots/${timeSlotStart}`, body);
	}
};

export default timeslotsApi;
