import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from "vitest";
import request from "supertest";
import app from "../../index.js";
import db from "../../config/db.js";
import { queryGet, queryRun } from "../../utils/query.js";
import { dateToStringISO } from "../../utils/dateTimeFormatter.js";
import {
	initSchema, resetDb, expectEnvelope, freezeTime, loginAs, getTimeSlotId,
	SLOTS, EMPLOYEE_USER, WARDEN_USER, HIKER_USER_1,
} from "../helpers/helpers.js";

const [S1, S2, S3, S4, S5] = SLOTS;
const  BEFORE_ALL_SLOTS = "2027-03-09T12:30:00.000Z";
const AFTER_S1 = "2027-03-10T15:00:00.000Z";

// menus with the basic formatting asked by the story: bold, italic, list with sub items
const MENU_A = "<p><strong>Lunch</strong> of the <em>day</em></p><ul><li>Polenta<ul><li>with cheese</li><li>with mushrooms</li></ul></li><li>Apple strudel</li></ul>";
const MENU_B = "<p><em>Dinner</em></p><ol><li>Canederli</li><li>Panna cotta</li></ol>";
const MENU_C = "<ul><li>Minestrone</li></ul>";

// a slot that does not overlap any seeded one
const NEW_START = "2027-03-20T12:00:00.000Z";
const NEW_END = "2027-03-20T14:00:00.000Z";

const iso = (slot) => new Date(slot.start).toISOString();
const path = (slot) => `/api/timeslots/${encodeURIComponent(iso(slot))}`;

const loginEmployee = () => loginAs(EMPLOYEE_USER.email, EMPLOYEE_USER.password);
const loginWarden = () => loginAs(WARDEN_USER.email, WARDEN_USER.password);
const loginHiker = () => loginAs(HIKER_USER_1.email, HIKER_USER_1.password);

async function getSlot(slotOrStartISO) {
	const start = typeof slotOrStartISO === "string" ? slotOrStartISO : iso(slotOrStartISO);
	const agent = await loginEmployee();
	return agent.get(`/api/timeslots/${encodeURIComponent(start)}`);
}

async function setMenu(slot, menu) {
	await queryRun("UPDATE timeSlots SET menu = ? WHERE startDateTime = ?", [menu, slot.startISO]);
}

async function storedMenu(slotOrStartISO) {
	const start = typeof slotOrStartISO === "string" ? slotOrStartISO : slotOrStartISO.startISO;
	const row = await queryGet("SELECT menu FROM timeSlots WHERE startDateTime = ?", [start]);
	return row === undefined ? undefined : row.menu;
}

async function storedMenus() {
	const menus = {};
	for (const slot of SLOTS) menus[slot.startISO] = await storedMenu(slot);
	return menus;
}

const newSlot = (menuFields) => ({
	startDateTime: NEW_START,
	endDateTime: NEW_END,
	tables: [{ tableNumber: 1, totalSeats: 4 }],
	...menuFields,
});

async function getSlotRow(start) {
	return queryGet("SELECT * FROM timeSlots WHERE startDateTime = ?", [dateToStringISO(new Date(start))]);
}

beforeAll(initSchema);
beforeEach(async () => {
	await resetDb();
	await setMenu(S1, MENU_A);
	await setMenu(S2, MENU_B);
	freezeTime(BEFORE_ALL_SLOTS);
});
afterEach(() => vi.useRealTimers());
afterAll(() => db.close());

describe("menu in the time slot responses", () => {
    it("GET /api/timeslots returns the menu of the slots that have one, and no menu field for the others", async () => {
		const res = await request(app).get("/api/timeslots");

		expect(res.status).toBe(200);
		const bySlot = Object.fromEntries(res.body.data.map((s) => [s.startDateTime, s]));
		expect(bySlot[iso(S1)].menu).toBe(MENU_A);
		expect(bySlot[iso(S2)].menu).toBe(MENU_B);
		for (const slot of [S3, S4, S5]) expect(bySlot[iso(slot)]).not.toHaveProperty("menu");
	});

    it("GET /api/timeslots/:start returns the menu exactly as stored (formatting kept)", async () => {
		const res = await getSlot(S1);

		expect(res.status).toBe(200);
		expect(res.body.data.menu).toBe(MENU_A);
	});

    it("GET /api/timeslots/:start has no menu field when the slot has none", async () => {
		const res = await getSlot(S3);

		expect(res.status).toBe(200);
		expect(res.body.data).not.toHaveProperty("menu");
	});

    it("GET /api/timeslots/availability returns the menu too", async () => {
		const res = await request(app).get("/api/timeslots/availability").query({ start: S2.startISO, partySize: 2 });

		expect(res.status).toBe(200);
		expect(res.body.data.menu).toBe(MENU_B);
	});

    it("the menu of a past slot is still returned (hikers can still see it)", async () => {
		freezeTime(AFTER_S1);
		const res = await getSlot(S1);

		expect(res.status).toBe(200);
		expect(res.body.data.menu).toBe(MENU_A);
	});
});

describe("POST /api/timeslots - menu of a new slot", () => {
    it("201 and the menu text is stored as given", async () => {
		const agent = await loginEmployee();
		const res = await agent.post("/api/timeslots").send(newSlot({ menuText: MENU_C }));

		expect(res.status).toBe(201);
		const row = await getSlotRow(NEW_START);
		expect(row.timeSlotId).toBe(res.body.data.timeSlotId);
		expect(row.menu).toBe(MENU_C);

		const getRes = await getSlot(NEW_START);
		expect(getRes.body.data.menu).toBe(MENU_C);
	});

    it("201 and the menu copied from another slot (reuse of a previous menu)", async () => {
		const agent = await loginEmployee();
		const res = await agent.post("/api/timeslots")
			.send(newSlot({ menuCopyFromTimeSlotId: await getTimeSlotId(S2.startISO) }));

		expect(res.status).toBe(201);
		expect((await getSlotRow(NEW_START)).menu).toBe(MENU_B);
		expect(await storedMenu(S2)).toBe(MENU_B);
	});

    it("201 copying the menu of a slot that is already in the past", async () => {
		freezeTime(AFTER_S1);
		const agent = await loginEmployee();
		const res = await agent.post("/api/timeslots")
			.send(newSlot({ menuCopyFromTimeSlotId: await getTimeSlotId(S1.startISO) }));

		expect(res.status).toBe(201);
		expect((await getSlotRow(NEW_START)).menu).toBe(MENU_A);
	});

    it("the copied menu is independent: changing it does not change the source slot", async () => {
		const agent = await loginEmployee();
		await agent.post("/api/timeslots").send(newSlot({ menuCopyFromTimeSlotId: await getTimeSlotId(S2.startISO) }));

		const res = await agent.patch(`/api/timeslots/${encodeURIComponent(NEW_START)}`).send({ menuText: MENU_C });

		expect(res.status).toBe(200);
		expect((await getSlotRow(NEW_START)).menu).toBe(MENU_C);
		expect(await storedMenu(S2)).toBe(MENU_B);
	});

    it("404 and nothing created when the slot to copy the menu from does not exist", async () => {
		const agent = await loginEmployee();
		const res = await agent.post("/api/timeslots").send(newSlot({ menuCopyFromTimeSlotId: 999 }));

		expect(res.status).toBe(404);
		expectEnvelope(res, false);
		expect(await getSlotRow(NEW_START)).toBeUndefined();
	});

    it("400 and nothing created when the slot to copy the menu from has no menu", async () => {
		const agent = await loginEmployee();
		const res = await agent.post("/api/timeslots")
			.send(newSlot({ menuCopyFromTimeSlotId: await getTimeSlotId(S3.startISO) }));

		expect(res.status).toBe(400);
		expectEnvelope(res, false);
		expect(await getSlotRow(NEW_START)).toBeUndefined();
	});

    it.each([
		["both menuText and menuCopyFromTimeSlotId", { menuText: MENU_C, menuCopyFromTimeSlotId: 1 }],
		["neither menuText nor menuCopyFromTimeSlotId", {}],
		["menuText that is not a string", { menuText: 42 }],
		["menuCopyFromTimeSlotId that is not a positive integer", { menuCopyFromTimeSlotId: 0 }],
	])("422 and nothing created with %s", async (_, menuFields) => {
		const agent = await loginEmployee();
		const res = await agent.post("/api/timeslots").send(newSlot(menuFields));

		expect(res.status).toBe(422);
		expectEnvelope(res, false);
		expect(await getSlotRow(NEW_START)).toBeUndefined();
	});
});

describe("PATCH /api/timeslots/:start - change the menu of a slot", () => {
    describe("authotization", () => {
        it("401 when not logged in, and the menu is unchanged", async () => {
			const res = await request(app).patch(path(S2)).send({ menuText: MENU_C });

			expect(res.status).toBe(401);
			expect(await storedMenu(S2)).toBe(MENU_B);
		});

		it("403 for a hiker, and the menu is unchanged", async () => {
			const agent = await loginHiker();
			const res = await agent.patch(path(S2)).send({ menuText: MENU_C });

			expect(res.status).toBe(403);
			expect(await storedMenu(S2)).toBe(MENU_B);
		});

		it.each([
            ["employee", loginEmployee], 
            ["warden", loginWarden]
        ])("200 for the %s", async (_, login) => {
			const agent = await login();
			const res = await agent.patch(path(S2)).send({ menuText: MENU_C });

			expect(res.status).toBe(200);
			expect(await storedMenu(S2)).toBe(MENU_C);
		});
    });

    describe("new menu text", () => {
        it("200 and only that slot changes", async () => {
			const before = await storedMenus();
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2)).send({ menuText: MENU_C });

			expect(res.status).toBe(200);
			expectEnvelope(res, true);
			expect(await storedMenus()).toEqual({ ...before, [S2.startISO]: MENU_C });
		});

		it("200 adding a menu to a slot that had none", async () => {
			const agent = await loginEmployee();
			const res = await agent.patch(path(S3)).send({ menuText: MENU_C });

			expect(res.status).toBe(200);
			expect(await storedMenu(S3)).toBe(MENU_C);
			const getRes = await getSlot(S3);
			expect(getRes.body.data.menu).toBe(MENU_C);
		});

		it("the formatting (bold, italic, lists with sub items) is kept exactly", async () => {
			const agent = await loginEmployee();
			await agent.patch(path(S3)).send({ menuText: MENU_A });

			const res = await getSlot(S3);
			expect(res.body.data.menu).toBe(MENU_A);
		});

		it("the slot can be addressed with an equivalent ISO date in another time zone", async () => {
			// S2 starts at 18:30 UTC = 19:30 at +01:00
			const agent = await loginEmployee();
			const res = await agent.patch(`/api/timeslots/${encodeURIComponent("2027-03-10T19:30:00+01:00")}`)
				.send({ menuText: MENU_C });

			expect(res.status).toBe(200);
			expect(await storedMenu(S2)).toBe(MENU_C);
		});
    });

    describe("copy the menu of another slot", () => {
        it("200 and the target gets the source menu, the source is unchanged", async () => {
			const agent = await loginEmployee();
			const res = await agent.patch(path(S3)).send({ menuCopyFromTimeSlotId: await getTimeSlotId(S2.startISO) });

			expect(res.status).toBe(200);
			expect(await storedMenu(S3)).toBe(MENU_B);
			expect(await storedMenu(S2)).toBe(MENU_B);
		});

		it("200 copying from a past slot (reuse of a previous menu)", async () => {
			freezeTime(AFTER_S1);
			const agent = await loginEmployee();
			const res = await agent.patch(path(S3)).send({ menuCopyFromTimeSlotId: await getTimeSlotId(S1.startISO) });

			expect(res.status).toBe(200);
			expect(await storedMenu(S3)).toBe(MENU_A);
		});

		it("same menu on two slots: changing one does not change the other", async () => {
			const agent = await loginEmployee();
			await agent.patch(path(S3)).send({ menuCopyFromTimeSlotId: await getTimeSlotId(S2.startISO) });

			const res = await agent.patch(path(S3)).send({ menuText: MENU_C });

			expect(res.status).toBe(200);
			expect(await storedMenu(S3)).toBe(MENU_C);
			expect(await storedMenu(S2)).toBe(MENU_B);
		});

		it("same menu on two slots: deleting one does not delete the other", async () => {
			const agent = await loginEmployee();
			await agent.patch(path(S3)).send({ menuCopyFromTimeSlotId: await getTimeSlotId(S2.startISO) });

			const res = await agent.patch(path(S2)).send({ menuDeleted: true });

			expect(res.status).toBe(200);
			expect(await storedMenu(S2)).toBeNull();
			expect(await storedMenu(S3)).toBe(MENU_B);
		});

		it("404 and nothing changes when the source slot does not exist", async () => {
			const before = await storedMenus();
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2)).send({ menuCopyFromTimeSlotId: 999 });

			expect(res.status).toBe(404);
			expectEnvelope(res, false);
			expect(await storedMenus()).toEqual(before);
		});

		it("400 and nothing changes when the source slot has no menu", async () => {
			const before = await storedMenus();
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2)).send({ menuCopyFromTimeSlotId: await getTimeSlotId(S4.startISO) });

			expect(res.status).toBe(400);
			expectEnvelope(res, false);
			expect(await storedMenus()).toEqual(before);
		});
    });

    describe("delete the menu", () => {
        it("200, the menu becomes null and the slot is returned without a menu", async () => {
			const before = await storedMenus();
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2)).send({ menuDeleted: true });

			expect(res.status).toBe(200);
			expect(await storedMenus()).toEqual({ ...before, [S2.startISO]: null });
			const getRes = await getSlot(S2);
			expect(getRes.body.data).not.toHaveProperty("menu");
		});
    });

    describe("only before the slot starts", () => {
        it.each([
			["change", { menuText: MENU_C }],
			["delete", { menuDeleted: true }],
		])("409 and the menu stays fixed when trying to %s the menu of a past slot", async (_, body) => {
			freezeTime(AFTER_S1);
			const agent = await loginEmployee();
			const res = await agent.patch(path(S1)).send(body);

			expect(res.status).toBe(409);
			expectEnvelope(res, false);
			expect(await storedMenu(S1)).toBe(MENU_A);
		});

        it("409 copying a menu into a past slot", async () => {
			freezeTime(AFTER_S1);
			const agent = await loginEmployee();
			const res = await agent.patch(path(S1)).send({ menuCopyFromTimeSlotId: await getTimeSlotId(S2.startISO) });

			expect(res.status).toBe(409);
			expect(await storedMenu(S1)).toBe(MENU_A);
		});

		it("409 when the slot starts exactly now", async () => {
			freezeTime(S2.start);
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2)).send({ menuText: MENU_C });

			expect(res.status).toBe(409);
			expect(await storedMenu(S2)).toBe(MENU_B);
		});

		it("200 one millisecond before the slot starts", async () => {
			freezeTime(S2.start - 1);
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2)).send({ menuText: MENU_C });

			expect(res.status).toBe(200);
			expect(await storedMenu(S2)).toBe(MENU_C);
		});
    });

    describe("errors", () => {
        it("404 when no slot starts at that instant", async () => {
			const before = await storedMenus();
			const agent = await loginEmployee();
			const res = await agent.patch(`/api/timeslots/${encodeURIComponent("2027-03-10T13:00:00.000Z")}`)
				.send({ menuText: MENU_C });

			expect(res.status).toBe(404);
			expectEnvelope(res, false);
			expect(await storedMenus()).toEqual(before);
		});

		it.each([
			["menuText and menuDeleted together", { menuText: MENU_C, menuDeleted: true }],
			["menuText and menuCopyFromTimeSlotId together", { menuText: MENU_C, menuCopyFromTimeSlotId: 2 }],
			["all three changes together", { menuText: MENU_C, menuCopyFromTimeSlotId: 2, menuDeleted: true }],
			["no change at all", {}],
			["menuDeleted false", { menuDeleted: false }],
			["menuDeleted that is not a boolean", { menuDeleted: "yes" }],
			["menuText that is not a string", { menuText: 42 }],
			["menuText null", { menuText: null }],
			["menuCopyFromTimeSlotId 0", { menuCopyFromTimeSlotId: 0 }],
			["menuCopyFromTimeSlotId that is not an integer", { menuCopyFromTimeSlotId: "abc" }],
			["an unknown field", { menuText: MENU_C, menu: MENU_C }],
		])("422 and nothing changes with %s", async (_, body) => {
			const before = await storedMenus();
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2)).send(body);

			expect(res.status).toBe(422);
			expectEnvelope(res, false);
			expect(await storedMenus()).toEqual(before);
		});

		it("400 when the request has no body, and the menu is unchanged", async () => {
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2));

			expect(res.status).toBe(400);
			expectEnvelope(res, false);
			expect(await storedMenu(S2)).toBe(MENU_B);
		});

		it("400 when the body is an array, and the menu is unchanged", async () => {
			const agent = await loginEmployee();
			const res = await agent.patch(path(S2)).send([{ menuText: MENU_C }]);

			expect(res.status).toBe(400);
			expectEnvelope(res, false);
			expect(await storedMenu(S2)).toBe(MENU_B);
		});

		it("422 when :start is not a valid ISO date", async () => {
			const agent = await loginEmployee();
			const res = await agent.patch("/api/timeslots/tomorrow").send({ menuText: MENU_C });

			expect(res.status).toBe(422);
			expect(res.body.data.map((e) => e.path)).toContain("start");
		});
    });
});


