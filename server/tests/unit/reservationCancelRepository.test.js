import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../utils/query.js", () => ({
	queryAll: vi.fn(),
	queryGet: vi.fn(),
	queryRun: vi.fn(),
	withTransaction: vi.fn((fn) => fn()),
}));

import { queryAll, queryRun } from "../../utils/query.js";
import { getReservationById, getReservationsByUser, markReservationCancelled } from "../../repositories/reservationRepository.js";

const NOW = "2027-03-01T12:00:00.000Z";
const RESERV_ID = 7;

// from db: one row for each assigned table
const joinedRow = (overrides = {}) => ({
	reservId: RESERV_ID,
	userId: 3,
	timeSlotId: 1,
	partySize: 6,
	dietaryRequirements: JSON.stringify([{ description: "1 vegan", allergies: false }]),
	temporaryHikerName: null,
	temporaryHikerPhone: null,
	cancelledAt: null,
	startDateTime: "2027-03-10T12:30:00.000Z",
	endDateTime: "2027-03-10T14:30:00.000Z",
	tableId: 11,
	tableNumber: 1,
	occupiedSeats: 4,
	...overrides,
});

// the sql text and the parameters of the n-th queryRun call
const run = (n) => ({ sql: queryRun.mock.calls[n][0].replace(/\s+/g, " "), params: queryRun.mock.calls[n][1] });

beforeEach(() => {
	vi.clearAllMocks();
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date(NOW));
});
afterEach(() => vi.useRealTimers());

describe("markReservationCancelled", () => {
	const booking = {
		reservId: RESERV_ID,
		tableAssignments: [
			{ tableId: 11, tableNumber: 1, occupiedSeats: 4 },
			{ tableId: 12, tableNumber: 2, occupiedSeats: 2 },
		],
	};

	it("stores the current time as cancellation time, only if the reservation is not cancelled yet", async () => {
		queryRun.mockResolvedValue({ changes: 1 });

		await markReservationCancelled(booking);

		const { sql, params } = run(0);
		expect(sql).toMatch(/UPDATE reservations SET cancelledAt = \? WHERE reservId = \? AND cancelledAt IS NULL/i);
		expect(params).toEqual([NOW, RESERV_ID]);
	});

	it("gives back the seats of every assigned table, then removes the assignments", async () => {
		queryRun.mockResolvedValue({ changes: 1 });

		await markReservationCancelled(booking);

		expect(queryRun).toHaveBeenCalledTimes(4);
		expect(run(1)).toEqual({ sql: expect.stringMatching(/UPDATE tables SET freeSeats = freeSeats \+ \? WHERE tableId = \?/i), params: [4, 11] });
		expect(run(2)).toEqual({ sql: expect.stringMatching(/UPDATE tables SET freeSeats = freeSeats \+ \? WHERE tableId = \?/i), params: [2, 12] });
		expect(run(3)).toEqual({ sql: expect.stringMatching(/DELETE FROM tableAssignments WHERE reservId = \?/i), params: [RESERV_ID] });
	});

	// e.g. two cancellations at the same time: the seats must be given back only once
	it("gives back no seats when the reservation was already cancelled (no row changed)", async () => {
		queryRun.mockResolvedValue({ changes: 0 });

		await markReservationCancelled(booking);

		expect(queryRun).toHaveBeenCalledTimes(1);
	});

	it("with no assigned tables, only the assignments are removed", async () => {
		queryRun.mockResolvedValue({ changes: 1 });

		await markReservationCancelled({ reservId: RESERV_ID, tableAssignments: [] });

		expect(queryRun).toHaveBeenCalledTimes(2);
		expect(run(1).sql).toMatch(/DELETE FROM tableAssignments/i);
	});

	it("a database error goes up", async () => {
		queryRun.mockRejectedValue(new Error("db down"));

		await expect(markReservationCancelled(booking)).rejects.toThrow("db down");
	});
});

describe("getReservationById - with cancellation and tables", () => {
	it("returns null when the reservation does not exist", async () => {
		queryAll.mockResolvedValue([]);

		expect(await getReservationById(9999)).toBeNull();
	});

	it("reads everything with one query, joining the tables with LEFT JOIN", async () => {
		queryAll.mockResolvedValue([joinedRow()]);

		await getReservationById(RESERV_ID);

		expect(queryAll).toHaveBeenCalledTimes(1);
		const [sql, params] = queryAll.mock.calls[0];
		expect(sql).toMatch(/LEFT JOIN tableAssignments/i);
		expect(params).toEqual([RESERV_ID]);
	});

	it("an active reservation: cancelledAt is null and every row becomes a table assignment, in order", async () => {
		queryAll.mockResolvedValue([joinedRow(), joinedRow({ tableId: 12, tableNumber: 2, occupiedSeats: 2 })]);

		const result = await getReservationById(RESERV_ID);

		expect(result).toMatchObject({
			reservId: RESERV_ID,
			userId: 3,
			timeSlotId: 1,
			partySize: 6,
			dietaryRequirements: [{ description: "1 vegan", allergies: false }],
			cancelledAt: null,
			tableAssignments: [
				{ tableId: 11, tableNumber: 1, occupiedSeats: 4 },
				{ tableId: 12, tableNumber: 2, occupiedSeats: 2 },
			],
		});
		expect(result.startDateTime).toBeInstanceOf(Date);
		expect(result.startDateTime.toISOString()).toBe("2027-03-10T12:30:00.000Z");
	});

	// a cancelled reservation has no assignments: gives one row with the table columns null
	it("a cancelled reservation: keeps the cancellation time and has no table assignments", async () => {
		queryAll.mockResolvedValue([joinedRow({ cancelledAt: "2027-02-28T10:00:00.000Z", tableId: null, tableNumber: null, occupiedSeats: null })]);

		const result = await getReservationById(RESERV_ID);

		expect(result.cancelledAt).toBe("2027-02-28T10:00:00.000Z");
		expect(result.tableAssignments).toEqual([]);
	});
});

describe("getReservationsByUser - cancelled reservations", () => {
	const listRow = (overrides) => ({ ...joinedRow(), tableId: undefined, tableNumber: undefined, occupiedSeats: undefined, ...overrides });

	it("returns cancelled and active reservations, each with its cancellation time (null when active)", async () => {
		queryAll.mockResolvedValue([
			listRow({ reservId: 1, cancelledAt: "2027-02-28T10:00:00.000Z" }),
			listRow({ reservId: 2, cancelledAt: null }),
		]);

		const result = await getReservationsByUser(3);

		expect(result.map((r) => [r.reservId, r.cancelledAt])).toEqual([[1, "2027-02-28T10:00:00.000Z"], [2, null]]);
	});

	it("filtering by time slot keeps the cancelled reservations of that slot", async () => {
		queryAll.mockResolvedValue([
			listRow({ reservId: 1, timeSlotId: 1, cancelledAt: "2027-02-28T10:00:00.000Z" }),
			listRow({ reservId: 2, timeSlotId: 2, cancelledAt: null }),
		]);

		const result = await getReservationsByUser(3, 1);

		expect(result.map((r) => r.reservId)).toEqual([1]);
		expect(result[0].cancelledAt).toBe("2027-02-28T10:00:00.000Z");
	});
});