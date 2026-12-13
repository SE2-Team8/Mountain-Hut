import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../utils/query.js", () => ({
	queryAll: vi.fn(),
	queryRun: vi.fn(),
}));

import { queryAll, queryRun } from "../../utils/query.js";
import { createHike, getHikesByUser } from "../../repositories/hikeRepository.js";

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
	it("returns parsed passage points and marks only unfinished overdue hikes as late", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2027-06-10T12:00:00.000Z"));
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
		expect(hikes[0].isLate).toBe(true);
		expect(hikes[1].passagePoints).toEqual([]);
		expect(hikes[1].isLate).toBe(false);
		expect(hikes[2].passagePoints).toEqual(["Punto 3"]);
		expect(hikes[2].isLate).toBe(false);

		vi.useRealTimers();
	});

	it("returns an empty array when the user has no hikes", async () => {
		queryAll.mockResolvedValue([]);

		await expect(getHikesByUser(99)).resolves.toEqual([]);
	});
});
