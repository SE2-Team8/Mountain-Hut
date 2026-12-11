import express from "express";
import { body, param, query } from "express-validator";
import timeSlotController from "../controllers/timeSlotController.js";
import requireRole from "../middlewares/requireRole.js";
import { validator, checkAllowedFields } from "../middlewares/validator.js";
import wrapController from "../utils/wrapController.js";

const router = express.Router();

// List all time slots, optionally filtered by a date range.
router.get('/',
    validator([
        query('from').optional().isISO8601().withMessage('Invalid from date format'),
        query('to').optional().isISO8601().withMessage('Invalid to date format')
    ]),
    wrapController(timeSlotController.getAll));

// Create a time slot with either a table list or another time slot's table list.
router.post('/',
    requireRole("EMPLOYEE", "WARDEN"),
    checkAllowedFields([
        "startDateTime", "endDateTime",
        "tables", "tablesCopyFromTimeSlotId",
        "menuText", "menuCopyFromTimeSlotId"
    ]),
    validator([
        body('startDateTime').isISO8601().withMessage('startDateTime must be a valid ISO date'),
        body('endDateTime').isISO8601().withMessage('endDateTime must be a valid ISO date').bail()
            .custom((end, { req }) => new Date(end) > new Date(req.body.startDateTime))
            .withMessage('endDateTime must be after startDateTime'),

        body().custom((_, { req }) => {
            const hasTables = req.body.tables !== undefined;
            const hasTablesCopy = req.body.tablesCopyFromTimeSlotId !== undefined;
            const hasMenuText = req.body.menuText !== undefined;
            const hasMenuCopy = req.body.menuCopyFromTimeSlotId !== undefined;
            if (hasTables === hasTablesCopy)
                throw new Error('Provide exactly one of tables or tablesCopyFromTimeSlotId');
            if (hasMenuText === hasMenuCopy)
                throw new Error('Provide exactly one of menuText or menuCopyFromTimeSlotId');
            return true;
        }),

        // Option A: provide the tables directly.
        body('tables').optional()
            .isArray({ min: 1 }).withMessage('tables must contain at least 1 table').bail()
            .custom((tables) => new Set(tables.map((t) => String(t?.tableNumber))).size === tables.length)
            .withMessage('tableNumber must be unique'),
        body('tables.*.tableNumber').isInt({ min: 1 }).withMessage('tableNumber must be an integer greater than 0').toInt(),
        body('tables.*.totalSeats').isInt({ min: 1 }).withMessage('totalSeats must be an integer grater than 0').toInt(),

        // Option B: copy the tables from another time slot.
        body('tablesCopyFromTimeSlotId').optional()
            .isInt({ min: 1 }).withMessage('tablesCopyFromTimeSlotId must be an integer greater than 0').toInt(),

        body('menuText').optional()
            .isString().withMessage('menuText must be a string'),
        body('menuCopyFromTimeSlotId').optional()
            .isInt({ min: 1 }).withMessage('menuCopyFromTimeSlotId must be an integer greater than 0').toInt()
    ]),
    wrapController(timeSlotController.create));

// Keep the static availability route before /:start so it is matched explicitly.
router.get('/availability',
    validator([
        query('start').isISO8601().withMessage('start parameter must be a valid ISO date'),
        query('partySize').isInt({ min: 1 }).withMessage('Party Size must be an integer greater than 0').toInt(),
    ]),
    wrapController(timeSlotController.getByStartAndPartySize));

// get the information about schedule in a given weeks range
router.get('/weekly-schedule',
	requireRole("EMPLOYEE", "WARDEN"),
    validator([
        query('fromDate').exists("fromDate must be present").isISO8601().withMessage('fromDate parameter must be a valid ISO date'),
        query('toDate').exists("toDate must be present").isISO8601().withMessage('toDate parameter must be a valid ISO date'),
    ]),
    wrapController(timeSlotController.getWeeksSchedule));

// Get the timeslot that starts at a given date and time
router.get('/:start',
    validator([
        param('start').isISO8601().withMessage('start parameter must be a valid ISO date')
    ]),
    wrapController(timeSlotController.getByStart));

router.post('/copy-schedule',
    requireRole("EMPLOYEE", "WARDEN"),
    validator([
        body('fromDate').isISO8601().withMessage('fromDate must be a valid ISO date'),
        body('toDates').isArray({ min: 1 }).withMessage('toDates must contain at least 1 date').bail(),
        body('toDates.*').isISO8601().withMessage('every date in toDates must be a valid ISO date'),
        body('copyMenus').isBoolean().withMessage('copyMenus must be a boolean'),
    ]),
    wrapController(timeSlotController.copySchedule));

router.patch('/:start',
    requireRole("EMPLOYEE", "WARDEN"),
    checkAllowedFields(["menuText", "menuCopyFromTimeSlotId", "menuDeleted"]),
    validator([
        param('start').isISO8601().withMessage('start parameter must be a valid ISO date'),
        body('menuText').optional()
            .isString().withMessage('menuText must be a string'),
        body('menuCopyFromTimeSlotId').optional()
            .isInt({ min: 1 }).withMessage('menuCopyFromTimeSlotId must be an integer greater than 0').toInt(),
        body('menuDeleted').optional()
            .isBoolean().withMessage('menuDeleted must be a boolean'),
        body().custom((_, { req }) => {
            const { menuText, menuCopyFromTimeSlotId, menuDeleted } = req.body;
            const changes = [menuText, menuCopyFromTimeSlotId, menuDeleted]
                .filter((value) => value !== undefined);
            if (changes.length !== 1)
                throw new Error('Provide exactly one menu change');
            if (menuDeleted !== undefined && menuDeleted !== true)
                throw new Error('menuDeleted must be true');
            return true;
        })
    ]),
    wrapController(timeSlotController.updateMenu));

export default router;
