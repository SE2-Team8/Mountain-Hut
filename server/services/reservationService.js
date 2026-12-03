import { getReservationById, markReservationCancelled } from "../repositories/reservationRepository.js";
import { withTransaction } from "../utils/query.js";

class CancellationError extends Error {
	constructor(statusCode, message) {
		super(message);
		this.statusCode = statusCode;
	}
}

export function cancelReservation(reservId, userId) {
	return withTransaction(async () => {
		const reservation = await getReservationById(reservId);
		if (!reservation)
			throw new CancellationError(404, "Reservation not found");
		if (reservation.userId !== userId)
			throw new CancellationError(403, "You cannot cancel another user's reservation");
		if (reservation.cancelledAt)
			throw new CancellationError(404, "Reservation already cancelled");
		if (reservation.startDateTime.getTime() <= Date.now())
			throw new CancellationError(400, "A reservation can only be cancelled before the time slot starts");

		await markReservationCancelled(reservation);
	});
}
