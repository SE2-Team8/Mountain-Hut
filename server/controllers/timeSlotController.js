import { getTimeSlotByStart, checkSlotAvailability, getAllTimeSlots, getTimeSlotById, createTimeSlot, getWeeksSchedule, getWeekReservationsCount, copyWeekSchedule, getWeekTimeslotsCount } from "../repositories/timeSlotRepository.js";
import { getStartOfWeek } from "../utils/dateConversions.js";
import { responseError, responseSuccess } from "../utils/response.js";


const timeSlotController = {
    getAll: async (req, res) => {
        const from = req.query.from || null;
		const to = req.query.to || null;
		const slots = await getAllTimeSlots(from, to);

		return responseSuccess(res, slots, "Time slots retrieved");
    },

    getByStart: async (req, res) => {
        const start = req.params.start instanceof Date ? req.params.start : new Date(req.params.start);
        const slot = await getTimeSlotByStart(start);
        if (!slot) return responseError(res, null, `Time slot starting on ${start} not found`, 404);

        return responseSuccess(res, slot, "Time slot retrieved");
    },

    getByStartAndPartySize: async (req, res) => {
        const start = req.query.start instanceof Date ? req.query.start : new Date(req.query.start);
        const slot = await getTimeSlotByStart(start);
        if (!slot) return responseError(res, null, `Time slot starting on ${start} not found`, 404);
        else{
            const configuration = await checkSlotAvailability(slot.timeSlotId, req.query.partySize);
            return responseSuccess(res, { ...configuration, timeSlotId: slot.timeSlotId }, "Configuration Retrived")
        }
    },

    create: async (req, res) => {
        const { startDateTime, endDateTime, tables, copyFromTimeSlotId } = req.body;
        const from = new Date(startDateTime);
        const to = new Date(endDateTime);
        if ((tables!==undefined) && (copyFromTimeSlotId !==undefined)) 
            return responseError(res, null, "Only one choice allowed", 422);
        if (from.getTime() < Date.now())
            return responseError(res, null, "A time slot cannot start in the past", 400);

        if (copyFromTimeSlotId !== undefined) { // if the employee chooses to copy, the source slot must exist
            const source = await getTimeSlotById(copyFromTimeSlotId);
            if (!source)
                return responseError(res, null, `Time slot ${copyFromTimeSlotId} not found`, 404)
        }

        const existing = await getTimeSlotByStart(from);
        if (existing)   // no other slot can start at same time
            return responseError(res, null, `A time slot starting at that time already exists`, 409)

        const startTime = from.getTime();
        const endTime = to.getTime();
        const slots = await getAllTimeSlots();
        if (slots && slots.length > 0){
            let slotOverlap = null;
            for (let s of slots){
                if (s.endDateTime.getTime() > startTime && s.startDateTime.getTime() < endTime) {
                    slotOverlap = s.timeSlotId;
                };
            }
            if (slotOverlap !== null) return responseError(res, null, `There is an overlap with time slot ${slotOverlap}`, 409);
        }

        try {
            const timeSlotId = await createTimeSlot(from, to, tables ?? null, copyFromTimeSlotId ?? null);
            return responseSuccess(res, { timeSlotId }, "Time slot created", 201);
        } catch (err) {
            if (err.code === "SQLITE_CONSTRAINT" && /startDateTime/.test(err.message))
                return responseError(res, null, "A time slot starting at that time already exists", 409);
            throw err;
        }
    },

	getWeeksSchedule: async (req, res) => {
		const from = new Date(req.query.fromDate);
		const to = new Date(req.query.toDate);

		if (from.getTime() > to.getTime()) {
			return responseError(res, null, "toDate must be after fromDate", 400);
		}

		const weeksSchedule = await getWeeksSchedule(from, to);
		return responseSuccess(res, weeksSchedule, "Schedule retrieved", 200);
	},

	copySchedule: async (req, res) => {
		const from = new Date(req.body.fromDate);
		const toDatesStr = req.body.toDates;
		const nowTime = Date.now();
		let toDates = [];

		const fromSlotsCount = await getWeekTimeslotsCount(from);
		if (fromSlotsCount == 0)
			return responseError(res, null, "No timeslots to copy from the selected week", 404);

		for (let toDateStr of toDatesStr) {
			const weekStart = getStartOfWeek(new Date(toDateStr));
			if (weekStart.getTime() < nowTime)
				return responseError(res, null, "Every week to paste into must be in the future", 400);

			const reservCount = await getWeekReservationsCount(weekStart);

			if (reservCount > 0)
				return responseError(res, null, "There must be no reservations for timeslots in the weeks to paste into", 409);
		
			toDates.push(weekStart);
		}

		await copyWeekSchedule(from, toDates);
		return responseSuccess(res, null, "Schedule copied successfuly", 201);
	}
};

export default timeSlotController;
