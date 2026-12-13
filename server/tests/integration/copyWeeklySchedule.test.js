import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../../index.js";
import db from "../../config/db.js";
import { queryRun } from "../../utils/query.js";
import {
	expectEnvelope,
	getTimeSlotId,
	getUserId,
	HIKER_USER_1,
	initSchema,
	loginAsRole,
	resetDb,
	SLOTS,
} from "../helpers/helpers.js";

const NOW = "2027-03-09T12:30:00.000Z";
const SOURCE_WEEK = "2027-03-10T12:00:00.000Z";
const FIRST_TARGET_WEEK = "2027-03-22T12:00:00.000Z";
const SOURCE_MENU = "Lunch menu";

beforeAll(initSchema);
beforeEach(async () => {
	await resetDb();
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date(NOW));
});
afterEach(() => vi.useRealTimers());
afterAll(() => db.close());

async function book(agent, timeSlotId) {
	const userId = await getUserId(HIKER_USER_1.email);
	return agent.post("/api/reservations").send({
		userId,
		timeSlotId,
		partySize: 2,
		dietaryRequirements: [],
	});
}

describe("GET /api/timeslots/weekly-schedule", () => {
	it("requires an employee or warden session", async () => {
		const anonymousResponse = await request(app)
			.get("/api/timeslots/weekly-schedule")
			.query({ fromDate: SOURCE_WEEK, toDate: "2027-03-20T12:00:00.000Z" });
		expect(anonymousResponse.status).toBe(401);
		expectEnvelope(anonymousResponse, false);

		const hikerResponse = await (await loginAsRole("hiker"))
			.get("/api/timeslots/weekly-schedule")
			.query({ fromDate: SOURCE_WEEK, toDate: "2027-03-20T12:00:00.000Z" });
		expect(hikerResponse.status).toBe(403);
		expectEnvelope(hikerResponse, false);
	});

	it.each([
		["missing dates", {}],
		["an invalid date", { fromDate: "not-a-date", toDate: "2027-03-20T12:00:00.000Z" }],
	])("answers 422 for %s", async (_description, query) => {
		const res = await (await loginAsRole("employee"))
			.get("/api/timeslots/weekly-schedule")
			.query(query);

		expect(res.status).toBe(422);
		expectEnvelope(res, false);
	});

	it("answers 400 when fromDate is after toDate", async () => {
		const res = await (await loginAsRole("employee"))
			.get("/api/timeslots/weekly-schedule")
			.query({ fromDate: "2027-03-20T12:00:00.000Z", toDate: SOURCE_WEEK });

		expect(res.status).toBe(400);
		expectEnvelope(res, false);
	});

	it("returns the weeks in the inclusive range and whether they contain timeslots or reservations", async () => {
		const sourceSlotId = await getTimeSlotId(SLOTS[0].startISO);
		const reservationResponse = await book(await loginAsRole("hiker"), sourceSlotId);
		expect(reservationResponse.status).toBe(201);

		const res = await (await loginAsRole("employee"))
			.get("/api/timeslots/weekly-schedule")
			.query({ fromDate: SOURCE_WEEK, toDate: "2027-03-20T12:00:00.000Z" });

		expect(res.status).toBe(200);
		expectEnvelope(res, true);
		expect(res.body.data).toEqual([
			{
				weekStartDate: "2027-03-08T00:00:00.000Z",
				hasTimeslots: true,
				hasReservations: true,
			},
			{
				weekStartDate: "2027-03-15T00:00:00.000Z",
				hasTimeslots: false,
				hasReservations: false,
			},
		]);
	});
});

describe("POST /api/timeslots/copy-schedule", () => {
	it("requires an employee or warden session", async () => {
		const body = { fromDate: SOURCE_WEEK, toDates: [FIRST_TARGET_WEEK], copyMenus: false };
		const anonymousResponse = await request(app).post("/api/timeslots/copy-schedule").send(body);
		expect(anonymousResponse.status).toBe(401);
		expectEnvelope(anonymousResponse, false);

		const hikerResponse = await (await loginAsRole("hiker"))
			.post("/api/timeslots/copy-schedule")
			.send(body);
		expect(hikerResponse.status).toBe(403);
		expectEnvelope(hikerResponse, false);
	});

	it.each([
		["missing fields", {}],
		["a missing copyMenus flag", { fromDate: SOURCE_WEEK, toDates: [FIRST_TARGET_WEEK] }],
		["a non-boolean copyMenus flag", { fromDate: SOURCE_WEEK, toDates: [FIRST_TARGET_WEEK], copyMenus: "yes" }],
		["an invalid source date", { fromDate: "not-a-date", toDates: [FIRST_TARGET_WEEK], copyMenus: false }],
		["an empty list of target dates", { fromDate: SOURCE_WEEK, toDates: [], copyMenus: false }],
		["an invalid target date", { fromDate: SOURCE_WEEK, toDates: ["not-a-date"], copyMenus: false }],
	])("answers 422 for %s", async (_description, body) => {
		const res = await (await loginAsRole("employee"))
			.post("/api/timeslots/copy-schedule")
			.send(body);

		expect(res.status).toBe(422);
		expectEnvelope(res, false);
	});

	it("answers 404 when the source week has no timeslots", async () => {
		const res = await (await loginAsRole("employee"))
			.post("/api/timeslots/copy-schedule")
			.send({ fromDate: "2027-03-16T12:00:00.000Z", toDates: [FIRST_TARGET_WEEK], copyMenus: false });

		expect(res.status).toBe(404);
		expectEnvelope(res, false);
	});

	it("answers 400 when a target week is in the past", async () => {
		const res = await (await loginAsRole("employee"))
			.post("/api/timeslots/copy-schedule")
			.send({ fromDate: SOURCE_WEEK, toDates: ["2027-03-10T12:00:00.000Z"], copyMenus: false });

		expect(res.status).toBe(400);
		expectEnvelope(res, false);
	});

	it("answers 409 when a target week contains reservations", async () => {
		const employee = await loginAsRole("employee");
		const slotResponse = await employee.post("/api/timeslots").send({
			startDateTime: "2027-03-23T12:30:00.000Z",
			endDateTime: "2027-03-23T14:30:00.000Z",
			tables: [{ tableNumber: 1, totalSeats: 4 }],
			menuText: "Lunch",
		});
		expect(slotResponse.status).toBe(201);

		const targetSlotId = await getTimeSlotId("2027-03-23T12:30:00.000Z");
		const reservationResponse = await book(await loginAsRole("hiker"), targetSlotId);
		expect(reservationResponse.status).toBe(201);

		const res = await employee.post("/api/timeslots/copy-schedule").send({
			fromDate: SOURCE_WEEK,
			toDates: [FIRST_TARGET_WEEK],
			copyMenus: false,
		});

		expect(res.status).toBe(409);
		expectEnvelope(res, false);
	});

	it.each([true, false])("copies the schedule and handles menus when copyMenus is %s", async (copyMenus) => {
		await queryRun("UPDATE timeSlots SET menu = ? WHERE startDateTime = ?", [
			SOURCE_MENU,
			SLOTS[0].startISO,
		]);

		const employee = await loginAsRole("employee");
		const res = await employee.post("/api/timeslots/copy-schedule").send({
			fromDate: SOURCE_WEEK,
			toDates: [FIRST_TARGET_WEEK, "2027-03-29T12:00:00.000Z"],
			copyMenus,
		});

		expect(res.status).toBe(201);
		expectEnvelope(res, true);
		expect(res.body.data).toBeNull();

		const copiedSlots = await request(app)
			.get("/api/timeslots")
			.query({ from: "2027-03-22T00:00:00.000Z", to: "2027-04-04T23:59:59Z" });
		expect(copiedSlots.status).toBe(200);
		expectEnvelope(copiedSlots, true);

		const expectedSlots = [14, 21]
			.flatMap((days) => SLOTS.map((slot, index) => ({
				startDateTime: new Date(slot.start + days * 24 * 60 * 60 * 1000).toISOString(),
				endDateTime: new Date(slot.end + days * 24 * 60 * 60 * 1000).toISOString(),
				freeSeats: slot.totalSeats,
				menu: copyMenus && index === 0 ? SOURCE_MENU : undefined,
			})))
			.sort((a, b) => a.startDateTime.localeCompare(b.startDateTime));
		expect(copiedSlots.body.data.map(({ startDateTime, endDateTime, freeSeats, menu }) => ({
			startDateTime,
			endDateTime,
			freeSeats,
			menu,
		}))).toEqual(expectedSlots);
	});
});