import { queryAll, queryGet, queryRun, withTransaction } from "../utils/query.js";
import { dateToStringISO, stringISOToDate } from "../utils/dateTimeFormatter.js";
import { getAvailableTables } from "./reservationRepository.js";
import { addOneWeek, changeDateWeek, getStartOfWeek } from "../utils/dateConversions.js";

function TimeSlot(timeSlotId, startDateTime, endDateTime, freeSeats, menu) {
	this.timeSlotId = timeSlotId
	this.startDateTime = startDateTime;
	this.endDateTime = endDateTime;
	this.freeSeats = freeSeats? freeSeats : 0 // if null, no free seats;
	this.menu = menu;
	// if (menu !== null && menu !== undefined) this.menu = menu;
}

// returns the timeslot with the given id, or null if not found
async function getTimeSlotById(timeSlotId) {
    const row = await queryGet(
		`SELECT timeSlots.*, SUM(freeSeats) as freeSeats
		FROM timeSlots NATURAL LEFT OUTER JOIN tables
		WHERE timeSlots.timeSlotId = ?`,
		[timeSlotId]);

    if (!row || row.timeSlotId == null) return null;

    return new TimeSlot(
		row.timeSlotId,
		stringISOToDate(row.startDateTime),
		stringISOToDate(row.endDateTime),
		row.freeSeats,
		row.menu
	);
}

// returns the timeslot that starts at the given dateTime, or null if not found
async function getTimeSlotByStart(startDateTime) {
	const dateTimeString = dateToStringISO(startDateTime);
    const slotRow = await queryGet(
		`SELECT timeSlots.*, SUM(freeSeats) as freeSeats
		FROM timeSlots NATURAL LEFT OUTER JOIN tables
		WHERE startDateTime = ?`,
		[dateTimeString]);

    if (!slotRow || slotRow.timeSlotId == null) return null;

    return new TimeSlot(
		slotRow.timeSlotId,
		stringISOToDate(slotRow.startDateTime),
		stringISOToDate(slotRow.endDateTime),
		slotRow.freeSeats,
		slotRow.menu
	);
}

// returns all the timeslots. This method can also filter on a given dateTime range (both extremes included)
async function getAllTimeSlots(from = null, to = null) {
    const slotRows = await queryAll(
		`SELECT timeSlots.timeSlotId, startDateTime, endDateTime, menu,
		SUM(freeSeats) AS freeSeats
		FROM timeSlots NATURAL LEFT OUTER JOIN tables
		GROUP BY timeSlots.timeSlotId`);

    let slots = slotRows.map((slotRow) => new TimeSlot(
		slotRow.timeSlotId,
		stringISOToDate(slotRow.startDateTime),
		stringISOToDate(slotRow.endDateTime),
		slotRow.freeSeats,
		slotRow.menu
	));

	// filter to dateTime range
	if (from) {
        const fromDate = from instanceof Date ? from : new Date(from);
        slots = slots.filter((slot) => slot.startDateTime.getTime() >= fromDate.getTime());
    }
    if (to) {
        const toDate = to instanceof Date ? to : new Date(to);
        slots = slots.filter((slot) => slot.startDateTime.getTime() <= toDate.getTime());
    }

	return slots;
}

// checks if a party of a given size could be seated in the timeslot, without creating anything.
// returns null if the time slot does not exist, otherwise
// { available, freeSeats, tables: [{ tableNumber, seatsToTake }] } 
// tables sorted by table number, and empty when the party cannot be seated
function checkSlotAvailability(timeSlotId, partySize) {
	// Read capacity and table selection from the same snapshot during bookings and cancellations.
	return withTransaction(async () => {
		const slot = await getTimeSlotById(timeSlotId);
		if (!slot) return null;

		const selected = await getAvailableTables(timeSlotId, Number(partySize));
		const availability = {
			available: selected.length > 0,
			freeSeats: slot.freeSeats,
			tables: selected.map(({ tableNumber, seatsToTake }) => ({ tableNumber, seatsToTake }))
				.sort((a, b) => a.tableNumber - b.tableNumber),
		};
		if (slot.menu !== undefined) availability.menu = slot.menu;
		return availability;
	});
}

// returns the schedule of all weeks in the given date range. Both dates are inclusive, so the weeks that include
// the given dates are included. fromDate must be before toDate
async function getWeeksSchedule(fromDateIncl, toDateIncl) {
	if (fromDateIncl.getTime() > toDateIncl.getTime())
		throw new Error("fromDate must be before toDate");

	const fromWeekIncl = getStartOfWeek(fromDateIncl);
	const toWeekExcl = addOneWeek(getStartOfWeek(toDateIncl));
	let weeks = new Map();

	// add all weeks with no reservations or timeslots
	let currentWeek = new Date(fromWeekIncl);
	while (currentWeek.getTime() < toWeekExcl.getTime()) {
		const currentWeekStr = dateToStringISO(currentWeek);
		weeks.set(currentWeekStr, {
			weekStartDate: currentWeekStr,
			hasTimeslots: false,
			hasReservations: false,
		});
		currentWeek = addOneWeek(currentWeek);
	}

	// get the timeslots information
	const slotsInfo = await queryAll(
		`SELECT
  		t.timeSlotId, t.startDateTime, 
  		COUNT(reservations.reservId) AS numReservations
		FROM timeSlots t NATURAL LEFT OUTER JOIN reservations
		WHERE (t.startDateTime >= ? AND t.startDateTime < ?)
		AND reservations.cancelledAt IS NULL
		GROUP BY t.timeSlotId;`, [dateToStringISO(fromWeekIncl), dateToStringISO(toWeekExcl)]);

	// update all the weeks for which there is a timeslot, potentially with its reservations
	slotsInfo.forEach(slotInfo => {
		const slotWeekStr = dateToStringISO(getStartOfWeek(slotInfo.startDateTime));

		if (weeks.has(slotWeekStr)) {
			let weekInfo = weeks.get(slotWeekStr);
			weekInfo.hasTimeslots = true;
			if (slotInfo.numReservations > 0) {
				weekInfo.hasReservations = true;
			}
			weeks.set(slotWeekStr, weekInfo);
		}
	});

	// sort the dictionary values by date
	const sortedWeeks = [...weeks.values()].sort((a, b) =>
		a.weekStartDate.localeCompare(b.weekStartDate)
	);

	return sortedWeeks;
}

// returns the number of reservations for timeslots in the week that contains the given date
async function getWeekReservationsCount(date) {
	const weekStart = getStartOfWeek(date);
	const weekEndExcl = addOneWeek(weekStart);
	const queryRes = await queryGet(`SELECT COUNT(*) AS numReservations
		FROM reservations r NATURAL JOIN timeSlots t
		WHERE t.startDateTime >= ? AND t.startDateTime < ?
		AND r.cancelledAt IS NULL;`, [dateToStringISO(weekStart), dateToStringISO(weekEndExcl)]);
	return queryRes.numReservations;
}

// returns the number of timeslots in the week that contains the given date
async function getWeekTimeslotsCount(date) {
	const weekStart = getStartOfWeek(date);
	const weekEndExcl = addOneWeek(weekStart);
	const queryRes = await queryGet(`SELECT COUNT(*) AS numSlots
		FROM timeSlots t
		WHERE t.startDateTime >= ? AND t.startDateTime < ?`,
		[dateToStringISO(weekStart), dateToStringISO(weekEndExcl)]);
	return queryRes.numSlots;
}

// this function create a new time slot, with the set of tables
// for the set of table we have two options:
// 1. we give in input a list of tables like [{ tableNumber: 1, totalSeats: 10 }, { tableNumber: 2, totalSeats: 5 }]
// 2. we give in input a timeSlotId from which we will copy the table set
// be aware that both inputs cannot be null together
// and if they are bot not null, the timeSlotIdCopy will be used, not the tableList
async function createTimeSlot(from, to, tableList = null, timeSlotIdCopy = null, menu = null){
	return await withTransaction(async () => {
		if (!tableList && !timeSlotIdCopy) throw new Error("Both tableList or timeSLotIdCopy cannot be empty together");

		const queryRes = await queryRun(
			`INSERT INTO timeSlots
			(startDateTime, endDateTime, menu) VALUES (?, ?, ?)`,
			[dateToStringISO(from), dateToStringISO(to), menu]
		);
		const timeSlotId = queryRes.lastID;

		const copy = timeSlotIdCopy == null ? false : true
		if (copy){
				const tablesList = await queryAll(
				`SELECT tableId, tableNumber, totalSeats
				FROM tables
				WHERE timeSlotId = ?`,
				[timeSlotIdCopy]
        	);

			for (const {tableNumber, totalSeats} of tablesList){
				await queryRun(
					`INSERT INTO tables
					(tableNumber, totalSeats, freeSeats, timeSlotId) VALUES (?, ?, ?, ?)`,
					[tableNumber, totalSeats, totalSeats, timeSlotId]
				);
			}
		} else{
			for (const {tableNumber, totalSeats} of tableList){
				await queryRun(
					`INSERT INTO tables
					(tableNumber, totalSeats, freeSeats, timeSlotId) VALUES (?, ?, ?, ?)`,
					[tableNumber, totalSeats, totalSeats, timeSlotId]
				);
			}
		}
		return timeSlotId;
	});
}

async function updateTimeSlotMenu(startDateTime, menu, now = new Date()) {
	const result = await queryRun(
		`UPDATE timeSlots SET menu = ?
		WHERE startDateTime = ? AND startDateTime > ?`,
		[menu, dateToStringISO(startDateTime), dateToStringISO(now)]
	);
	return result.changes > 0;
}

// copies the schedule from the week containing fromDate to each week contained in the toDates list.
// A flag is provided to specify whether or not to copy menus from copied timeslots
async function copyWeekSchedule(fromDate, toDates, copyMenus) {
	// get all the weeks to copy the schedule into 
	const toWeeksStr = new Set();
	toDates.forEach((date) => {
		const weekDateStr = dateToStringISO(getStartOfWeek(date));
		toWeeksStr.add(weekDateStr);
	});

	// get the schedule to copy
	const fromWeekStart = getStartOfWeek(fromDate);
	const fromWeekEndExcl = addOneWeek(fromWeekStart);
	const timeSlots = await queryAll(
		`SELECT t.*
		FROM timeSlots t
		WHERE (t.startDateTime >= ? AND t.startDateTime < ?)`,
		[dateToStringISO(fromWeekStart), dateToStringISO(fromWeekEndExcl)]);

	await withTransaction(async () => {
		for (const toWeekStartStr of toWeeksStr) {
			const toWeekStart = stringISOToDate(toWeekStartStr);
			const toWeekEndStr = dateToStringISO(addOneWeek(toWeekStart));

			// check that no reservations are present in the weeks to remove (TODO: remove this check?)
			const numReservations = await getWeekReservationsCount(toWeekStart);
			if (numReservations > 0) {
				throw new Error("There must be no reservations for the weeks a schedule is pasted into");
			}

			// delete the timeslots for the copy to weeks (tables are handled by DB constraints)
			await queryRun(`DELETE FROM timeSlots
				WHERE startDateTime >= ?
  				AND startDateTime < ?;`, [toWeekStartStr, toWeekEndStr]);

			// add the new timeslots for the copy to weeks
			for (const timeSlot of timeSlots) {
				const newStartTime = changeDateWeek(stringISOToDate(timeSlot.startDateTime), toWeekStart);
				const newEndTime = changeDateWeek(stringISOToDate(timeSlot.endDateTime), toWeekStart);

				// add the timeslot with the modified dates
				const queryRes = await queryRun(
					`INSERT INTO timeSlots
					(startDateTime, endDateTime, menu) VALUES (?, ?, ?)`,
					[dateToStringISO(newStartTime), dateToStringISO(newEndTime), copyMenus? timeSlot.menu : null]
				);

				const newTimeSlotId = queryRes.lastID;
				// copy the tables for the newly added slot
				const _ = await queryRun(
					`INSERT INTO tables (tableNumber, totalSeats, freeSeats, timeSlotId)
					SELECT tableNumber, totalSeats, totalSeats, ?
					FROM tables WHERE timeSlotId = ?;`,
					[newTimeSlotId, timeSlot.timeSlotId]
				);
			}
		}
	});
}

// TODO (later): deleteTimeSlot, updateTimeSlot

export { TimeSlot, getTimeSlotById, getTimeSlotByStart, getAllTimeSlots,
	checkSlotAvailability, createTimeSlot, updateTimeSlotMenu, getWeeksSchedule,
	copyWeekSchedule, getWeekReservationsCount, getWeekTimeslotsCount };