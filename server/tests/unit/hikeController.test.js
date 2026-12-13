import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/hikeRepository.js", () => ({
	createHike: vi.fn(),
	getHikesByUser: vi.fn(),
}));

vi.mock("../../utils/response.js", () => ({
	responseSuccess: vi.fn(),
	responseError: vi.fn(),
}));

import { createHike, getHikesByUser } from "../../repositories/hikeRepository.js";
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
