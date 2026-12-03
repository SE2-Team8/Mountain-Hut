import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../services/reservationService.js", () => ({ cancelReservation: vi.fn() }));
vi.mock("../../utils/response.js", () => ({ responseSuccess: vi.fn(), responseError: vi.fn() }));
vi.mock("../../services/smtpService.js", () => ({ sendTemplateEmail: vi.fn() }));
vi.mock("../../repositories/reservationRepository.js", () => ({
	createReservation: vi.fn(), getReservationById: vi.fn(), getReservationsByUser: vi.fn(), updateReservation: vi.fn(),
}));
vi.mock("../../repositories/timeSlotRepository.js", () => ({ getTimeSlotById: vi.fn() }));
vi.mock("../../repositories/userRepository.js", () => ({ getUserById: vi.fn(), isStaff: vi.fn() }));

import { cancelReservation } from "../../services/reservationService.js";
import { responseError, responseSuccess } from "../../utils/response.js";
import { sendTemplateEmail } from "../../services/smtpService.js";
import reservationController from "../../controllers/reservationController.js";

// id already turned into a number by router (param('id').toInt())
const request = (overrides = {}) => ({ params: { id: 7 }, user: { userId: 3, email: "funnyhiker.82@gmail.com" }, body: {}, ...overrides });

beforeEach(() => vi.clearAllMocks());

describe("reservationController.cancel", () => {
	it("cancels the reservation of the url for the logged user", async () => {
		cancelReservation.mockResolvedValue(undefined);

		await reservationController.cancel(request(), {});

		expect(cancelReservation).toHaveBeenCalledTimes(1);
		expect(cancelReservation).toHaveBeenCalledWith(7, 3);
	});

	it("answers success with no data and the default status 200", async () => {
		const res = {};
		cancelReservation.mockResolvedValue(undefined);

		await reservationController.cancel(request(), res);

		expect(responseSuccess).toHaveBeenCalledTimes(1);
		expect(responseSuccess).toHaveBeenCalledWith(res, null, "Reservation successfully cancelled");
		expect(responseError).not.toHaveBeenCalled();
	});

	it("uses the id of the url and the user of the session, never the body", async () => {
		cancelReservation.mockResolvedValue(undefined);

		await reservationController.cancel(request({ body: { reservId: 99, userId: 4 } }), {});

		expect(cancelReservation).toHaveBeenCalledWith(7, 3);
	});

	it.each([
		[404, "Reservation not found"],
		[403, "You cannot cancel another user's reservation"],
		[404, "Reservation already cancelled"],
		[400, "A reservation can only be cancelled before the time slot starts"],
	])("lets a refused cancellation (%i) go up unchanged, and answers nothing itself", async (statusCode, message) => {
		const refused = Object.assign(new Error(message), { statusCode });
		cancelReservation.mockRejectedValue(refused);

		await expect(reservationController.cancel(request(), {})).rejects.toBe(refused);
		expect(responseSuccess).not.toHaveBeenCalled();
		expect(responseError).not.toHaveBeenCalled();
	});

	it("does not send emails", async () => {
		cancelReservation.mockResolvedValue(undefined);

		await reservationController.cancel(request(), {});

		expect(sendTemplateEmail).not.toHaveBeenCalled();
	});
});