import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import request from "supertest";
const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));
import app from "../../index.js";
import db from "../../config/db.js";
import {
	initSchema, resetDb, loginAsRole, getUserId, getTimeSlotId, getReservations, getAssignments, getFreeSeats,
	expectSeatsConsistent, freezeTime, muteConsoleError, expectEnvelope, SLOTS, EMPLOYEE_USER, WARDEN_USER, HIKER_USER_1, HIKER_USER_2
} from "../helpers/helpers.js";

const [S1, S2] = SLOTS;
const NOW = "2027-03-09T12:30:00.000Z";
const HOUR = 3600e3;
 
let slot1, slot2;
async function book(agent, timeSlotId, partySize) {
	const meRes = (await agent.get("/api/auth/me"));
	const userId = meRes.status === 401
		? await getUserId(HIKER_USER_1.email)
		: meRes.body.data.userId;
	return agent.post("/api/reservations").send({ userId, timeSlotId, partySize, dietaryRequirements: [] });
}

beforeAll(initSchema);
beforeEach(async () => {
	muteConsoleError();
	await resetDb();
	sendMail.mockResolvedValue({ messageId: "test-id", accepted: [], rejected: [] });
	freezeTime(NOW);
	slot1 = await getTimeSlotId(S1.startISO);
	slot2 = await getTimeSlotId(S2.startISO);
});
afterEach(() => vi.useRealTimers());
afterAll(() => db.close());

async function expectNothingBooked() {
	expect(await getReservations()).toEqual([]);
	expect(await getFreeSeats(slot1)).toBe(S1.totalSeats);
}

describe("POST /api/reservations - authentication", () => {
	it("401 without a session, and nothing is booked", async () => {
		const res = await book(request(app), slot1, 2);

		expect(res.status).toBe(401);
		expectEnvelope(res, false);
		await expectNothingBooked();
	});
});

describe("POST /api/reservations - input validation", () => {
	it.each([
		["a timeSlotId that is not a number", { timeSlotId: "abc", partySize: 2, dietaryRequirements: [] }],
		["a partySize of 0", { timeSlotId: 1, partySize: 0, dietaryRequirements: [] }],
		["a partySize that is not a number", { timeSlotId: 1, partySize: "many", dietaryRequirements: [] }],
		["dietary requirements not an array", { timeSlotId: 1, partySize: "many", dietaryRequirements: "not_an_array" }],
		["dietary requirements not an array (2)", { timeSlotId: 1, partySize: "many", dietaryRequirements: {} }],
		["dietary requirements not an array of objects", { timeSlotId: 1, partySize: "many", dietaryRequirements: [1, 2, 3] }],
		["dietary requirements empty but allergies true", { timeSlotId: 1, partySize: "many", dietaryRequirements: [] }],
	])("422 for %s", async (_label, body) => {
		const agent = await loginAsRole("hiker");
		const res = await agent.post("/api/reservations").send(body);

		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		await expectNothingBooked();
	});

	it.each([
		["the body is empty", () => ({})],
		["userId is missing", () => ({ timeSlotId: slot1, partySize: 1, dietaryRequirements: [] })],
		["timeSlotId is missing", (me) => ({ userId: me, partySize: 1, dietaryRequirements: [] })],
		["partySize is missing", (me) => ({ userId: me, timeSlotId: 1, dietaryRequirements: [] })],
		["dietaryRequirements is missing", (me) => ({ userId: me, timeSlotId: 1, partySize: 1 })],
	])("422 when %s, and nothing is booked", async (_label, makeBody) => {
		const agent = await loginAsRole("hiker");
		const me = (await agent.get("/api/auth/me")).body.data.userId;

		const res = await agent.post("/api/reservations").send(makeBody(me));

		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		await expectNothingBooked();
	});

	it("a hiker cannot book on behalf of another user", async () => {
		const agent = await loginAsRole("hiker");
		const otherUser = await getUserId(HIKER_USER_2.email);
		const res = await agent.post("/api/reservations").send(
			{ timeSlotId: slot1, partySize: 2, userId: otherUser, dietaryRequirements: [] });

		expect(res.status).toBe(400);
		await expectNothingBooked();
	});

	it("404 when the time slot does not exist", async () => {
		const agent = await loginAsRole("hiker");
		const res = await book(agent, 9999, 2);

		expect(res.status).toBe(404);
		expectEnvelope(res, false);
		await expectNothingBooked();
	});
});

describe("POST /api/reservations - success", () => {
	it("201 and the id of a reservation owned by the logged user", async () => {
		const agent = await loginAsRole("hiker");
		const res = await book(agent, slot1, 4);

		expect(res.status).toBe(201);
		expectEnvelope(res, true);
		expect(await getReservations()).toEqual([
			{ reservId: res.body.data, userId: await getUserId(HIKER_USER_1.email), timeSlotId: slot1, 
				partySize: 4, dietaryRequirements: "[]", temporaryHikerName: null, temporaryHikerPhone: null,
				cancelledAt: null },
		]);
	});

	it("takes exactly partySize seats and keeps seats and assignments consistent", async () => {
		const agent = await loginAsRole("hiker");
		const res = await book(agent, slot1, 5);

		expect(await getFreeSeats(slot1)).toBe(S1.totalSeats - 5);
		const assignments = await getAssignments(res.body.data);
		expect(assignments.reduce((sum, a) => sum + a.occupiedSeats, 0)).toBe(5);
		await expectSeatsConsistent(slot1);
	});

	it("the public slot endpoints show the new number of free seats", async () => {
		const agent = await loginAsRole("hiker");
		await book(agent, slot1, 5);

		const one = await request(app).get(`/api/timeslots/${S1.startISO}`);
		expect(one.body.data.freeSeats).toBe(S1.totalSeats - 5);
		
		let expectedFreeSeats = SLOTS.map(slot => slot.totalSeats);
		expectedFreeSeats[0] -= 5;
		const all = await request(app).get("/api/timeslots");
		expect(all.body.data.map((s) => s.freeSeats)).toEqual(expectedFreeSeats);
	});

	it("different users can book the same slot", async () => {
		await book(await loginAsRole("hiker"), slot1, 3).then((r) => expect(r.status).toBe(201));
		await book(await loginAsRole("hiker2"), slot1, 4).then((r) => expect(r.status).toBe(201));

		expect(await getFreeSeats(slot1)).toBe(S1.totalSeats - 7);
		expect(await getReservations()).toHaveLength(2);
		await expectSeatsConsistent(slot1);
	});

	it("the same user can book different slots", async () => {
		const agent = await loginAsRole("hiker");

		expect((await book(agent, slot1, 2)).status).toBe(201);
		expect((await book(agent, slot2, 2)).status).toBe(201);
	});

	it("a party as big as all the free seats of the slot fits", async () => {
		const res = await book(await loginAsRole("hiker"), slot1, S1.totalSeats);

		expect(res.status).toBe(201);
		expect(await getFreeSeats(slot1)).toBe(0);
		await expectSeatsConsistent(slot1);
	});

	// After registration, the session stores just the id, so req.user.usrId is undefined 
	it("a user can book right after registering (the automatic login works)", async () => {
		const agent = request.agent(app);
		await agent.post("/api/auth/register").send({
			email: "new.hiker@example.com", password: "s3cret!!", fullName: "New Hiker",
			phone: "+39 333 1112222", notes: "n", emergencyContact: "e",
		}).expect(201);

		const res = await book(agent, slot1, 2);
		expect(res.status).toBe(201);
	});
});

describe("POST /api/reservations - employee bookings", () => {
	const reserveFor = (agent, fields) => agent.post("/api/reservations").send({
		timeSlotId: slot1, partySize: 2, dietaryRequirements: [], ...fields,
	});

	it("creates a hiker, finds them, and books before they have set a password", async () => {
		freezeTime(S1.start - HOUR);
		const employee = await loginAsRole("employee");
		const profile = {
			fullName: "Lee Smith", email: "lee@example.com", phone: "+39 333 1112222",
			notes: null, emergencyContact: null,
		};
		const created = await employee.post("/api/users").send(profile).expect(201);
		const { userId } = created.body.data;
		expect(created.body.data.mustChangePassword).toBe(true);
		const found = await employee.get("/api/users/search").query({ value: profile.email }).expect(200);
		expect(found.body.data).toMatchObject([{ userId }]);
		sendMail.mockClear();

		const booking = await reserveFor(employee, { userId: found.body.data[0].userId }).expect(201);
		expect(await getReservations()).toEqual([{
			reservId: booking.body.data, userId, timeSlotId: slot1, partySize: 2,
			dietaryRequirements: "[]", temporaryHikerName: null, temporaryHikerPhone: null, cancelledAt: null
		}]);
		expect(await getFreeSeats(slot1)).toBe(S1.totalSeats - 2);
		await expectSeatsConsistent(slot1);
		expect(sendMail).toHaveBeenCalledTimes(1);
		expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: profile.email }));
	});

	it("keeps separate temporary bookings for the same employee and slot without creating accounts", async () => {
		const employee = await loginAsRole("employee");
		const userId = EMPLOYEE_USER.userId;
		const first = await reserveFor(employee, { userId, tmpHikerName: "River Guest" }).expect(201);
		const second = await reserveFor(employee, {
			userId, tmpHikerName: "  Trail Guest  ", tmpHikerPhone: "+393331234567",
		}).expect(201);

		expect(await getReservations()).toMatchObject([
			{ reservId: first.body.data, userId, temporaryHikerName: "River Guest", temporaryHikerPhone: null },
			{ reservId: second.body.data, userId, temporaryHikerName: "Trail Guest", temporaryHikerPhone: "+393331234567" },
		]);
		const guests = await employee.get("/api/users/search").query({ value: "Guest" }).expect(200);
		expect(guests.body.data).toEqual([]);
		expect(await getFreeSeats(slot1)).toBe(S1.totalSeats - 4);
		await expectSeatsConsistent(slot1);
		expect(sendMail).not.toHaveBeenCalled();
	});

	it("rejects an employee booking when the selected hiker already booked the slot", async () => {
		const hiker = await loginAsRole("hiker");
		const first = await book(hiker, slot1, 3);
		expect(first.status).toBe(201);
		sendMail.mockClear();
		const employee = await loginAsRole("employee");
		await reserveFor(employee, { userId: HIKER_USER_1.userId }).expect(409);
		expect(await getReservations()).toMatchObject([{ reservId: first.body.data, partySize: 3 }]);
		expect(await getFreeSeats(slot1)).toBe(S1.totalSeats - 3);
		await expectSeatsConsistent(slot1);
		expect(sendMail).not.toHaveBeenCalled();
	});

	it.each([
		["a registered and a temporary hiker together", { userId: HIKER_USER_1.userId, tmpHikerName: "Lee" }, 400],
		["a phone without a name", { userId: EMPLOYEE_USER.userId, tmpHikerPhone: "+393331234567" }, 400],
		["no hiker selected", { userId: EMPLOYEE_USER.userId }, 400],
		["a temporary booking under another staff account", { userId: WARDEN_USER.userId, tmpHikerName: "Lee" }, 400],
		["a blank temporary name", { userId: EMPLOYEE_USER.userId, tmpHikerName: "   " }, 422],
		["an unknown hiker", { userId: 9999 }, 404],
		["a temporary party exceeding capacity", { userId: EMPLOYEE_USER.userId, tmpHikerName: "Lee", partySize: S1.totalSeats + 1 }, 400],
	])("rejects %s without reserving seats or emailing anyone", async (_, fields, status) => {
		const employee = await loginAsRole("employee");
		const res = await reserveFor(employee, fields).expect(status);
		expectEnvelope(res, false);
		await expectNothingBooked();
		expect(sendMail).not.toHaveBeenCalled();
	});
});

describe("POST /api/reservations - one reservation per user per slot", () => {
	it("409 on the second booking of the same slot, and nothing else changes", async () => {
		const agent = await loginAsRole("hiker");
		expect((await book(agent, slot1, 2)).status).toBe(201);
		const res = await book(agent, slot1, 3);
		expect(res.status).toBe(409);
		expectEnvelope(res, false);
		expect(await getReservations()).toHaveLength(1);
		expect(await getFreeSeats(slot1)).toBe(S1.totalSeats - 2);
	});
});

describe("POST /api/reservations - 2 hours rule", () => {
	const START = Date.parse(S1.startISO);
	const at = (msBeforeStart) => freezeTime(START - msBeforeStart);

	it("accepted exactly 2 hours before the start", async () => {
		const agent = await loginAsRole("hiker");
		at(2 * HOUR);

		expect((await book(agent, slot1, 2)).status).toBe(201);
	});

	it("refused 1 second after the 2-hours limit, and nothing is booked", async () => {
		const agent = await loginAsRole("hiker");
		at(2 * HOUR - 1000);

		const res = await book(agent, slot1, 2);

		expect(res.status).toBe(400);
		expectEnvelope(res, false);
		expect(res.body.message).toMatch(/2 hours/);
		await expectNothingBooked();
	});

	it("refused when the slot has already started", async () => {
		const agent = await loginAsRole("hiker");
		at(-60e3);

		expect((await book(agent, slot1, 2)).status).toBe(400);
		await expectNothingBooked();
	});
});

describe("POST /api/reservations - email notification", () => {
	it("sends a confirmation email containing the rendered HTML template", async () => {
		const agent = await loginAsRole("hiker");

		sendMail.mockClear();

		const partySize = 3;
		const res = await book(agent, slot1, partySize);
		expect(res.status).toBe(201);

		expect(sendMail).toHaveBeenCalledTimes(1);

		const mailPayload = sendMail.mock.calls[0][0];

		expect(mailPayload).toMatchObject({
			to: HIKER_USER_1.email, // "funnyhiker.82@gmail.com"
			subject: "Reservation Confirmation",
			text: expect.stringContaining("confirmed"),
		});

		expect(mailPayload.html).toContain(HIKER_USER_1.fullName); // "Paola Bianchi"
		expect(mailPayload.html).toContain(`<strong>Party size:</strong> ${partySize}`);
		
		expect(mailPayload.html).toContain(`<strong>Reservation number:</strong> ${res.body.data}`);
	});

	it("does not send an email if the validation fails", async () => {
		const agent = await loginAsRole("hiker");
		sendMail.mockClear();

		// Prenotazione fallita (es. partySize 0)
		const res = await book(agent, slot1, 0);
		expect(res.status).toBe(422);

		expect(sendMail).not.toHaveBeenCalled();
	});
});