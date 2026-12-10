import { describe, it, expect, vi, beforeEach } from "vitest";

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
    TimeSlot: vi.fn(function (timeSlotId, startDateTime, endDateTime, freeSeats, menu) {
    this.timeSlotId = timeSlotId;
    this.startDateTime = startDateTime;
    this.endDateTime = endDateTime;
    this.freeSeats = freeSeats ? freeSeats : 0;
    this.menu = menu ?? null;
  })
}));
vi.mock("../../utils/response.js", () => ({ responseSuccess: vi.fn(), responseError: vi.fn() }));

import { createTimeSlot, getTimeSlotById, getAllTimeSlots, getTimeSlotByStart, checkSlotAvailability, TimeSlot, getWeeksSchedule, getWeekReservationsCount, getWeekTimeslotsCount, copyWeekSchedule } from "../../repositories/timeSlotRepository.js";
import { responseError, responseSuccess } from "../../utils/response.js";
import timeSlotController from "../../controllers/timeSlotController.js";

beforeEach(() => vi.clearAllMocks());

describe("timeSlotController.getByStart", () => {
  it("answers 404 when the time slot does not exist", async () => {
    getTimeSlotByStart.mockResolvedValue(null);
    await timeSlotController.getByStart({ params: { start: "2027-03-10T12:30:00Z" } }, {});

    expect(responseError.mock.calls[0][3]).toBe(404);
    expect(responseSuccess).not.toHaveBeenCalled();
  });
});

describe("timeSlotController.getByStartAndPartySize", () => {
	const start = "2027-03-10T18:30:00Z";
	const slot = new TimeSlot(1, new Date(start), new Date("2027-03-10T19:30:00Z"), 34);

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
		"2027-03-10T12:30:00Z",
		"2027-03-10T13:30:00Z",
		1
	));

	const body = {
		startDateTime: "2027-03-10T12:30:00Z",
		endDateTime: "2027-03-10T14:30:00Z",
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
		startDateTime: "2027-03-10T12:30:00Z",
		endDateTime: "2027-03-10T14:30:00Z",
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
		startDateTime: "2027-03-10T12:30:00Z",
		endDateTime: "2027-03-10T14:30:00Z",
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
    startDateTime: "2027-03-10T10:00:00Z",
    endDateTime: "2027-03-10T12:00:00Z",
    tables: [{ tableNumber: 1, totalSeats: 4 }],
	menuText: "",
  };

  beforeEach(() => {
    getTimeSlotByStart.mockResolvedValue(null);
    getTimeSlotById.mockResolvedValue(null);
  });

  it.each([
    ["starts before, ends inside (partial left)", "2027-03-10T09:00:00Z", "2027-03-10T11:00:00Z"],
    ["starts inside, ends after (partial right)", "2027-03-10T11:00:00Z", "2027-03-10T13:00:00Z"],
    ["is completely inside (enclosed)", "2027-03-10T10:30:00Z", "2027-03-10T11:30:00Z"],
    ["completely encloses the new slot (enclosing)", "2027-03-10T09:00:00Z", "2027-03-10T13:00:00Z"],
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
    ["ends exactly when new starts", "2027-03-10T08:00:00Z", "2027-03-10T10:00:00Z"],
    ["starts exactly when new ends", "2027-03-10T12:00:00Z", "2027-03-10T14:00:00Z"],
  ])("creates the slot when adjacent but not overlapping: %s", async (description, existingStart, existingEnd) => {
    
    getAllTimeSlots.mockResolvedValue([
      new TimeSlot(99, new Date(existingStart), new Date(existingEnd), 10)
    ]);

    await timeSlotController.create({ body }, {});

    expect(createTimeSlot).toHaveBeenCalled();
    expect(responseSuccess.mock.calls[0][3]).toBe(201);
  });
});

describe("timeSlotController.getWeeksSchedule", () => {
  it("returns 200 and the schedule for a valid date range", async () => {
    const res = {};
    const fakeSchedule = [
      { weekStartDate: "2027-03-08T00:00:00Z", hasTimeslots: true, hasReservations: false },
	  { weekStartDate: "2027-03-15T00:00:00Z", hasTimeslots: false, hasReservations: false },
    ];
    getWeeksSchedule.mockResolvedValue(fakeSchedule);

    await timeSlotController.getWeeksSchedule(
      {
        query: {
          fromDate: "2027-03-10T12:00:00Z",
          toDate: "2027-03-20T12:00:00Z",
        },
      },
      res
    );

    expect(getWeeksSchedule).toHaveBeenCalledWith(
      new Date("2027-03-10T12:00:00Z"),
      new Date("2027-03-20T12:00:00Z")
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
          fromDate: "2027-03-20T12:00:00Z",
          toDate: "2027-03-10T12:00:00Z",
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
      fromDate: "2028-03-08T12:00:00Z",
      toDates: ["2028-03-18T10:00:00Z", "2028-03-31T10:00:00Z"],
      copyMenus: true,
    };

    await timeSlotController.copySchedule({ body }, res);

    expect(getWeekTimeslotsCount).toHaveBeenCalledWith(new Date(body.fromDate));
    expect(getWeekReservationsCount).toHaveBeenCalledTimes(2);
    expect(copyWeekSchedule).toHaveBeenCalledWith(
      new Date(body.fromDate),
      [new Date("2028-03-13T00:00:00Z"), new Date("2028-03-27T00:00:00Z")],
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
      fromDate: "2028-03-08T12:00:00Z",
      toDates: ["2028-03-18T10:00:00Z", "2028-03-31T10:00:00Z"],
      copyMenus: false,
    };

    await timeSlotController.copySchedule({ body }, res);

    expect(getWeekTimeslotsCount).toHaveBeenCalledWith(new Date(body.fromDate));
    expect(getWeekReservationsCount).toHaveBeenCalledTimes(2);
    expect(copyWeekSchedule).toHaveBeenCalledWith(
      new Date(body.fromDate),
      [new Date("2028-03-13T00:00:00Z"), new Date("2028-03-27T00:00:00Z")],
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
      fromDate: "2028-03-08T12:00:00Z",
      toDates: ["2028-03-18T10:00:00Z"],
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
      fromDate: "2028-03-08T12:00:00Z",
      toDates: ["2028-03-31T12:00:00Z", "2020-03-18T10:00:00Z"],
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
      fromDate: "2028-03-08T12:00:00Z",
      toDates: ["2028-03-18T10:00:00Z", "2028-03-31T10:00:00Z"],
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