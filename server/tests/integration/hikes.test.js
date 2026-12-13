import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from "vitest";
import request from "supertest";
import app from "../../index.js";
import db from "../../config/db.js";
import { queryGet, queryRun } from "../../utils/query.js";
import { dateToStringISO } from "../../utils/dateTimeFormatter.js";
import {
	initSchema, resetDb, expectEnvelope, freezeTime, loginAs,
	HIKER_USER_1, HIKER_USER_2,
	toBeDBId,
} from "../helpers/helpers.js";


const BEFORE_ALL_HIKES = "2027-03-09T12:30:00Z";
const DATE_1 = "2027-03-20T12:00:00.000Z";
const DATE_2 = "2027-03-21T14:00:00.000Z";
const DATE_3 = "2027-03-21T14:00:00.000Z";
const DATE_4 = "2027-03-21T14:00:00.000Z";

const loginHiker1 = () => loginAs(HIKER_USER_1.email, HIKER_USER_1.password);
const loginHiker2 = () => loginAs(HIKER_USER_2.email, HIKER_USER_2.password);

const UNASSIGNED_HIKE_1 = (from, to) => {
	return {
		plannedStartDateTime: new Date(from).toISOString(),
		expectedReturnDateTime: new Date(to).toISOString(),
		destination: "Bear waterfall",
		route: "Via the Chiaretto lake.",
		passagePoints: [],
		actualReturnDateTime: null
	};
}

const UNASSIGNED_HIKE_2 = (from, to) => {
	return {
		plannedStartDateTime: new Date(from).toISOString(),
		expectedReturnDateTime: new Date(to).toISOString(),
		destination: "Crimson flowers field",
		route: "Via the Chiaretto lake, but on the intermediate difficulty path.",
		passagePoints: [],
		actualReturnDateTime: null
	};
}

const UNASSIGNED_HIKE_WITH_PASSAGE_POINTS = (from, to) => {
	return {
		plannedStartDateTime: new Date(from).toISOString(),
		expectedReturnDateTime: new Date(to).toISOString(),
		destination: "Some cool rock",
		route: "Into the wilds",
		passagePoints: [
			"Bear waterfall",
			"Crossroad B2",
			"My cousin's hut"
		],
		actualReturnDateTime: null
	};
}

async function storedMenu(slotOrStartISO) {
	const start = typeof slotOrStartISO === "string" ? slotOrStartISO : slotOrStartISO.startISO;
	const row = await queryGet("SELECT menu FROM timeSlots WHERE startDateTime = ?", [start]);
	return row === undefined ? undefined : row.menu;
}

async function getHikeRow(userId, start) {
	return queryGet("SELECT * FROM hikes WHERE plannedStartDateTime = ?", [dateToStringISO(new Date(start))]);
}

async function writeHikeFromFields(userId, plannedStartDateTime, expectedReturnDateTime, destination,
	route, passagePoints = [], actualReturnDateTime = null) {
	await queryRun(`INSERT INTO HIKES 
		(userId, destination, route, passagePoints, plannedStartDateTime, expectedReturnDateTime, actualReturnDateTime)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		 [userId, destination, route, JSON.stringify(passagePoints), plannedStartDateTime,
			expectedReturnDateTime, actualReturnDateTime]);
}

async function writeHikeFromHikeObj(userId, hike) {
	await writeHikeFromFields(
		userId,
		hike.plannedStartDateTime,
		hike.expectedReturnDateTime,
		hike.destination,
		hike.route,
		hike.passagePoints,
		hike.actualReturnDateTime
	);
}

beforeAll(initSchema);
beforeEach(async () => {
	await resetDb();
	freezeTime(BEFORE_ALL_HIKES);
});
afterEach(() => vi.useRealTimers());
afterAll(() => db.close());
expect.extend({ toBeDBId });

describe("GET /api/hikes", () => {
    it("GET /api/hikes returns the correct data for hikes", async () => {
		let expectedHike1 = UNASSIGNED_HIKE_1(DATE_1, DATE_2);
		let expectedHike2 = UNASSIGNED_HIKE_2(DATE_2, DATE_3);
		expectedHike2.actualReturnDateTime = DATE_4;

		await writeHikeFromHikeObj(HIKER_USER_1.userId, expectedHike1);
		await writeHikeFromHikeObj(HIKER_USER_1.userId, expectedHike2);

		expectedHike1.hikerId = HIKER_USER_1.userId;
		expectedHike1.hikerFullName = HIKER_USER_1.fullName;
		expectedHike1.hikeId = expect.toBeDBId();
		
		expectedHike2.hikerId = HIKER_USER_1.userId;
		expectedHike2.hikerFullName = HIKER_USER_1.fullName;
		expectedHike2.hikeId = expect.toBeDBId();
		
		const agent = await loginHiker1();
		const res = await agent.get(`/api/hikes`);
		
		expect(res.status).toBe(200);
		expectEnvelope(res, true);
		expect(res.body.data).toHaveLength(2);
		const actualHike1 = res.body.data.find(
			hike => hike.destination === expectedHike1.destination
		)
		const actualHike2 = res.body.data.find(
			hike => hike.destination === expectedHike2.destination
		)
		expect(actualHike2).toEqual(expectedHike2);
	});

	it ("GET /api/hikes returns empty array if no hikes are present", async () => {
		const agent = await loginHiker1();
		const res = await agent.get(`/api/hikes`);
		
		expect(res.status).toBe(200);
		expectEnvelope(res, true);
		expect(res.body.data).toHaveLength(0);
	});

	it ("GET /api/hikes returns 401 if no login is done", async () => {
		const res = await request(app).get(`/api/hikes`);
		
		expect(res.status).toBe(401);
		expectEnvelope(res, false);
	});
});

// describe("POST /api/hikes", () => {
	// TODO:
	// - happy path
	// - wrong fields in body
	// - no hikes
	// - no login
	// - time overlap
	// - in the past
	// - DB row written correctly
// });

// for the future
// describe("GET /api/hikes/active", () => {
// });


// describe("PATCH /api/hikes", () => {
// });


