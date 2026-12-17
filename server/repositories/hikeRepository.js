import { queryAll, queryRun, queryGet } from "../utils/query.js";

export async function createHike(userId, { destination, route, passagePoints, plannedStartDateTime, expectedReturnDateTime }) {
	const result = await queryRun(`
		INSERT INTO hikes (userId, destination, route, passagePoints, plannedStartDateTime, expectedReturnDateTime)
		SELECT ?, ?, ?, ?, ?, ?
		WHERE NOT EXISTS (
			SELECT 1 FROM hikes
			WHERE userId = ? AND actualReturnDateTime IS NULL
				AND plannedStartDateTime < ? AND expectedReturnDateTime > ?
		)`, [
		userId, destination, route, JSON.stringify(passagePoints), plannedStartDateTime, expectedReturnDateTime,
		userId, expectedReturnDateTime, plannedStartDateTime
	]);
	return result.changes ? result.lastID : null;
}

export async function getHikesByUser(userId) {
	const rows = await queryAll(`
		SELECT h.hikeId, h.userId AS hikerId, u.fullName AS hikerFullName,
			h.destination, h.route, h.passagePoints, h.plannedStartDateTime,
			h.expectedReturnDateTime, h.actualReturnDateTime
		FROM hikes h JOIN users u ON u.userId = h.userId
		WHERE h.userId = ?
		ORDER BY h.plannedStartDateTime, h.hikeId`, [userId]);

	return rows.map(row => ({
		...row,
		passagePoints: JSON.parse(row.passagePoints)
	}));
}

export async function getActiveHikes(now = new Date()){
	const rows = await queryAll(`
		SELECT h.hikeId, h.userId AS hikerId, u.fullName AS hikerFullName,
			h.destination, h.route, h.passagePoints, h.plannedStartDateTime,
			h.expectedReturnDateTime, h.actualReturnDateTime
		FROM hikes h JOIN users u ON u.userId = h.userId
		WHERE actualReturnDateTime IS NULL AND plannedStartDateTime <= ?
		ORDER BY h.plannedSTartDateTime, h.hikeId
		`, [now.toISOString()]);

	return rows.map(row => ({
		...row,
		passagePoints: JSON.parse(row.passagePoints)
	}));
}

export async function getHikeById(hikeId) {
	const row = await queryGet(`
		SELECT h.hikeId, h.userId AS hikerId, u.fullName AS hikerFullName,
			h.destination, h.route, h.passagePoints, h.plannedStartDateTime,
			h.expectedReturnDateTime, h.actualReturnDateTime
		FROM hikes h JOIN users u ON u.userId = h.userId
		WHERE h.hikeId = ?`, [hikeId]);
	return row ? { ...row, passagePoints: JSON.parse(row.passagePoints) } : null;
}

export async function closeHike(hikeId, closedAt) {
	const result = await queryRun(`
		UPDATE hikes SET actualReturnDateTime = ?
		WHERE hikeId = ? AND actualReturnDateTime IS NULL`, [closedAt, hikeId]);
	return result.changes > 0;
}