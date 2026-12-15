import { createHike, getHikesByUser, getActiveHikes, closeHike, getHikeById } from "../repositories/hikeRepository.js";
import { responseError, responseSuccess } from "../utils/response.js";
import { dateToStringISO } from "../utils/dateTimeFormatter.js";

const hikeController = {
	retrieveAll: async (req, res) => {
		return responseSuccess(res, await getHikesByUser(req.user.userId));
	},

	create: async (req, res) => {
		const start = new Date(req.body.plannedStartDateTime);
		const end = new Date(req.body.expectedReturnDateTime);

		if (start.getTime() <= Date.now())
			return responseError(res, null, "Planned departure must be in the future", 400);
		if (end <= start)
			return responseError(res, null, "Expected return must be after departure", 400);

		const hikeId = await createHike(req.user.userId, {
			...req.body,
			plannedStartDateTime: start.toISOString(),
			expectedReturnDateTime: end.toISOString()
		});
		if (hikeId === null)
			return responseError(res, null, "This hike overlaps another planned hike", 409);
		
		return responseSuccess(res, hikeId, "Hike created", 201);
	},

	retrieveActive: async (req, res) => {
		return responseSuccess(res, await getActiveHikes());
	},

	close: async (req, res) => {
		const hikeId = Number(req.params.id);
		const hike = await getHikeById(hikeId);

		if (!hike)
			return responseError(res, null, `Hike ${hikeId} not found`, 404);
		if (hike.hikerId !== req.user.userId)
			return responseError(res, null, "You can only close your own hikes", 403);
		if (hike.actualReturnDateTime !== null)
			return responseError(res, null, "This hike has already been closed", 409);

		const now = new Date();
		const closed = await closeHike(hikeId, dateToStringISO(now));
		if (!closed)
			return responseError(res, null, "This hike has already been closed", 409);

		const cancelled = now.getTime() < new Date(hike.plannedStartDateTime).getTime();
		return responseSuccess(res, null, cancelled ? "Hike cancelled" : "Hike marked as safely completed");
	}
};

export default hikeController;
