import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../utils/query.js", () => ({
	queryAll: vi.fn(),
	queryGet: vi.fn(),
	queryRun: vi.fn(),
}));

import { queryAll, queryGet, queryRun } from "../../utils/query.js";
import { closeHike, createHike, getHikeById, getHikesByUser } from "../../repositories/hikeRepository.js";

beforeEach(() => vi.clearAllMocks());

describe("createHike", () => {
	it("inserts a hike and returns the generated hike id", async () => {
		queryRun.mockResolvedValue({ changes: 1, lastID: 42 });
		const hike = {
			destination: "Monte Test",
			route: "Sentiero Nord",
			passagePoints: ["Rifugio A", "Rifugio B"],
			plannedStartDateTime: "2027-06-10T08:00:00.000Z",
			expectedReturnDateTime: "2027-06-10T18:00:00.000Z",
		};

		const hikeId = await createHike(7, hike);

		expect(hikeId).toBe(42);
		expect(queryRun).toHaveBeenCalledWith(
			expect.stringMatching(/INSERT INTO hikes/i),
			[
				7,
				"Monte Test",
				"Sentiero Nord",
				JSON.stringify(hike.passagePoints),
				hike.plannedStartDateTime,
				hike.expectedReturnDateTime,
				7,
				hike.expectedReturnDateTime,
				hike.plannedStartDateTime,
			],
		);
	});

	it("returns null when the overlap guard prevents insertion", async () => {
		queryRun.mockResolvedValue({ changes: 0 });

		const hikeId = await createHike(7, {
			destination: "Monte Test",
			route: "Sentiero Nord",
			passagePoints: [],
			plannedStartDateTime: "2027-06-10T08:00:00.000Z",
			expectedReturnDateTime: "2027-06-10T18:00:00.000Z",
		});

		expect(hikeId).toBeNull();
		expect(queryRun.mock.calls[0][0]).toMatch(/NOT EXISTS/i);
	});
});

describe("getHikesByUser", () => {
	it("returns hikes with passage points parsed from JSON", async () => {
		queryAll.mockResolvedValue([
			{
				hikeId: 1,
				hikerId: 7,
				hikerFullName: "Mario Rossi",
				destination: "Monte A",
				route: "Route A",
				passagePoints: '["Punto 1","Punto 2"]',
				plannedStartDateTime: "2027-06-10T08:00:00.000Z",
				expectedReturnDateTime: "2027-06-10T11:00:00.000Z",
				actualReturnDateTime: null,
			},
			{
				hikeId: 2,
				hikerId: 7,
				hikerFullName: "Mario Rossi",
				destination: "Monte B",
				route: "Route B",
				passagePoints: "[]",
				plannedStartDateTime: "2027-06-11T08:00:00.000Z",
				expectedReturnDateTime: "2027-06-11T18:00:00.000Z",
				actualReturnDateTime: null,
			},
			{
				hikeId: 3,
				hikerId: 7,
				hikerFullName: "Mario Rossi",
				destination: "Monte C",
				route: "Route C",
				passagePoints: '["Punto 3"]',
				plannedStartDateTime: "2027-06-09T08:00:00.000Z",
				expectedReturnDateTime: "2027-06-09T18:00:00.000Z",
				actualReturnDateTime: "2027-06-09T17:00:00.000Z",
			},
		]);

		const hikes = await getHikesByUser(7);

		expect(queryAll.mock.calls[0][1]).toEqual([7]);
		expect(hikes[0].passagePoints).toEqual(["Punto 1", "Punto 2"]);
		expect(hikes[1].passagePoints).toEqual([]);
		expect(hikes[2].passagePoints).toEqual(["Punto 3"]);
		expect(hikes[0]).toHaveProperty("actualReturnDateTime", null);
		expect(hikes[2]).toHaveProperty("actualReturnDateTime", "2027-06-09T17:00:00.000Z");
	});

	it("returns an empty array when the user has no hikes", async () => {
		queryAll.mockResolvedValue([]);

		await expect(getHikesByUser(99)).resolves.toEqual([]);
	});
});

describe("getHikeById", () => {
	it("returns the hike with passage points parsed from JSON", async () => {
		const row = {
			hikeId: 42,
			hikerId: 7,
			hikerFullName: "Mario Rossi",
			destination: "Monte Test",
			route: "Sentiero Nord",
			passagePoints: '["Rifugio A","Rifugio B"]',
			plannedStartDateTime: "2027-06-10T08:00:00.000Z",
			expectedReturnDateTime: "2027-06-10T18:00:00.000Z",
			actualReturnDateTime: null,
		};
		queryGet.mockResolvedValue(row);

		const hike = await getHikeById(42);

		expect(queryGet).toHaveBeenCalledWith(
			expect.stringMatching(/WHERE h\.hikeId = \?/i),
			[42],
		);
		expect(hike).toEqual({ ...row, passagePoints: ["Rifugio A", "Rifugio B"] });
	});

	it("returns null when the hike does not exist", async () => {
		queryGet.mockResolvedValue(null);

		await expect(getHikeById(99)).resolves.toBeNull();
		expect(queryGet).toHaveBeenCalledWith(
			expect.stringMatching(/WHERE h\.hikeId = \?/i),
			[99],
		);
	});
});

describe("closeHike", () => {
	it("sets the return date for an open hike and returns true", async () => {
		queryRun.mockResolvedValue({ changes: 1 });

		await expect(closeHike(42, "2027-06-10T17:00:00.000Z")).resolves.toBe(true);
		expect(queryRun).toHaveBeenCalledWith(
			expect.stringMatching(/UPDATE hikes SET actualReturnDateTime = \?/i),
			["2027-06-10T17:00:00.000Z", 42],
		);
		expect(queryRun.mock.calls[0][0]).toMatch(/actualReturnDateTime IS NULL/i);
	});

	it("returns false when the hike is already closed or does not exist", async () => {
		queryRun.mockResolvedValue({ changes: 0 });

		await expect(closeHike(42, "2027-06-10T17:00:00.000Z")).resolves.toBe(false);
		expect(queryRun).toHaveBeenCalledTimes(1);
	});
});
