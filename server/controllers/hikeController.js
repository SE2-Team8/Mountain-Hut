import { createHike, getHikesByUser, getActiveHikes } from "../repositories/hikeRepository.js";
import { responseError, responseSuccess } from "../utils/response.js";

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
	}
};

export default hikeController;
