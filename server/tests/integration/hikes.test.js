import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from "vitest";
import request from "supertest";
import app from "../../index.js";
import db from "../../config/db.js";
import { queryAll, queryGet, queryRun } from "../../utils/query.js";
import { dateToStringISO } from "../../utils/dateTimeFormatter.js";
import {
	initSchema, resetDb, expectEnvelope, freezeTime, loginAs,
	HIKER_USER_1, HIKER_USER_2,
	toBeDBId,
	loginAsRole,
} from "../helpers/helpers.js";


const BEFORE_ALL_HIKES = "2027-03-09T12:30:00.000Z";
const DATE_1 = "2027-03-20T12:00:00.000Z";
const DATE_BETWEEN_1_AND_2 = "2027-03-20T18:00:00.000Z";
const DATE_2 = "2027-03-21T14:00:00.000Z";
const DATE_BETWEEN_2_AND_3 = "2027-03-22T16:21:00.000Z";
const DATE_3 = "2027-03-23T16:21:00.000Z";
const DATE_BETWEEN_3_AND_4 = "2027-03-24T12:20:00.000Z";
const DATE_4 = "2027-03-25T20:20:00.000Z";

const loginHiker1 = () => loginAs(HIKER_USER_1.email, HIKER_USER_1.password);

const getAssignedHike = (unassignedHikeObj, userObj) => {
	let hikeCpy = {...unassignedHikeObj};
	hikeCpy.hikerId = userObj.userId;
	hikeCpy.hikerFullName = userObj.fullName;

	return hikeCpy;
}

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

async function getAllHikeRows() {
	return queryAll("SELECT * FROM hikes", []);
}

async function getHikeRows(startDateTime, userId) {
	let params = [new Date(startDateTime).toISOString()];
	let sql = "SELECT * FROM hikes WHERE plannedStartDateTime = ?";

	if (userId !== undefined && userId !== null) {
		sql += " AND userId = ?";
		params.push(userId);
	}

	return queryAll(sql, params);
}

async function getHikeRowById(hikeId) {
	return queryGet("SELECT * FROM hikes WHERE hikeId = ?", [hikeId]);
}

async function writeHikeFromFields(userId, plannedStartDateTime, expectedReturnDateTime, destination,
	route, passagePoints = [], actualReturnDateTime = null) {
	const result = await queryRun(`INSERT INTO HIKES 
		(userId, destination, route, passagePoints, plannedStartDateTime, expectedReturnDateTime, actualReturnDateTime)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		 [userId, destination, route, JSON.stringify(passagePoints), plannedStartDateTime,
			expectedReturnDateTime, actualReturnDateTime]);
	return result.lastID;
}

async function writeHikeFromHikeObj(userId, hike) {
	return await writeHikeFromFields(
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
		let expectedHike3 = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_3, DATE_4);
		expectedHike2.actualReturnDateTime = DATE_4;

		await writeHikeFromHikeObj(HIKER_USER_1.userId, expectedHike1);
		await writeHikeFromHikeObj(HIKER_USER_1.userId, expectedHike2);

		// to test that only this user hikes are retrieved
		await writeHikeFromHikeObj(HIKER_USER_2.userId, expectedHike3);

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
		expect(actualHike1).toEqual(expectedHike1);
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

describe("POST /api/hikes", () => {
	// happy path (DB also written correctly)
	it.each([
		UNASSIGNED_HIKE_1(DATE_1, DATE_2),
		UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_3, DATE_4)
	])
	("POST /api/hikes everything goes smooth when request is correct", async (expectedHike) => {
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: expectedHike.destination,
			route: expectedHike.route,
			passagePoints: expectedHike.passagePoints,
			plannedStartDateTime: expectedHike.plannedStartDateTime,
			expectedReturnDateTime: expectedHike.expectedReturnDateTime
		});
		expect(res.status).toBe(201);
		expectEnvelope(res, true);
		expect(res.body.data).toEqual(1);
		expect(await getHikeRows(expectedHike.plannedStartDateTime)).toHaveLength(1);
	});

	// wrong destination
	it.each([
		null,
		undefined,
		"",
		12,
		{ description: "some string" }
	])
	("POST /api/hikes 422 when providing invalid body fields", async (destination) => {
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_1, DATE_2);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: destination,
			route: hike.route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime
		});
		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		expect(await getAllHikeRows()).toHaveLength(0);
	});


	// wrong route
	it.each([
		null,
		undefined,
		"",
		12,
		{ description: "some string" }
	])
	("POST /api/hikes 422 when providing invalid body fields", async (route) => {
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_1, DATE_2);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: hike.destination,
			route: route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime
		});
		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		expect(await getAllHikeRows()).toHaveLength(0);
	});

	// wrong passage points
	it.each([
		null,
		undefined,
		"",
		12,
		[{ description: "some string"}],
		[1, 2],
		["", ""],
		["", "some string"],
	])
	("POST /api/hikes 422 when providing invalid body fields", async (passagePoints) => {
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_1, DATE_2);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: hike.destination,
			route: hike.route,
			passagePoints: passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime
		});
		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		expect(await getAllHikeRows()).toHaveLength(0);
	});

	// wrong planned start dateTime
	it.each([
		null,
		undefined,
		"",
		12,
		["2028-12-10T11:02:00.156Z"],
		"2028-12-10",
	])
	("POST /api/hikes 422 when providing invalid body fields", async (plannedStartDateTime) => {
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_1, DATE_2);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: hike.destination,
			route: hike.route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime
		});
		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		expect(await getAllHikeRows()).toHaveLength(0);
	});

	// wrong expected return dateTime
	it.each([
		null,
		undefined,
		"",
		12,
		["2028-12-10T11:02:00.156Z"],
		"2028-12-10",
	])
	("POST /api/hikes 422 when providing invalid body fields", async (expectedReturnDateTime) => {
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_1, DATE_2);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: hike.destination,
			route: hike.route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: expectedReturnDateTime
		});
		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		expect(await getAllHikeRows()).toHaveLength(0);
	});

	// additional body fields
	it("POST /api/hikes 422 when providing additional body fields", async () => {
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_1, DATE_2);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: hike.destination,
			route: hike.route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime,
			actualReturnDateTime: "2027-12-13T14:02:00.156Z"
		});
		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		expect(await getAllHikeRows()).toHaveLength(0);
	});

	// no login
	it("POST /api/hikes 401 when not logged", async () => {
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_1, DATE_2);
		const res = await request(app).post(`/api/hikes`).send({
			destination: hike.destination,
			route: hike.route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime,
		});
		expect(res.status).toBe(401);
		expectEnvelope(res, false);
		expect(await getAllHikeRows()).toHaveLength(0);
	});


	// time overlap
	it.each([
		[DATE_1, DATE_BETWEEN_2_AND_3],
		[DATE_BETWEEN_2_AND_3, DATE_4],
		[DATE_1, DATE_4],
		[DATE_BETWEEN_2_AND_3, DATE_3],
	])("POST /api/hikes 409 when overlap with another hike", async (from, to) => {
		await writeHikeFromHikeObj(HIKER_USER_1.userId,
			UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_2, DATE_BETWEEN_3_AND_4));
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(from, to);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: hike.destination,
			route: hike.route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime,
		});
		expect(res.status).toBe(409);
		expectEnvelope(res, false);
		expect(await getHikeRows(from)).toHaveLength(0);
	});

	// time overlap border checks
	it.each([
		[DATE_1, DATE_2],
		[DATE_3, DATE_4],
	])("POST /api/hikes 201 when no real overlap with another hike", async (from, to) => {
		await writeHikeFromHikeObj(HIKER_USER_1.userId,
			UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_2, DATE_3));
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(from, to);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: hike.destination,
			route: hike.route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime,
		});
		expect(res.status).toBe(201);
		expectEnvelope(res, true);
		expect(await getHikeRows(from)).toHaveLength(1);
	});

	// hike in the past
	it.each([
		[DATE_1, DATE_3],
		[DATE_2, DATE_3],
		[DATE_3, DATE_BETWEEN_2_AND_3],
	])("POST /api/hikes 400 when some dates are in the past or out of order", async (from, to) => {
		freezeTime(DATE_2);
		const hike = UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(from, to);
		const agent = await loginHiker1();
		const res = await agent.post(`/api/hikes`).send({
			destination: hike.destination,
			route: hike.route,
			passagePoints: hike.passagePoints,
			plannedStartDateTime: hike.plannedStartDateTime,
			expectedReturnDateTime: hike.expectedReturnDateTime,
		});
		expect(res.status).toBe(400);
		expectEnvelope(res, false);
		expect(await getHikeRows(from)).toHaveLength(0);
	});

});

describe("GET /api/hikes/active", () => {
	// get only hikes with no return dateTime set and for which start is in the past
	it("GET /api/hikes/active returns only the right hikes, and the correct data for hikes", async () => {
		let hike1 = getAssignedHike(UNASSIGNED_HIKE_1(DATE_1, DATE_BETWEEN_1_AND_2), HIKER_USER_1);
		hike1.actualReturnDateTime = DATE_2;
		let hike2 = getAssignedHike(UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_2, DATE_4), HIKER_USER_1);
		let hike3 = getAssignedHike(UNASSIGNED_HIKE_2(DATE_BETWEEN_1_AND_2, DATE_2), HIKER_USER_2);
		let hike4 = getAssignedHike(UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_BETWEEN_3_AND_4, DATE_4), HIKER_USER_2);

		await writeHikeFromHikeObj(HIKER_USER_1.userId, hike1);
		await writeHikeFromHikeObj(HIKER_USER_1.userId, hike2);
		await writeHikeFromHikeObj(HIKER_USER_2.userId, hike3);
		await writeHikeFromHikeObj(HIKER_USER_2.userId, hike4);

		// only hikes 2 and 3 are active and should be returned (hike 1 completed, hike 4 starts in the future)
		freezeTime(DATE_3);
		hike2.hikeId = expect.toBeDBId();
		hike3.hikeId = expect.toBeDBId();
		
		const agent = await loginAsRole("employee");
		const res = await agent.get(`/api/hikes/active`);
		
		expect(res.status).toBe(200);
		expectEnvelope(res, true);
		expect(res.body.data).toHaveLength(2);
		
		const actualHike2 = res.body.data.find(
			hike => hike.destination === hike2.destination
		)
		const actualHike3 = res.body.data.find(
			hike => hike.destination === hike3.destination
		)
		expect(actualHike2).toEqual(hike2);
		expect(actualHike3).toEqual(hike3);
	});

	// no active hikes
	it("GET /api/hikes/active returns empty array when no active hikes are present", async () => {
		let hike1 = getAssignedHike(UNASSIGNED_HIKE_1(DATE_1, DATE_BETWEEN_1_AND_2), HIKER_USER_1);
		hike1.actualReturnDateTime = DATE_2;
		let hike2 = getAssignedHike(UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_3, DATE_4), HIKER_USER_1);

		await writeHikeFromHikeObj(HIKER_USER_1.userId, hike1);
		await writeHikeFromHikeObj(HIKER_USER_1.userId, hike2);

		// no active hikes
		freezeTime(DATE_3);
		
		const agent = await loginAsRole("employee");
		const res = await agent.get(`/api/hikes/active`);
		
		expect(res.status).toBe(200);
		expectEnvelope(res, true);
		expect(res.body.data).toStrictEqual([]);
	});

	// no authentication
	it("GET /api/hikes/active rejects request with no authentication", async () => {
		let hike1 = getAssignedHike(UNASSIGNED_HIKE_1(DATE_1, DATE_BETWEEN_1_AND_2), HIKER_USER_1);
		let hike2 = getAssignedHike(UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_3, DATE_4), HIKER_USER_1);

		await writeHikeFromHikeObj(HIKER_USER_1.userId, hike1);
		await writeHikeFromHikeObj(HIKER_USER_1.userId, hike2);

		// active hike is just 1
		freezeTime(DATE_2);
		
		const res = await request(app).get(`/api/hikes/active`);
		
		expect(res.status).toBe(401);
		expectEnvelope(res, false);
		expect(res.body.data).toBe(null);
	});

	// role test
	it.each([
		["employee", 200, true],
		["warden", 200, true],
		["hiker", 403, false],
	])
	("GET /api/hikes/active works only for specified roles", async (role, expectedCode, expectedSuccess) => {
		let hike1 = getAssignedHike(UNASSIGNED_HIKE_1(DATE_1, DATE_BETWEEN_1_AND_2), HIKER_USER_1);
		let hike2 = getAssignedHike(UNASSIGNED_HIKE_WITH_PASSAGE_POINTS(DATE_3, DATE_4), HIKER_USER_1);

		await writeHikeFromHikeObj(HIKER_USER_1.userId, hike1);
		await writeHikeFromHikeObj(HIKER_USER_1.userId, hike2);

		// active hike is just 1
		freezeTime(DATE_2);
		
		const agent = await loginAsRole(role);
		const res = await agent.get(`/api/hikes/active`);
		
		expect(res.status).toBe(expectedCode);
		expectEnvelope(res, expectedSuccess);
	});
});

describe("PATCH /api/hikes/:id", () => {
	const loginHiker2 = () => loginAs(HIKER_USER_2.email, HIKER_USER_2.password);

	const seedHike = ({
		userId = HIKER_USER_1.userId,
		from = DATE_1,
		to = DATE_3,
		actualReturnDateTime = null,
	} = {}) => {
		const hike = UNASSIGNED_HIKE_1(from, to);
		hike.actualReturnDateTime = actualReturnDateTime;
		return writeHikeFromHikeObj(userId, hike);
	};

	it("happy path - hike confirmed as safely completed", async () => {
		const hikeId = await seedHike({ from: DATE_1, to: DATE_3 });
		freezeTime(DATE_2);

		const agent = await loginHiker1();
		const res = await agent.patch(`/api/hikes/${hikeId}`);

		expect(res.status).toBe(200);
		expectEnvelope(res, true);
		expect(res.body.data).toBeNull();
		expect(res.body.message).toBe("Hike marked as safely completed");

		const updatedRow = await getHikeRowById(hikeId);
		expect(updatedRow.actualReturnDateTime).toBe(dateToStringISO(new Date(DATE_2)));
	});

	it("happy path - hike cancelled", async () => {
		const hikeId = await seedHike({ from: DATE_1, to: DATE_3 });
		freezeTime(BEFORE_ALL_HIKES);

		const agent = await loginHiker1();
		const res = await agent.patch(`/api/hikes/${hikeId}`);

		expect(res.status).toBe(200);
		expectEnvelope(res, true);
		expect(res.body.data).toBeNull();
		expect(res.body.message).toBe("Hike cancelled");

		const updatedRow = await getHikeRowById(hikeId);
		expect(updatedRow.actualReturnDateTime).toBe(dateToStringISO(new Date(BEFORE_ALL_HIKES)));
	});

	it("401 - Unauthorized error", async () => {
		const hikeId = await seedHike({ from: DATE_1, to: DATE_3 });
		freezeTime(DATE_2);

		const res = await request.agent(app).patch(`/api/hikes/${hikeId}`);

		expect(res.status).toBe(401);
		expectEnvelope(res, false);

		const updatedRow = await getHikeRowById(hikeId);
		expect(updatedRow.actualReturnDateTime).toBe(null);
	});

	it("403 - Forbidden error", async () => {
		const hikeId = await seedHike({ from: DATE_1, to: DATE_3 });
		freezeTime(DATE_2);

		const agent = await loginHiker2();
		const res = await agent.patch(`/api/hikes/${hikeId}`);

		expect(res.status).toBe(403);
		expectEnvelope(res, false);

		const updatedRow = await getHikeRowById(hikeId);
		expect(updatedRow.actualReturnDateTime).toBe(null);
	});

	it("404 - Not found error", async () => {
		const hikeId = await seedHike({ from: DATE_1, to: DATE_3 });
		freezeTime(DATE_2);

		const agent = await loginHiker1();
		const res = await agent.patch(`/api/hikes/999`);

		expect(res.status).toBe(404);
		expectEnvelope(res, false);

		const updatedRow = await getHikeRowById(hikeId);
		expect(updatedRow.actualReturnDateTime).toBe(null);
	});

	it("409 - Conflict error", async () => {
		const hikeId = await seedHike({ from: DATE_1, to: DATE_3, actualReturnDateTime: DATE_2 });
		freezeTime(DATE_3);

		const agent = await loginHiker1();
		const res = await agent.patch(`/api/hikes/${hikeId}`);

		expect(res.status).toBe(409);
		expectEnvelope(res, false);

		const updatedRow = await getHikeRowById(hikeId);
		expect(updatedRow.actualReturnDateTime).toBe(dateToStringISO(new Date(DATE_2)));
	});

	it("422 - Unprocessable entity error (received unexpected body)", async () => {
		const hikeId = await seedHike({ from: DATE_1, to: DATE_3 });
		freezeTime(DATE_2);

		const agent = await loginHiker1();
		const res = await agent.patch(`/api/hikes/${hikeId}`).send({
			field: "unexpected field"
		});

		expect(res.status).toBe(422);
		expectEnvelope(res, false);

		const updatedRow = await getHikeRowById(hikeId);
		expect(updatedRow.actualReturnDateTime).toBe(null);
	});

	it.each(["0", "-1", "abc"])("422 - Unprocessable entity error (invalid id: %s)", async (invalidId) => {
		const agent = await loginHiker1();
		const res = await agent.patch(`/api/hikes/${invalidId}`);

		expect(res.status).toBe(422);
		expectEnvelope(res, false);
	});
});


