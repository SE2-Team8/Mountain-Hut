import express from "express";
import { body, param } from "express-validator";
import hikeController from "../controllers/hikeController.js";
import isAuthenticated from "../middlewares/isAuthenticated.js";
import requireRole from "../middlewares/requireRole.js";
import { checkAllowedFields, validator } from "../middlewares/validator.js";
import wrapController from "../utils/wrapController.js";

const router = express.Router();

router.get('/', isAuthenticated, wrapController(hikeController.retrieveAll));
router.post('/', isAuthenticated,
	checkAllowedFields(["destination", "route", "passagePoints", "plannedStartDateTime", "expectedReturnDateTime"]),
	validator([
		body("destination", "destination must be a non-empty string")
			.isString().bail().trim().notEmpty(),
		body("route", "route must be a non-empty string")
			.isString().bail().trim().notEmpty(),
		body("passagePoints").isArray().withMessage("passagePoints must be an array"),
		body("passagePoints.*", "passagePoints.* must be a non-empty string")
			.isString().bail().trim().notEmpty(),
		body("plannedStartDateTime", "plannedStartDateTime must be a valid date-time with a timezone")
			.isString().bail().isRFC3339().bail().isISO8601({ strict: true }),
		body("expectedReturnDateTime", "expectedReturnDateTime must be a valid date-time with a timezone")
			.isString().bail().isRFC3339().bail().isISO8601({ strict: true })
	]),
	wrapController(hikeController.create));
router.get('/active', isAuthenticated, requireRole("EMPLOYEE", "WARDEN"), wrapController(hikeController.retrieveActive));
router.patch('/:id', isAuthenticated,
	validator([
		param("id").isInt({ min: 1 }).withMessage("id must be an integer greater than 0"),
		body().custom((value) => value === undefined || Object.keys(value).length === 0)
			.withMessage("This request does not accept a body")
	]),
	wrapController(hikeController.close));

export default router;
