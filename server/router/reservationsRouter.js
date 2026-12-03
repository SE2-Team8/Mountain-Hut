import express from "express";
import { body, param } from "express-validator";
import reservationController from "../controllers/reservationController.js";
import isAuthenticated from "../middlewares/isAuthenticated.js";
import { validator, checkAllowedFields } from "../middlewares/validator.js";
import wrapController from "../utils/wrapController.js";

const router = express.Router();

router.post('/', isAuthenticated,
    checkAllowedFields(["userId", "timeSlotId", "partySize", "dietaryRequirements", "tmpHikerName", "tmpHikerPhone"]),
    validator([
        body('userId').notEmpty().withMessage('userId is required').isInt({ min: 1}).withMessage('userId must be an integer grater than 0'),
        body('timeSlotId').notEmpty().withMessage('timeSlotId is required').isInt({ min: 1}).withMessage('timeSlotId must be an integer grater than 0'),
        body('partySize').notEmpty().withMessage('partySize is required').isInt({ min: 1}).withMessage('partySize must be an integer grater than 0'),
        body('dietaryRequirements').exists().withMessage('dietaryRequirements is required').isArray().withMessage('dietaryRequirements must be an array'),
        body('dietaryRequirements.*.allergies').exists().withMessage('allergies is required').isBoolean().withMessage('allergies must be a boolean'),
        body('dietaryRequirements.*.description').exists().withMessage('description is required').isString().withMessage('description must be a string').trim().notEmpty().withMessage('description cannot be empty'),
        body('tmpHikerName').optional().isString().withMessage('temporary hiker name must be a string').trim().notEmpty().withMessage('temporary hiker name cannot be empty when specified'),
        body('tmpHikerPhone').optional().isString().withMessage('temporary hiker phone must be a string').trim().notEmpty().withMessage('temporary hiker phone cannot be empty when specified')
    ]),
    wrapController(reservationController.create));

router.get('/:id', isAuthenticated,
    validator([
        param('id').isInt({ min: 1 }).withMessage('reservId must be a positive integer').toInt(),
    ]),
    wrapController(reservationController.retrieve));

router.get('/', isAuthenticated,
    wrapController(reservationController.retrieveAll));

router.put('/:id', isAuthenticated, checkAllowedFields(["timeSlotId", "partySize", "dietaryRequirements"]),
    validator([
        param('id').isInt({ min: 1 }).withMessage('reservId must be a positive integer').toInt(),
        body('timeSlotId').notEmpty().withMessage('timeSlotId is required').isInt({ min: 1 }).withMessage('timeSlotId must be a positive integer').toInt(),
        body('partySize').notEmpty().withMessage('partySize is required').isInt({ min: 1 }).withMessage('partySize must be a positive integer').toInt(),
        body('dietaryRequirements').exists().withMessage('dietaryRequirements is required').isArray().withMessage('dietaryRequirements must be an array'),
        body('dietaryRequirements.*.allergies').exists().withMessage('allergies is required').isBoolean().withMessage('allergies must be a boolean'),
        body('dietaryRequirements.*.description').exists().withMessage('description is required').isString().withMessage('description must be a string').trim().notEmpty().withMessage('description cannot be empty')
    ]),
    wrapController(reservationController.update));

router.delete('/:id', isAuthenticated,
    validator([
        param('id').isInt({ min: 1 }).withMessage('reservId must be a positive integer').toInt(),
    ]),
    wrapController(reservationController.cancel));

export default router;
