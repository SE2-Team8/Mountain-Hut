import { getTimeSlotByStart, checkSlotAvailability, getAllTimeSlots, getTimeSlotById, createTimeSlot, updateTimeSlotMenu } from "../repositories/timeSlotRepository.js";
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
        const {
            startDateTime, endDateTime, tables, tablesCopyFromTimeSlotId,
            menuText, menuCopyFromTimeSlotId
        } = req.body;
        const from = new Date(startDateTime);
        const to = new Date(endDateTime);
        if ((tables !== undefined) === (tablesCopyFromTimeSlotId !== undefined) ||
            (menuText !== undefined) === (menuCopyFromTimeSlotId !== undefined))
            return responseError(res, null, "Only one choice allowed", 422);
        if (from.getTime() <= Date.now())
            return responseError(res, null, "A time slot must start in the future", 400);

        if (tablesCopyFromTimeSlotId !== undefined) {
            const source = await getTimeSlotById(tablesCopyFromTimeSlotId);
            if (!source)
                return responseError(res, null, `Time slot ${tablesCopyFromTimeSlotId} not found`, 404)
        }

        let menu = menuText;
        if (menuCopyFromTimeSlotId !== undefined) {
            const source = await getTimeSlotById(menuCopyFromTimeSlotId);
            if (!source)
                return responseError(res, null, `Time slot ${menuCopyFromTimeSlotId} not found`, 404);
            if (source.menu === undefined)
                return responseError(res, null, `Time slot ${menuCopyFromTimeSlotId} has no menu to copy`, 400);
            menu = source.menu;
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
            const timeSlotId = await createTimeSlot(
                from, to, tables ?? null, tablesCopyFromTimeSlotId ?? null, menu
            );
            return responseSuccess(res, { timeSlotId }, "Time slot created", 201);
        } catch (err) {
            if (err.code === "SQLITE_CONSTRAINT" && /startDateTime/.test(err.message))
                return responseError(res, null, "A time slot starting at that time already exists", 409);
            throw err;
        }
    },

    updateMenu: async (req, res) => {
        const { menuText, menuCopyFromTimeSlotId, menuDeleted } = req.body;
        const changes = [menuText, menuCopyFromTimeSlotId, menuDeleted]
            .filter((value) => value !== undefined);
        if (changes.length !== 1)
            return responseError(res, null, "Provide exactly one menu change", 422);
        if (menuDeleted !== undefined && menuDeleted !== true)
            return responseError(res, null, "menuDeleted must be true", 422);

        const start = new Date(req.params.start);
        const slot = await getTimeSlotByStart(start);
        if (!slot)
            return responseError(res, null, `Time slot starting on ${start} not found`, 404);
        if (slot.startDateTime.getTime() <= Date.now())
            return responseError(res, null, "A menu can only be changed before its time slot", 409);

        let menu = menuText;
        if (menuCopyFromTimeSlotId !== undefined) {
            const source = await getTimeSlotById(menuCopyFromTimeSlotId);
            if (!source)
                return responseError(res, null, `Time slot ${menuCopyFromTimeSlotId} not found`, 404);
            if (source.menu === undefined)
                return responseError(res, null, `Time slot ${menuCopyFromTimeSlotId} has no menu to copy`, 400);
            menu = source.menu;
        } else if (menuDeleted === true) {
            menu = null;
        }

        const updated = await updateTimeSlotMenu(start, menu);
        if (!updated)
            return responseError(res, null, "A menu can only be changed before its time slot", 409);

        return responseSuccess(res, null, "Menu updated");
    }
};

export default timeSlotController;
