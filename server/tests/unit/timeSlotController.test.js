import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../repositories/timeSlotRepository.js", () => ({
  getAllTimeSlots: vi.fn(),
  getTimeSlotByStart: vi.fn(),
  checkSlotAvailability: vi.fn(),
  getTimeSlotById: vi.fn(),
  getWeeksSchedule: vi.fn(),
  getWeekReservationsCount: vi.fn(),
  getWeekTimeslotsCount: vi.fn(),
  copyWeekSchedule: vi.fn(),
  createTimeSlot: vi.fn(),
  updateTimeSlotMenu: vi.fn(),
    TimeSlot: vi.fn(function (timeSlotId, startDateTime, endDateTime, freeSeats, menu) {
    this.timeSlotId = timeSlotId;
    this.startDateTime = startDateTime;
    this.endDateTime = endDateTime;
    this.freeSeats = freeSeats ? freeSeats : 0;
    this.menu = menu ?? null;
  })
}));
vi.mock("../../utils/response.js", () => ({ responseSuccess: vi.fn(), responseError: vi.fn() }));

import { updateTimeSlotMenu, createTimeSlot, getTimeSlotById, getAllTimeSlots, getTimeSlotByStart, checkSlotAvailability, TimeSlot, getWeeksSchedule, getWeekReservationsCount, getWeekTimeslotsCount, copyWeekSchedule } from "../../repositories/timeSlotRepository.js";
import { responseError, responseSuccess } from "../../utils/response.js";
import timeSlotController from "../../controllers/timeSlotController.js";

beforeEach(() => vi.clearAllMocks());

describe("timeSlotController.getByStart", () => {
  it("answers 404 when the time slot does not exist", async () => {
    getTimeSlotByStart.mockResolvedValue(null);
    await timeSlotController.getByStart({ params: { start: "2027-03-10T12:30:00.000Z" } }, {});

    expect(responseError.mock.calls[0][3]).toBe(404);
    expect(responseSuccess).not.toHaveBeenCalled();
  });
});

describe("timeSlotController.getByStartAndPartySize", () => {
	const start = "2027-03-10T18:30:00.000Z";
	const slot = new TimeSlot(1, new Date(start), new Date("2027-03-10T19:30:00.000Z"), 34);

	it("returns the table configuration for the requested party size", async () => {
		const res = {};
		const configuration = {
			available: true,
			freeSeats: 34,
			tables: [
				{ tableNumber: 2, seatsToTake: 1 },
				{ tableNumber: 4, seatsToTake: 6 },
				{ tableNumber: 6, seatsToTake: 8 },
			],
		};
		getTimeSlotByStart.mockResolvedValue(slot);
		checkSlotAvailability.mockResolvedValue(configuration);

		await timeSlotController.getByStartAndPartySize({ query: { start, partySize: 15 } }, res);

		expect(getTimeSlotByStart).toHaveBeenCalledWith(new Date(start));
		expect(checkSlotAvailability).toHaveBeenCalledWith(slot.timeSlotId, 15);
		expect(responseSuccess).toHaveBeenCalledWith(
			res,
			{ timeSlotId: slot.timeSlotId, ...configuration },
			"Configuration Retrived"
		);
		expect(responseError).not.toHaveBeenCalled();
	});

	it("answers 404 when the requested time slot does not exist", async () => {
		const res = {};
		getTimeSlotByStart.mockResolvedValue(null);

		await timeSlotController.getByStartAndPartySize({ query: { start, partySize: 15 } }, res);

		expect(responseError).toHaveBeenCalledWith(
			res,
			null,
			expect.stringContaining("not found"),
			404
		);
		expect(checkSlotAvailability).not.toHaveBeenCalled();
		expect(responseSuccess).not.toHaveBeenCalled();
	});
});


// TODO tests: move some from repository
describe("timeSlotController.create", () => {

  it("error when start dateTime already exists", async () => {
	getTimeSlotByStart.mockResolvedValue(new TimeSlot(
		42,
		"2027-03-10T12:30:00.000Z",
		"2027-03-10T13:30:00.000Z",
		1
	));

	const body = {
		startDateTime: "2027-03-10T12:30:00.000Z",
		endDateTime: "2027-03-10T14:30:00.000Z",
		tables: [
			{tableNumber: 1, totalSeats: 5},
			{tableNumber: 2, totalSeats: 7},
			{tableNumber: 3, totalSeats: 6}
		],
		menuText: ""
	};

	await timeSlotController.create({ body: body }, {});

	expect(responseError.mock.calls[0][3]).toBe(409);
	expect(createTimeSlot).toHaveBeenCalledTimes(0);
  });

  it("error when copying from non existing timeslot", async () => {
	getTimeSlotById.mockResolvedValue(null);
	getTimeSlotByStart.mockResolvedValue(null);

	const body = {
		startDateTime: "2027-03-10T12:30:00.000Z",
		endDateTime: "2027-03-10T14:30:00.000Z",
		tablesCopyFromTimeSlotId: 2,
		menuText: ""
	};

	await timeSlotController.create({ body: body }, {});

	expect(responseError.mock.calls[0][3]).toBe(404);
	expect(createTimeSlot).toHaveBeenCalledTimes(0);
  });

  it("correct slot id returned", async () => {
	getTimeSlotById.mockResolvedValue(2);
	getTimeSlotByStart.mockResolvedValue(null);

	const body = {
		startDateTime: "2027-03-10T12:30:00.000Z",
		endDateTime: "2027-03-10T14:30:00.000Z",
		tablesCopyFromTimeSlotId: 2,
		menuText: "",
	};

	await timeSlotController.create({ body: body }, {});

	expect(createTimeSlot).toHaveBeenCalledTimes(1);
	expect(responseSuccess.mock.calls[0][3]).toBe(201);
  });

});

describe("timeSlotController.create - overlap logic", () => {
  const body = {
    startDateTime: "2027-03-10T10:00:00.000Z",
    endDateTime: "2027-03-10T12:00:00.000Z",
    tables: [{ tableNumber: 1, totalSeats: 4 }],
	menuText: "",
  };

  beforeEach(() => {
    getTimeSlotByStart.mockResolvedValue(null);
    getTimeSlotById.mockResolvedValue(null);
  });

  it.each([
    ["starts before, ends inside (partial left)", "2027-03-10T09:00:00.000Z", "2027-03-10T11:00:00.000Z"],
    ["starts inside, ends after (partial right)", "2027-03-10T11:00:00.000Z", "2027-03-10T13:00:00.000Z"],
    ["is completely inside (enclosed)", "2027-03-10T10:30:00.000Z", "2027-03-10T11:30:00.000Z"],
    ["completely encloses the new slot (enclosing)", "2027-03-10T09:00:00.000Z", "2027-03-10T13:00:00.000Z"],
  ])("answers 409 when there is an overlap: %s", async (description, existingStart, existingEnd) => {
    
    getAllTimeSlots.mockResolvedValue([
      new TimeSlot(99, new Date(existingStart), new Date(existingEnd), 10)
    ]);

    await timeSlotController.create({ body }, {});

    expect(responseError).toHaveBeenCalled();
    expect(responseError.mock.calls[0][3]).toBe(409);
    expect(responseError.mock.calls[0][2]).toMatch(/overlap/);
    expect(createTimeSlot).not.toHaveBeenCalled();
  });

  it.each([
    ["ends exactly when new starts", "2027-03-10T08:00:00.000Z", "2027-03-10T10:00:00.000Z"],
    ["starts exactly when new ends", "2027-03-10T12:00:00.000Z", "2027-03-10T14:00:00.000Z"],
  ])("creates the slot when adjacent but not overlapping: %s", async (description, existingStart, existingEnd) => {
    
    getAllTimeSlots.mockResolvedValue([
      new TimeSlot(99, new Date(existingStart), new Date(existingEnd), 10)
    ]);

    await timeSlotController.create({ body }, {});

    expect(createTimeSlot).toHaveBeenCalled();
    expect(responseSuccess.mock.calls[0][3]).toBe(201);
  });
});

describe("time slot menus", () => {
  const start = "2027-03-10T12:30:00.000Z";
  const end = "2027-03-10T13:30:00.000Z";
  const tables = [{ tableNumber: 1, totalSeats: 4 }];
  const menu = "<strong>Lunch</strong><ul><li>Soup<ul><li><em>Leek</em></li></ul></li></ul>";
  const source = { timeSlotId: 7, startDateTime: new Date("2027-03-09T12:30:00.000Z"), menu };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.parse(start) - 1));
  });

  afterEach(() => vi.useRealTimers());

  describe("create", () => {
    const body = { startDateTime: start, endDateTime: end, tables };

    it.each([
      ["the supplied text", { menuText: menu }],
      ["a past slot's menu", { menuCopyFromTimeSlotId: source.timeSlotId }],
    ])("creates the slot with %s and preserves formatting", async (_, fields) => {
      getTimeSlotByStart.mockResolvedValue(null);
      getAllTimeSlots.mockResolvedValue([]);
      getTimeSlotById.mockResolvedValue(source);
      createTimeSlot.mockResolvedValue(12);
      const res = {};

      await timeSlotController.create({ body: { ...body, ...fields } }, res);

      if (fields.menuCopyFromTimeSlotId) expect(getTimeSlotById).toHaveBeenCalledWith(source.timeSlotId);
      expect(createTimeSlot).toHaveBeenCalledWith(new Date(start), new Date(end), tables, null, menu);
      expect(responseSuccess).toHaveBeenCalledWith(res, { timeSlotId: 12 }, expect.any(String), 201);
    });

    it.each([
      ["does not exist", null],
      ["has no menu", { timeSlotId: 7 }],
    ])("rejects creation when the menu source %s", async (_, slot) => {
      getTimeSlotById.mockResolvedValue(slot);

      await timeSlotController.create({ body: { ...body, menuCopyFromTimeSlotId: 7 } }, {});

      expect(getTimeSlotById).toHaveBeenCalledWith(7);
      expect(createTimeSlot).not.toHaveBeenCalled();
      expect(responseError).toHaveBeenCalledOnce();
    });
  });

  describe("updateMenu", () => {
    const update = (body) => timeSlotController.updateMenu({ params: { start }, body }, {});

    beforeEach(() => {
      getTimeSlotByStart.mockResolvedValue({ timeSlotId: 12, startDateTime: new Date(start) });
      updateTimeSlotMenu.mockResolvedValue(true);
    });

    it.each([
      ["edits", { menuText: menu }, menu],
      ["imports", { menuCopyFromTimeSlotId: source.timeSlotId }, menu],
      ["deletes", { menuDeleted: true }, null],
    ])("%s only the requested slot's menu just before it starts", async (_, body, expectedMenu) => {
      getTimeSlotById.mockResolvedValue(source);

      await update(body);

      if (body.menuCopyFromTimeSlotId) expect(getTimeSlotById).toHaveBeenCalledWith(source.timeSlotId);
      expect(updateTimeSlotMenu).toHaveBeenCalledExactlyOnceWith(new Date(start), expectedMenu);
      expect(responseSuccess).toHaveBeenCalledOnce();
    });

    it.each([
      ["edit at the start time", 0, { menuText: menu }],
      ["import after the start time", 1, { menuCopyFromTimeSlotId: source.timeSlotId }],
      ["delete after the start time", 1, { menuDeleted: true }],
    ])("rejects an attempted %s", async (_, elapsed, body) => {
      vi.setSystemTime(new Date(Date.parse(start) + elapsed));

      await update(body);

      expect(updateTimeSlotMenu).not.toHaveBeenCalled();
      expect(responseError).toHaveBeenCalledOnce();
    });

    it("rejects a change when the target slot does not exist", async () => {
      getTimeSlotByStart.mockResolvedValue(null);

      await update({ menuText: menu });

      expect(getTimeSlotByStart).toHaveBeenCalledWith(new Date(start));
      expect(updateTimeSlotMenu).not.toHaveBeenCalled();
      expect(responseError).toHaveBeenCalledOnce();
    });

    it.each([
      ["does not exist", null],
      ["has no menu", { timeSlotId: 7 }],
    ])("keeps the target menu when the import source %s", async (_, slot) => {
      getTimeSlotById.mockResolvedValue(slot);

      await update({ menuCopyFromTimeSlotId: 7 });

      expect(getTimeSlotById).toHaveBeenCalledWith(7);
      expect(updateTimeSlotMenu).not.toHaveBeenCalled();
      expect(responseError).toHaveBeenCalledOnce();
    });

    it("reports failure when the slot starts between lookup and write", async () => {
      updateTimeSlotMenu.mockResolvedValue(false);

      await update({ menuText: menu });

      expect(updateTimeSlotMenu).toHaveBeenCalledWith(new Date(start), menu);
      expect(responseError).toHaveBeenCalledOnce();
      expect(responseSuccess).not.toHaveBeenCalled();
    });
  });
});

describe("timeSlotController.getWeeksSchedule", () => {
  it("returns 200 and the schedule for a valid date range", async () => {
    const res = {};
    const fakeSchedule = [
      { weekStartDate: "2027-03-08T00:00:00.000Z", hasTimeslots: true, hasReservations: false },
	  { weekStartDate: "2027-03-15T00:00:00.000Z", hasTimeslots: false, hasReservations: false },
    ];
    getWeeksSchedule.mockResolvedValue(fakeSchedule);

    await timeSlotController.getWeeksSchedule(
      {
        query: {
          fromDate: "2027-03-10T12:00:00.000Z",
          toDate: "2027-03-20T12:00:00.000Z",
        },
      },
      res
    );

    expect(getWeeksSchedule).toHaveBeenCalledWith(
      new Date("2027-03-10T12:00:00.000Z"),
      new Date("2027-03-20T12:00:00.000Z")
    );
    expect(responseSuccess).toHaveBeenCalledWith(
      res,
      fakeSchedule,
      expect.anything(String),
      200
    );
    expect(responseError).not.toHaveBeenCalled();
  });

  it("answers 400 when fromDate is after toDate", async () => {
    const res = {};

    await timeSlotController.getWeeksSchedule(
      {
        query: {
          fromDate: "2027-03-20T12:00:00.000Z",
          toDate: "2027-03-10T12:00:00.000Z",
        },
      },
      res
    );

    expect(getWeeksSchedule).not.toHaveBeenCalled();
    expect(responseError).toHaveBeenCalledWith(
      res,
      null,
      expect.anything(String),
      400
    );
    expect(responseSuccess).not.toHaveBeenCalled();
  });
});

describe("timeSlotController.copySchedule", () => {
  it("copies the schedule to valid future weeks and answers 201, with menus copied", async () => {
    const res = {};
    getWeekTimeslotsCount.mockResolvedValue(3);
    getWeekReservationsCount.mockResolvedValue(0);
    copyWeekSchedule.mockResolvedValue();

    const body = {
      fromDate: "2028-03-08T12:00:00.000Z",
      toDates: ["2028-03-18T10:00:00.000Z", "2028-03-31T10:00:00.000Z"],
      copyMenus: true,
    };

    await timeSlotController.copySchedule({ body }, res);

    expect(getWeekTimeslotsCount).toHaveBeenCalledWith(new Date(body.fromDate));
    expect(getWeekReservationsCount).toHaveBeenCalledTimes(2);
    expect(copyWeekSchedule).toHaveBeenCalledWith(
      new Date(body.fromDate),
      [new Date("2028-03-13T00:00:00.000Z"), new Date("2028-03-27T00:00:00.000Z")],
      true
    );
    expect(responseSuccess).toHaveBeenCalledWith(
      res,
      null,
      expect.anything(String),
      201
    );
    expect(responseError).not.toHaveBeenCalled();
  });

  it("copies the schedule to valid future weeks and answers 201, without menus copied", async () => {
    const res = {};
    getWeekTimeslotsCount.mockResolvedValue(3);
    getWeekReservationsCount.mockResolvedValue(0);
    copyWeekSchedule.mockResolvedValue();

    const body = {
      fromDate: "2028-03-08T12:00:00.000Z",
      toDates: ["2028-03-18T10:00:00.000Z", "2028-03-31T10:00:00.000Z"],
      copyMenus: false,
    };

    await timeSlotController.copySchedule({ body }, res);

    expect(getWeekTimeslotsCount).toHaveBeenCalledWith(new Date(body.fromDate));
    expect(getWeekReservationsCount).toHaveBeenCalledTimes(2);
    expect(copyWeekSchedule).toHaveBeenCalledWith(
      new Date(body.fromDate),
      [new Date("2028-03-13T00:00:00.000Z"), new Date("2028-03-27T00:00:00.000Z")],
      false
    );
    expect(responseSuccess).toHaveBeenCalledWith(
      res,
      null,
      expect.anything(String),
      201
    );
    expect(responseError).not.toHaveBeenCalled();
  });

  it("answers 404 when the source week has no timeslots", async () => {
    const res = {};
    getWeekTimeslotsCount.mockResolvedValue(0);

    const body = {
      fromDate: "2028-03-08T12:00:00.000Z",
      toDates: ["2028-03-18T10:00:00.000Z"],
    };

    await timeSlotController.copySchedule({ body }, res);

    expect(getWeekReservationsCount).not.toHaveBeenCalled();
    expect(copyWeekSchedule).not.toHaveBeenCalled();
    expect(responseError).toHaveBeenCalledWith(
      res,
      null,
      expect.anything(String),
      404
    );
    expect(responseSuccess).not.toHaveBeenCalled();
  });

  it("answers 400 when any target week is in the past", async () => {
    const res = {};
    getWeekTimeslotsCount.mockResolvedValue(2);

    const body = {
      fromDate: "2028-03-08T12:00:00.000Z",
      toDates: ["2028-03-31T12:00:00.000Z", "2020-03-18T10:00:00.000Z"],
    };

    await timeSlotController.copySchedule({ body }, res);

    expect(getWeekReservationsCount).toHaveBeenCalledTimes(1);
    expect(copyWeekSchedule).not.toHaveBeenCalled();
    expect(responseError).toHaveBeenCalledWith(
      res,
      null,
      expect.anything(String),
      400
    );
    expect(responseSuccess).not.toHaveBeenCalled();
  });

  it("answers 409 when any target week already has reservations", async () => {
    const res = {};
    getWeekTimeslotsCount.mockResolvedValue(2);
    getWeekReservationsCount
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(1);

    const body = {
      fromDate: "2028-03-08T12:00:00.000Z",
      toDates: ["2028-03-18T10:00:00.000Z", "2028-03-31T10:00:00.000Z"],
    };

    await timeSlotController.copySchedule({ body }, res);

    expect(copyWeekSchedule).not.toHaveBeenCalled();
    expect(responseError).toHaveBeenCalledWith(
      res,
      null,
      expect.anything(String),
      409
    );
    expect(responseSuccess).not.toHaveBeenCalled();
  });
});