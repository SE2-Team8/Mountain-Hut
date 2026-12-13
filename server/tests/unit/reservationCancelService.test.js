import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { transaction } = vi.hoisted(() => ({ transaction: { open: false } }));
vi.mock("../../utils/query.js", () => ({
	queryAll: vi.fn(),
	queryGet: vi.fn(),
	queryRun: vi.fn(),
	withTransaction: vi.fn(async (body) => {
		transaction.open = true;
		try {
			return await body();
		} finally {
			transaction.open = false;
		}
	}),
}));
vi.mock("../../repositories/reservationRepository.js", () => ({
	getReservationById: vi.fn(),
	markReservationCancelled: vi.fn(),
}));

import { withTransaction } from "../../utils/query.js";
import { getReservationById, markReservationCancelled } from "../../repositories/reservationRepository.js";
import { cancelReservation } from "../../services/reservationService.js";

const NOW = Date.parse("2027-03-01T12:00:00.000Z");
const HOUR = 3600e3;
const OWNER = 3;
const OTHER_USER = 4;
const RESERV_ID = 7;

// active reservation of OWNER, two days from now
const reservation = (overrides = {}) => ({
	reservId: RESERV_ID,
	userId: OWNER,
	timeSlotId: 1,
	partySize: 4,
	dietaryRequirements: [],
	cancelledAt: null,
	startDateTime: new Date(NOW + 48 * HOUR),
	endDateTime: new Date(NOW + 50 * HOUR),
	tableAssignments: [{ tableId: 2, tableNumber: 2, occupiedSeats: 4 }],
	...overrides,
});

async function expectRefused(promise, statusCode, message) {
	const error = await promise.then(() => null, (e) => e);
	expect(error, "the cancellation must be refused").toBeInstanceOf(Error);
	expect(error.statusCode).toBe(statusCode);
	expect(error.message).toMatch(message);
	expect(markReservationCancelled).not.toHaveBeenCalled();
}

beforeEach(() => {
	vi.clearAllMocks();
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(NOW);
	markReservationCancelled.mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe("cancelReservation - success", () => {
    it("cancels an active reservation of the user, passing the whole reservation to the repository", async () => {
		const booking = reservation();
		getReservationById.mockResolvedValue(booking);

		await expect(cancelReservation(RESERV_ID, OWNER)).resolves.toBeUndefined();

		expect(getReservationById).toHaveBeenCalledWith(RESERV_ID);
		expect(markReservationCancelled).toHaveBeenCalledTimes(1);
		expect(markReservationCancelled).toHaveBeenCalledWith(booking);
	});

    it("reads and cancels the reservation inside a single transaction", async () => {
		const openWhen = {};
		getReservationById.mockImplementation(async () => { openWhen.read = transaction.open; return reservation(); });
		markReservationCancelled.mockImplementation(async () => { openWhen.cancel = transaction.open; });

		await cancelReservation(RESERV_ID, OWNER);

		expect(withTransaction).toHaveBeenCalledTimes(1);
		expect(openWhen).toEqual({ read: true, cancel: true });
	});

    // no time constraints, a hiker can cancel at any time before the meal
	it.each([
		["one minute before the start (no 2 hours or 48 hours limit)", 60e3],
		["one millisecond before the start", 1],
		["a year before the start", 365 * 24 * HOUR],
	])("can be cancelled %s", async (_label, msBeforeStart) => {
		getReservationById.mockResolvedValue(reservation({ startDateTime: new Date(NOW + msBeforeStart) }));

		await cancelReservation(RESERV_ID, OWNER);

		expect(markReservationCancelled).toHaveBeenCalledTimes(1);
	});

    it("an employee can cancel a reservation they made for a temporary hiker", async () => {
		const EMPLOYEE = 2;
		getReservationById.mockResolvedValue(reservation({ userId: EMPLOYEE }));

		await cancelReservation(RESERV_ID, EMPLOYEE);

		expect(markReservationCancelled).toHaveBeenCalledTimes(1);
	});
});

describe("cancelReservation - refused", () => {
    it("404 when the reservation does not exist", async () => {
		getReservationById.mockResolvedValue(null);

		await expectRefused(cancelReservation(9999, OWNER), 404, /not found/i);
	});

    it("403 when the reservation belongs to another user", async () => {
		getReservationById.mockResolvedValue(reservation({ userId: OTHER_USER }));

		await expectRefused(cancelReservation(RESERV_ID, OWNER), 403, /another user/i);
	});

    it("404 when the reservation is already cancelled", async () => {
		getReservationById.mockResolvedValue(reservation({ cancelledAt: "2027-02-28T10:00:00.000Z", tableAssignments: [] }));

		await expectRefused(cancelReservation(RESERV_ID, OWNER), 404, /already cancelled/i);
	});

    it.each([
		["after the time slot has started", -HOUR],
		["after the time slot is over", -3 * HOUR],
	])("400 %s", async (_label, msBeforeStart) => {
		getReservationById.mockResolvedValue(reservation({ startDateTime: new Date(NOW + msBeforeStart) }));

		await expectRefused(cancelReservation(RESERV_ID, OWNER), 400, /before the time slot starts/i);
	});
});

describe("cancelReservation - order of the checks", () => {
    // a user must learn nothing about the reservations of the others
    it("a cancelled reservation of another user gives 403, not 'already cancelled'", async () => {
		getReservationById.mockResolvedValue(reservation({ userId: OTHER_USER, cancelledAt: "2027-02-28T10:00:00.000Z" }));

		await expectRefused(cancelReservation(RESERV_ID, OWNER), 403, /another user/i);
	});

    it("a started reservation of another user gives 403, not 400", async () => {
		getReservationById.mockResolvedValue(reservation({ userId: OTHER_USER, startDateTime: new Date(NOW - HOUR) }));

		await expectRefused(cancelReservation(RESERV_ID, OWNER), 403, /another user/i);
	});

    it("an own reservation that is cancelled and in the past gives 'already cancelled'", async () => {
		getReservationById.mockResolvedValue(reservation({ cancelledAt: "2027-02-28T10:00:00.000Z", startDateTime: new Date(NOW - HOUR) }));

		await expectRefused(cancelReservation(RESERV_ID, OWNER), 404, /already cancelled/i);
	});
});

describe("cancelReservation - errors", () => {
	it("a database error while reading goes up, and nothing is cancelled", async () => {
		getReservationById.mockRejectedValue(new Error("db down"));

		await expect(cancelReservation(RESERV_ID, OWNER)).rejects.toThrow("db down");
		expect(markReservationCancelled).not.toHaveBeenCalled();
	});

	it("a database error while cancelling goes up (so that the transaction is rolled back)", async () => {
		getReservationById.mockResolvedValue(reservation());
		markReservationCancelled.mockRejectedValue(new Error("disk full"));

		await expect(cancelReservation(RESERV_ID, OWNER)).rejects.toThrow("disk full");
	});
});