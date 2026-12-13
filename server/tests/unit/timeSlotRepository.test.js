import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../utils/query.js", () => ({
  queryAll: vi.fn(),
  queryGet: vi.fn(),
  queryRun: vi.fn(),
  withTransaction: vi.fn((fn) => fn()),
}));

import { queryAll, queryGet, queryRun } from "../../utils/query.js";
import { getAllTimeSlots, getTimeSlotByStart, getTimeSlotById, checkSlotAvailability, getWeeksSchedule, getWeekReservationsCount, getWeekTimeslotsCount, createTimeSlot, updateTimeSlotMenu, copyWeekSchedule } from "../../repositories/timeSlotRepository.js";
import { stringISOToDate } from "../../utils/dateTimeFormatter.js";

const rows = [
  { timeSlotId: 1, startDateTime: "2027-03-10T12:30:00.000Z", endDateTime: "2027-03-10T14:30:00.000Z", freeSeats: 20 },
  { timeSlotId: 2, startDateTime: "2027-03-10T18:30:00.000Z", endDateTime: "2027-03-10T19:30:00.000Z", freeSeats: 5 },
  { timeSlotId: 3, startDateTime: "2027-03-11T12:00:00.000Z", endDateTime: "2027-03-11T14:00:00.000Z", freeSeats: null },
];

const tableList = [
	{ tableNumber: 1, totalSeats: 2 },
	{ tableNumber: 2, totalSeats: 17 },
	{ tableNumber: 4, totalSeats: 3 },
];

const seededAvailabilitySlot = {
	timeSlotId: 1,
	startDateTime: "2027-03-10T12:30:00.000Z",
	endDateTime: "2027-03-10T14:30:00.000Z",
	freeSeats: 34,
};
const seededAvailabilityTables = [
	{ tableNumber: 2, tableId: 2, totalSeats: 4, freeSeats: 4 },
	{ tableNumber: 5, tableId: 5, totalSeats: 4, freeSeats: 4 },
	{ tableNumber: 1, tableId: 1, totalSeats: 6, freeSeats: 6 },
	{ tableNumber: 3, tableId: 3, totalSeats: 6, freeSeats: 6 },
	{ tableNumber: 4, tableId: 4, totalSeats: 6, freeSeats: 6 },
	{ tableNumber: 6, tableId: 6, totalSeats: 8, freeSeats: 8 },
];

const writes = (fragment) =>
  queryRun.mock.calls.filter(([sql]) => sql.includes(fragment));

const createdTables = () =>
  writes("INSERT INTO tables")
    .map(([, [tableNumber, totalSeats, freeSeats, timeSlotId]]) => 
		({ tableNumber, totalSeats, freeSeats, timeSlotId }));

beforeEach(() => vi.clearAllMocks());

describe("getAllTimeSlots", () => {
  beforeEach(() => queryAll.mockResolvedValue(rows));

  it("only uses columns that exist in the schema (tables has freeSeats, not occupiedSeats)", async () => {
    await getAllTimeSlots();
    expect(queryAll.mock.calls[0][0]).not.toMatch(/occupiedSeats/);
  });

  it("returns 0 free seats for a slot without tables", async () => {
    const slots = await getAllTimeSlots();
    expect(slots.find((s) => s.timeSlotId === 3).freeSeats).toBe(0);
  });

  it("filters by 'from'", async () => {
    const slots = await getAllTimeSlots(new Date("2027-03-10T18:00:00.000Z"));
    expect(slots.map((s) => s.timeSlotId)).toEqual([2, 3]);
  });

  it("filters by 'to'", async () => {
    const slots = await getAllTimeSlots(null, new Date("2027-03-10T18:30:00.000Z"));
    expect(slots.map((s) => s.timeSlotId)).toEqual([1, 2]);
  });

  it("filters by a day range", async () => {
    const slots = await getAllTimeSlots(new Date("2027-03-10T00:00:00.000Z"), new Date("2027-03-10T23:59:59Z"));
    expect(slots.map((s) => s.timeSlotId)).toEqual([1, 2]);
  });
});

describe("getTimeSlotByStart", () => {
  it("only uses columns that exist in the schema", async () => {
    queryGet.mockResolvedValue(rows[0]);
    await getTimeSlotByStart(new Date("2027-03-10T12:30:00.000Z"));

    expect(queryGet.mock.calls[0][0]).not.toMatch(/occupiedSeats/);
  });

  it("returns the slot found", async () => {
    queryGet.mockResolvedValue(rows[0]);
    const slot = await getTimeSlotByStart(new Date("2027-03-10T12:30:00.000Z"));

    expect(slot.timeSlotId).toBe(1);
    expect(queryGet.mock.calls[0][1]).toEqual(["2027-03-10T12:30:00.000Z"]);
  });

  it("returns null when the slot does not exist", async () => {
    queryGet.mockResolvedValue(undefined);
    expect(await getTimeSlotByStart(new Date("2027-03-10T12:30:00.000Z"))).toBeNull();
  });
});

describe("getTimeSlotById", () => {
  it("only uses columns that exist in the schema", async () => {
    queryGet.mockResolvedValue(rows[0]);
    await getTimeSlotById(1);

    expect(queryGet.mock.calls[0][0]).not.toMatch(/occupiedSeats/);
  });

  it("returns the slot with Date objects", async () => {
    queryGet.mockResolvedValue(rows[0]);
    const slot = await getTimeSlotById(1);

    expect(slot.timeSlotId).toBe(1);
    expect(slot.startDateTime).toBeInstanceOf(Date);
  });

  it("returns null when the slot does not exist", async () => {
    queryGet.mockResolvedValue(undefined);
    expect(await getTimeSlotById(99)).toBeNull();
  });
});

describe("checkSlotAvailability", () => {
	beforeEach(() => {
		queryGet.mockResolvedValue(seededAvailabilitySlot);
		queryAll.mockResolvedValue(seededAvailabilityTables);
	});

	it("assigns a party across the seeded tables and reports the free seat total", async () => {
		const availability = await checkSlotAvailability(1, 15);

		expect(availability).toEqual({
			available: true,
			freeSeats: 34,
			tables: [
				{ tableNumber: 2, seatsToTake: 1 },
				{ tableNumber: 4, seatsToTake: 6 },
				{ tableNumber: 6, seatsToTake: 8 },
			],
		});
		expect(availability.tables.reduce((sum, table) => sum + table.seatsToTake, 0)).toBe(15);
	});

	it("returns unavailable when the party is larger than the free seat total", async () => {
		const availability = await checkSlotAvailability(1, 35);

		expect(availability).toEqual({
			available: false,
			freeSeats: 34,
			tables: [],
		});
	});

	it("returns null when the time slot does not exist", async () => {
		queryGet.mockResolvedValue(undefined);

		await expect(checkSlotAvailability(99, 2)).resolves.toBeNull();
		expect(queryAll).not.toHaveBeenCalled();
	});
});

describe("createTimeSlot", () => {
  it("error when table args are null", async () => {
    await expect(createTimeSlot(null, null)).rejects.toThrow();
  });

  it("error when dateTimes are not js dates", async () => {
    queryRun.mockResolvedValue({ lastID: 42 });
	await expect(createTimeSlot(new Date(), 12, tableList, null)).rejects.toThrow();

	await expect(createTimeSlot(1.75, new Date(), tableList, null)).rejects.toThrow();
  });

  it("slotId is correct", async () => {
    queryRun.mockResolvedValue({ lastID: 42 });
    let slotId = await createTimeSlot(
		stringISOToDate("2027-03-11T12:00:00.000Z"),
		stringISOToDate("2027-03-12T12:00:00.000Z"),
		tableList, null);

    expect(slotId).toBe(42);
  });

  it("created tables are correct when passing table list", async () => {
	queryRun.mockResolvedValue({ lastID: 42 });
    await createTimeSlot(
		stringISOToDate("2027-03-11T12:00:00.000Z"),
		stringISOToDate("2027-03-12T12:00:00.000Z"),
		tableList, null);

	let expectedTables = [...tableList];
	expectedTables.forEach((table) => {
		table.freeSeats = table.totalSeats;
		table.timeSlotId = 42;
	});

     expect(createdTables()).toEqual(expectedTables);
  });

  it("created tables are correct when copying from timeSlot", async () => {
	queryRun.mockResolvedValue({ lastID: 42 });
	queryAll.mockResolvedValue(tableList);
    await createTimeSlot(
		stringISOToDate("2027-03-11T12:00:00.000Z"),
		stringISOToDate("2027-03-12T12:00:00.000Z"),
		null, 12);

	let expectedTables = [...tableList];
	expectedTables.forEach((table) => {
		table.freeSeats = table.totalSeats;
		table.timeSlotId = 42;
	});

    expect(createdTables()).toEqual(expectedTables);
  });
});

describe("time slot menus", () => {
  const menu = "<strong>Lunch</strong><ul><li>Polenta</li></ul>";
  const { startDateTime, endDateTime } = rows[0];
  const start = new Date(startDateTime);

  it("returns stored menu text in slot listings and omits the field for slots without menus", async () => {
    queryAll.mockResolvedValue([{ ...rows[0], menu }, { ...rows[1], menu: null }]);

    const [withMenu, withoutMenu] = await getAllTimeSlots();

    expect(withMenu.menu).toBe(menu);
    expect(withoutMenu).not.toHaveProperty("menu");
  });

  it.each([
    ["lookup by start", () => getTimeSlotByStart(start)],
    ["lookup by id", () => getTimeSlotById(rows[0].timeSlotId)],
    ["availability", () => checkSlotAvailability(rows[0].timeSlotId, 2)],
  ])("returns the formatted menu for %s", async (_, readSlot) => {
    queryGet.mockResolvedValue({ ...rows[0], menu });
    queryAll.mockResolvedValue(seededAvailabilityTables);

    expect((await readSlot()).menu).toBe(menu);
  });

  it("inserts the formatted menu with the new slot", async () => {
    queryRun.mockResolvedValue({ lastID: 42 });

    await createTimeSlot(start, new Date(endDateTime), tableList, null, menu);

    expect(writes("INSERT INTO timeSlots")).toEqual([
      [expect.stringMatching(/\bmenu\b/i), [startDateTime, endDateTime, menu]],
    ]);
  });

  it.each([
    ["updates", menu],
    ["clears", null],
  ])("%s only the selected future slot's menu", async (_, value) => {
    const now = "2027-03-10T12:29:59Z";
    queryRun.mockResolvedValue({ changes: 1 });

    const updated = await updateTimeSlotMenu(start, value, new Date(now));

    expect(updated).toBe(true);
    expect(queryRun).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/UPDATE\s+timeSlots\s+SET menu = \?\s+WHERE startDateTime = \?/i),
      [value, startDateTime]
    );
  });

  it("returns false when the guarded update changes no rows", async () => {
    queryRun.mockResolvedValue({ changes: 0 });

    expect(await updateTimeSlotMenu(start, menu, start)).toBe(false);
  });
});

describe("getWeeksSchedule", () => {
  
  it("returns all weeks in range with correct timeslot and reservation flags", async () => {
    const fromDate = new Date("2027-03-10T12:00:00.000Z");
    const toDate = new Date("2027-03-24T12:00:00.000Z");

    queryAll.mockResolvedValue([
      { timeSlotId: 1, startDateTime: "2027-03-11T12:00:00.000Z", numReservations: 2 },
      { timeSlotId: 2, startDateTime: "2027-03-25T18:00:00.000Z", numReservations: 0 },
    ]);

    const schedule = await getWeeksSchedule(fromDate, toDate);

    expect(queryAll).toHaveBeenCalledTimes(1);
    expect(queryAll.mock.calls[0][1]).toEqual([
      "2027-03-08T00:00:00.000Z",
      "2027-03-29T00:00:00.000Z",
    ]);

    expect(schedule).toEqual([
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
      {
        weekStartDate: "2027-03-22T00:00:00.000Z",
        hasTimeslots: true,
        hasReservations: false,
      },
    ]);
  });

  it("returns error because fromDate > toDate", async () => {
    const toDate = new Date("2027-03-10T12:00:00.000Z");
    const fromDate = new Date("2027-03-24T12:00:00.000Z");

    await expect(getWeeksSchedule(fromDate, toDate)).rejects.toThrow(
      "fromDate must be before toDate"
    );

    expect(queryAll).not.toHaveBeenCalled();
  });
});

describe("getWeekReservationsCount", () => {

  it("returns correct number of reservations", async () => {
    const date = new Date("2027-03-11T12:00:00.000Z");
    queryGet.mockResolvedValue({ numReservations: 2});

    const count = await getWeekReservationsCount(date);

    expect(queryGet).toHaveBeenCalledTimes(1);
    expect(count).toBe(2);
    expect(queryGet.mock.calls[0][1]).toEqual(["2027-03-08T00:00:00.000Z", "2027-03-15T00:00:00.000Z"]);
  });
});

describe("getWeekTimeslotsCount", () => {

  it("returns correct number of time slots", async () => {
    const date = new Date("2027-03-11T12:00:00.000Z");
    queryGet.mockResolvedValue({ numSlots: 2});

    const count = await getWeekTimeslotsCount(date);

    expect(queryGet).toHaveBeenCalledTimes(1);
    expect(count).toBe(2);
    expect(queryGet.mock.calls[0][1]).toEqual(["2027-03-08T00:00:00.000Z", "2027-03-15T00:00:00.000Z"]);
  });
});

describe("copyWeekSchedule", () => {

  const fromDate = new Date("2027-03-10T12:00:00.000Z");
  
  const targetDates = [
    new Date("2027-03-18T10:00:00.000Z"),
    new Date("2027-03-31T10:00:00.000Z")
  ];

  const sourceSlots = [
    {
      timeSlotId: 10,
      startDateTime: "2027-03-10T12:30:00.000Z",
      endDateTime: "2027-03-10T14:30:00.000Z",
      menu: "Lunch menu",
    },
    {
      timeSlotId: 11,
      startDateTime: "2027-03-11T19:00:00.000Z",
      endDateTime: "2027-03-11T21:00:00.000Z",
      menu: "Dinner menu",
    },
  ];

  it("deletes target week slots and copies source slots and tables with shifted dates", async () => {
    queryAll.mockResolvedValue(sourceSlots);
    queryGet.mockResolvedValue({ numReservations: 0 });
    let nextSlotId = 100;
    queryRun.mockImplementation(async (sql) => {
      if (sql.includes("INSERT INTO timeSlots")){
        nextSlotId += 1;
        return { lastID: nextSlotId };
      }
      return {};
    });
    
    await copyWeekSchedule(fromDate, targetDates, false);

    // Reads source week's time slots only once
    expect(queryAll).toHaveBeenCalledTimes(1);
    expect(queryAll.mock.calls[0][1]).toEqual([
      "2027-03-08T00:00:00.000Z",
      "2027-03-15T00:00:00.000Z",
    ]);

    // Deletes the existent slots of both destination weeks
    const deletes = writes("DELETE FROM timeSlots");
    expect(deletes).toHaveLength(2);
    expect(deletes.map(([, params]) => params)).toEqual([
      ["2027-03-15T00:00:00.000Z", "2027-03-22T00:00:00.000Z"],
      ["2027-03-29T00:00:00.000Z", "2027-04-05T00:00:00.000Z"],
    ]);

    // Inserts 2 slots for each of the two weeks with the new dates
    const slotInserts = writes("INSERT INTO timeSlots");
    expect(slotInserts).toHaveLength(4);
    expect(slotInserts.map(([, params]) => params)).toEqual([
      
      ["2027-03-17T12:30:00.000Z", "2027-03-17T14:30:00.000Z", null],
      ["2027-03-18T19:00:00.000Z", "2027-03-18T21:00:00.000Z", null],
      
      ["2027-03-31T12:30:00.000Z", "2027-03-31T14:30:00.000Z", null],
      ["2027-04-01T19:00:00.000Z", "2027-04-01T21:00:00.000Z", null],
    ]);

    // Copy the table assignements to the 4 new slots
    const tableInserts = writes("INSERT INTO tables");
    expect(tableInserts).toHaveLength(4);
    expect(tableInserts.map(([, params]) => params)).toEqual([
      [101, 10],
      [102, 11],
      [103, 10],
      [104, 11],
    ]);
  });

  it("copies menus when copyMenus is true", async () => {
    queryAll.mockResolvedValue(sourceSlots);
    queryGet.mockResolvedValue({ numReservations: 0 });
    let nextSlotId = 100;
    queryRun.mockImplementation(async (sql) => {
      if (sql.includes("INSERT INTO timeSlots")) {
        nextSlotId += 1;
        return { lastID: nextSlotId };
      }
      return {};
    });

    await copyWeekSchedule(fromDate, targetDates, true);

    const slotInserts = writes("INSERT INTO timeSlots");
    expect(slotInserts.map(([, params]) => params)).toEqual([
      ["2027-03-17T12:30:00.000Z", "2027-03-17T14:30:00.000Z", "Lunch menu"],
      ["2027-03-18T19:00:00.000Z", "2027-03-18T21:00:00.000Z", "Dinner menu"],
      ["2027-03-31T12:30:00.000Z", "2027-03-31T14:30:00.000Z", "Lunch menu"],
      ["2027-04-01T19:00:00.000Z", "2027-04-01T21:00:00.000Z", "Dinner menu"],
    ]);
  });

  it("deduplicates target dates that fall in the same week while copying to multiple weeks", async () => {
    queryAll.mockResolvedValue([sourceSlots[0]]);
    queryGet.mockResolvedValue({ numReservations: 0 });
    queryRun.mockResolvedValue({ lastID: 200 });

    // 3 dates in input: first 2 falls into the same week, the third one into another week
    await copyWeekSchedule(fromDate, [
      new Date("2027-03-16T09:00:00.000Z"),
      new Date("2027-03-20T18:00:00.000Z"),
      new Date("2027-03-31T09:00:00.000Z"),
    ]);

    expect(writes("DELETE FROM timeSlots")).toHaveLength(2);
    expect(writes("INSERT INTO timeSlots")).toHaveLength(2);
  });

  it("throws an error if any of the target weeks already has reservations", async () => {
    queryAll.mockResolvedValue(sourceSlots);
    queryGet
      .mockResolvedValueOnce({ numReservations: 0 }) // settimana 1 libera
      .mockResolvedValueOnce({ numReservations: 2 }); // settimana 2 occupata
    queryRun.mockResolvedValue({ lastID: 300 });

    await expect(
      copyWeekSchedule(fromDate, targetDates)
    ).rejects.toThrow(
      expect.anything(String)
    );
  });

  it("clears all target weeks without inserting anything when the source week is empty", async () => {
    queryAll.mockResolvedValue([]);
    queryGet.mockResolvedValue({ numReservations: 0 });
    queryRun.mockResolvedValue({});

    await copyWeekSchedule(fromDate, targetDates);

    expect(writes("DELETE FROM timeSlots")).toHaveLength(2);
    expect(writes("INSERT INTO timeSlots")).toHaveLength(0);
    expect(writes("INSERT INTO tables")).toHaveLength(0);
  });
});