import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import request from "supertest";
const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));
import app from "../../index.js";
import db from "../../config/db.js";
import {
	initSchema, resetDb, loginAsRole, getUserId, getTimeSlotId, getReservations, getAssignments, getFreeSeats,
	expectSeatsConsistent, freezeTime, muteConsoleError, expectEnvelope, SLOTS, HIKER_USER_1
} from "../helpers/helpers.js";

const [S1] = SLOTS;
const NOW = "2027-03-09T12:30:00.000Z";
let slotId;

async function book(agent, timeSlotId = slotId, partySize = 4) {
	const userId = await getUserId(HIKER_USER_1.email);
	return agent.post("/api/reservations").send({
		userId, timeSlotId, partySize, dietaryRequirements: [],
	});
}

beforeAll(initSchema);
beforeEach(async () => {
	muteConsoleError();
	await resetDb();
	sendMail.mockResolvedValue({ messageId: "test-id", accepted: [], rejected: [] });
	freezeTime(NOW);
	slotId = await getTimeSlotId(S1.startISO);
});
afterEach(() => vi.useRealTimers());
afterAll(() => db.close());

describe("DELETE /api/reservations/:id - authentication and validation", () => {
	it("401 without a session", async () => {
		const res = await request(app).delete("/api/reservations/1");

		expect(res.status).toBe(401);
		expectEnvelope(res, false);
		expect(await getReservations()).toEqual([]);
	});

	it.each(["not-an-id", "0"])("422 for invalid reservation id %s", async (id) => {
		const agent = await loginAsRole("hiker");
		const res = await agent.delete(`/api/reservations/${id}`);

		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		expect(await getReservations()).toEqual([]);
	});
});

describe("DELETE /api/reservations/:id - success", () => {
	it("soft-deletes the owner's reservation, removes assignments, and releases its seats", async () => {
		const agent = await loginAsRole("hiker");
		const booking = await book(agent);
		expect(booking.status).toBe(201);
		const reservId = booking.body.data;
		expect(await getFreeSeats(slotId)).toBe(S1.totalSeats - 4);
		expect(await getAssignments(reservId)).not.toEqual([]);

		const res = await agent.delete(`/api/reservations/${reservId}`);

		expect(res.status).toBe(200);
		expectEnvelope(res, true);
		expect(res.body.data).toBeNull();
		expect(res.body.message).toBe("Reservation successfully cancelled");
		expect(await getReservations()).toMatchObject([
			{ reservId, cancelledAt: NOW },
		]);
		expect(await getAssignments(reservId)).toEqual([]);
		expect(await getFreeSeats(slotId)).toBe(S1.totalSeats);
		await expectSeatsConsistent(slotId);
	});
});

describe("DELETE /api/reservations/:id - refused cancellation", () => {
	it("404 when the reservation does not exist", async () => {
		const agent = await loginAsRole("hiker");
		const res = await agent.delete("/api/reservations/9999");

		expect(res.status).toBe(404);
		expectEnvelope(res, false);
		expect(await getReservations()).toEqual([]);
	});

	it("403 when the reservation belongs to another user, without changing it", async () => {
		const owner = await loginAsRole("hiker");
		const booking = await book(owner);
		const assignments = await getAssignments(booking.body.data);
		const otherUser = await loginAsRole("hiker2");

		const res = await otherUser.delete(`/api/reservations/${booking.body.data}`);

		expect(res.status).toBe(403);
		expectEnvelope(res, false);
		expect((await getReservations())[0].cancelledAt).toBeNull();
		expect(await getAssignments(booking.body.data)).toEqual(assignments);
		expect(await getFreeSeats(slotId)).toBe(S1.totalSeats - 4);
		await expectSeatsConsistent(slotId);
	});

	it("404 when the reservation has already been cancelled", async () => {
		const agent = await loginAsRole("hiker");
		const booking = await book(agent);
		const reservId = booking.body.data;
		await agent.delete(`/api/reservations/${reservId}`).expect(200);

		const res = await agent.delete(`/api/reservations/${reservId}`);

		expect(res.status).toBe(404);
		expectEnvelope(res, false);
		expect((await getReservations())[0].cancelledAt).toBe(NOW);
		expect(await getAssignments(reservId)).toEqual([]);
		expect(await getFreeSeats(slotId)).toBe(S1.totalSeats);
	});

	it("400 when the time slot has already started, without changing the reservation", async () => {
		const agent = await loginAsRole("hiker");
		const booking = await book(agent);
		const reservId = booking.body.data;
		const assignments = await getAssignments(reservId);
		freezeTime(S1.start + 60e3);

		const res = await agent.delete(`/api/reservations/${reservId}`);

		expect(res.status).toBe(400);
		expectEnvelope(res, false);
		expect((await getReservations())[0].cancelledAt).toBeNull();
		expect(await getAssignments(reservId)).toEqual(assignments);
		expect(await getFreeSeats(slotId)).toBe(S1.totalSeats - 4);
		await expectSeatsConsistent(slotId);
	});
});
