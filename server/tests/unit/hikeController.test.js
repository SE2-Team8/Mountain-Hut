import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/hikeRepository.js", () => ({
	createHike: vi.fn(),
	getHikesByUser: vi.fn(),
	getActiveHikes: vi.fn(),
	closeHike: vi.fn(),
	getHikeById: vi.fn(),
}));

vi.mock("../../utils/response.js", () => ({
	responseSuccess: vi.fn(),
	responseError: vi.fn(),
}));

import { closeHike, createHike, getActiveHikes, getHikeById, getHikesByUser } from "../../repositories/hikeRepository.js";
import { responseError, responseSuccess } from "../../utils/response.js";
import hikeController from "../../controllers/hikeController.js";

beforeEach(() => vi.clearAllMocks());

afterEach(() => vi.useRealTimers());

describe("hikeController.retrieveAll", () => {
	it("retrieves hikes for the authenticated user", async () => {
		const res = {};
		const hikes = [{ hikeId: 12, destination: "Monte Test" }];
		getHikesByUser.mockResolvedValue(hikes);

		await hikeController.retrieveAll({ user: { userId: 7 } }, res);

		expect(getHikesByUser).toHaveBeenCalledWith(7);
		expect(responseSuccess).toHaveBeenCalledWith(res, hikes);
		expect(responseError).not.toHaveBeenCalled();
	});
});

describe("hikeController.retrieveActive", () => {
	const req = { user: { userId: 2, role: "EMPLOYEE" } };

	it("returns active hikes across hikers", async () => {
		const res = {};
		const hikes = [
			{ hikeId: 12, hikerId: 7, hikerFullName: "Mario Rossi" },
			{ hikeId: 13, hikerId: 8, hikerFullName: "Anna Conti" },
		];
		getActiveHikes.mockResolvedValueOnce(hikes);

		await hikeController.retrieveActive(req, res);

		expect(getActiveHikes).toHaveBeenCalledWith();
		expect(getHikesByUser).not.toHaveBeenCalled();
		expect(responseSuccess).toHaveBeenCalledWith(res, hikes);
		expect(responseError).not.toHaveBeenCalled();
	});

	it("returns a successful empty list when no hikes are active", async () => {
		const res = {};
		getActiveHikes.mockResolvedValueOnce([]);

		await hikeController.retrieveActive(req, res);

		expect(responseSuccess).toHaveBeenCalledWith(res, []);
		expect(responseError).not.toHaveBeenCalled();
	});

	it("propagates repository failures to the error handler", async () => {
		const error = new Error("Database unavailable");
		getActiveHikes.mockRejectedValueOnce(error);

		await expect(hikeController.retrieveActive(req, {})).rejects.toBe(error);
		expect(responseSuccess).not.toHaveBeenCalled();
	});
});

describe("hikeController.create", () => {
	const validBody = {
		destination: "Monte Test",
		route: "Sentiero Nord",
		passagePoints: ["Rifugio A"],
		plannedStartDateTime: "2027-06-10T08:00:00.000Z",
		expectedReturnDateTime: "2027-06-10T18:00:00.000Z",
	};

	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2027-01-01T00:00:00.000Z"));
	});

	it("creates a hike and answers 201", async () => {
		const res = {};
		createHike.mockResolvedValue(42);

		await hikeController.create({ user: { userId: 7 }, body: validBody }, res);

		expect(createHike).toHaveBeenCalledWith(7, {
			...validBody,
			plannedStartDateTime: "2027-06-10T08:00:00.000Z",
			expectedReturnDateTime: "2027-06-10T18:00:00.000Z",
		});
		expect(responseSuccess).toHaveBeenCalledWith(res, 42, "Hike created", 201);
		expect(responseError).not.toHaveBeenCalled();
	});

	it("rejects a departure that is not in the future", async () => {
		const res = {};

		await hikeController.create({
			user: { userId: 7 },
			body: {
				...validBody,
				plannedStartDateTime: "2026-12-31T23:00:00.000Z",
			},
		}, res);

		expect(createHike).not.toHaveBeenCalled();
		expect(responseError).toHaveBeenCalledWith(
			res,
			null,
			"Planned departure must be in the future",
			400,
		);
		expect(responseSuccess).not.toHaveBeenCalled();
	});

	it("rejects a return that is not after departure", async () => {
		const res = {};

		await hikeController.create({
			user: { userId: 7 },
			body: {
				...validBody,
				expectedReturnDateTime: "2027-06-10T08:00:00.000Z",
			},
		}, res);

		expect(createHike).not.toHaveBeenCalled();
		expect(responseError).toHaveBeenCalledWith(
			res,
			null,
			"Expected return must be after departure",
			400,
		);
		expect(responseSuccess).not.toHaveBeenCalled();
	});

	it("answers 409 when the repository detects an overlapping hike", async () => {
		const res = {};
		createHike.mockResolvedValue(null);

		await hikeController.create({ user: { userId: 7 }, body: validBody }, res);

		expect(responseError).toHaveBeenCalledWith(
			res,
			null,
			"This hike overlaps another planned hike",
			409,
		);
		expect(responseSuccess).not.toHaveBeenCalled();
	});
});

describe("hikeController.close", () => {
	const res = {};
	const hike = {
		hikeId: 42,
		hikerId: 7,
		plannedStartDateTime: "2027-06-10T08:00:00.000Z",
		actualReturnDateTime: null,
	};
	const request = (overrides = {}) => ({
		params: { id: "42" },
		user: { userId: 7 },
		...overrides,
	});

	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2027-06-10T17:00:00.000Z"));
	});

	it("closes the user's active hike and reports safe completion", async () => {
		getHikeById.mockResolvedValue(hike);
		closeHike.mockResolvedValue(true);

		await hikeController.close(request(), res);

		expect(getHikeById).toHaveBeenCalledWith(42);
		expect(closeHike).toHaveBeenCalledWith(42, "2027-06-10T17:00:00.000Z");
		expect(responseSuccess).toHaveBeenCalledWith(res, null, "Hike marked as safely completed");
		expect(responseError).not.toHaveBeenCalled();
	});

	it("reports cancellation when the hike has not started yet", async () => {
		getHikeById.mockResolvedValue({
			...hike,
			plannedStartDateTime: "2027-06-11T08:00:00.000Z",
		});
		closeHike.mockResolvedValue(true);

		await hikeController.close(request(), res);

		expect(closeHike).toHaveBeenCalledWith(42, "2027-06-10T17:00:00.000Z");
		expect(responseSuccess).toHaveBeenCalledWith(res, null, "Hike cancelled");
	});

	it("returns not found without trying to close a missing hike", async () => {
		getHikeById.mockResolvedValue(null);

		await hikeController.close(request(), res);

		expect(closeHike).not.toHaveBeenCalled();
		expect(responseError).toHaveBeenCalledWith(res, null, "Hike 42 not found", 404);
	});

	it("forbids closing another hiker's hike", async () => {
		getHikeById.mockResolvedValue({ ...hike, hikerId: 8 });

		await hikeController.close(request(), res);

		expect(closeHike).not.toHaveBeenCalled();
		expect(responseError).toHaveBeenCalledWith(res, null, "You can only close your own hikes", 403);
	});

	it("rejects a hike that is already closed", async () => {
		getHikeById.mockResolvedValue({ ...hike, actualReturnDateTime: "2027-06-10T16:00:00.000Z" });

		await hikeController.close(request(), res);

		expect(closeHike).not.toHaveBeenCalled();
		expect(responseError).toHaveBeenCalledWith(res, null, "This hike has already been closed", 409);
	});

	it("reports a conflict if closing fails because the hike was concurrently closed", async () => {
		getHikeById.mockResolvedValue(hike);
		closeHike.mockResolvedValue(false);

		await hikeController.close(request(), res);

		expect(closeHike).toHaveBeenCalledWith(42, "2027-06-10T17:00:00.000Z");
		expect(responseError).toHaveBeenCalledWith(res, null, "This hike has already been closed", 409);
		expect(responseSuccess).not.toHaveBeenCalled();
	});
});
