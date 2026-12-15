import db from "../config/db.js";
import { hashPassword } from "../repositories/userRepository.js";
import { dateToStringISO } from "../utils/dateTimeFormatter.js";
import { createReservation } from "../repositories/reservationRepository.js";

// user seeding
const users = [
	{
		password: process.env.SEED_USER_PWD,
		role: 'WARDEN',
		fullName: 'Marco Verdi',
		email: 'marco.verdi@gmail.com',
		phoneNumber: '+39 1234567890',
		notes: null,
		emergencyContact: null
	},
	{
		password: process.env.SEED_USER_PWD,
		role: 'EMPLOYEE',
		fullName: 'Luigi Rossi',
		email: 'luigi.rossi@libero.it',
		phoneNumber: '+39 2345678901',
		notes: null,
		emergencyContact: null
	},
	...[
		{ fullName: 'Giovanni Muciaccia', email: 'gio.ilMucia@gmail.com', phoneNumber: '+39 1212121212', emergencyContact: '+39 9876543210' },
		{ fullName: 'Elena Bianchi', email: 'elena@example.com', phoneNumber: '+39 3200000001', emergencyContact: null },
		{ fullName: 'Sara Costa', email: 'sara@example.com', phoneNumber: '+39 3200000003', emergencyContact: null },
		{ fullName: 'Luca Romano', email: 'luca@example.com', phoneNumber: '+39 3200000004', emergencyContact: null },
		{ fullName: 'Anna Conti', email: 'anna@example.com', phoneNumber: '+39 3200000005', emergencyContact: null },
	].map(hiker => ({
		...hiker,
		password: process.env.SEED_USER_PWD,
		role: 'HIKER',
		notes: null
	})),
];


db.serialize(() => {
	users.forEach((user) => {
		const { salt, hash } = hashPassword(user.password);
		db.run(
			`INSERT INTO users
			(passwordHash, passwordSalt, role, fullName, email, phoneNumber, notes, emergencyContact)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			[
				hash,
				salt,
				user.role,
				user.fullName,
				user.email,
				user.phoneNumber,
				user.notes,
				user.emergencyContact,
			]
		);
	});
});

// time slots seeding
const slots = [
	{
		// March 10, 2027, UTC 12:30:00 -> 14:30:00
		startDateTime: new Date(Date.UTC(2027, 2, 10, 12, 30, 0)),
		endDateTime: new Date(Date.UTC(2027, 2, 10, 14, 30, 0)),
		menu: "<h3>Menu of the day</h3><ul><li>Polenta with cheese</li><li>Apple Strudel</li></ul>"
	},
	{
		// March 10, 2027, UTC 18:30:00 -> 19:30:00
		startDateTime: new Date(Date.UTC(2027, 2, 10, 18, 30, 0)),
		endDateTime: new Date(Date.UTC(2027, 2, 10, 19, 30, 0)),
		menu: "<h3>Menu of the day</h3><ul><li>Potatoes</li><li>Apple Strudel</li></ul>"
	},
	{
		// March 10, 2027, UTC 19:30:00 -> 21:00:00
		startDateTime: new Date(Date.UTC(2027, 2, 10, 19, 30, 0)),
		endDateTime: new Date(Date.UTC(2027, 2, 10, 21, 0, 0))
	},
	{
		// March 11, 2027, UTC 12:00:00 -> 14:00:00
		startDateTime: new Date(Date.UTC(2027, 2, 11, 12, 0, 0)),
		endDateTime: new Date(Date.UTC(2027, 2, 11, 14, 0, 0))
	},
	{
		// March 12, 2027, UTC 12:00:00 -> 14:00:00
		startDateTime: new Date(Date.UTC(2027, 2, 12, 12, 0, 0)),
		endDateTime: new Date(Date.UTC(2027, 2, 12, 14, 0, 0))
	},
	{
		// March 12, 2027, UTC 19:00:00 -> 21:00:00
		startDateTime: new Date(Date.UTC(2027, 2, 12, 19, 0, 0)),
		endDateTime: new Date(Date.UTC(2027, 2, 12, 21, 0, 0))
	},
	{
		// March 17, 2027, UTC 19:00:00 -> 21:00:00
		startDateTime: new Date(Date.UTC(2027, 2, 17, 19, 0, 0)),
		endDateTime: new Date(Date.UTC(2027, 2, 17, 21, 0, 0))
	},
	{
		// March 3, 2027, UTC 19:00:00 -> 21:00:00
		startDateTime: new Date(Date.UTC(2027, 2, 3, 19, 0, 0)),
		endDateTime: new Date(Date.UTC(2027, 2, 3, 21, 0, 0))
	},
];

db.serialize(() => {
	slots.forEach((slot) => {
		db.run(
			`INSERT INTO timeSlots (startDateTime, endDateTime, menu) VALUES (?, ?, ?)`,
			[
				dateToStringISO(slot.startDateTime),
				dateToStringISO(slot.endDateTime),
				slot.menu ?? null,
			]
		);
	});
});

// tables seeding
const tableLists = [
	// list 1
	[
		{
			number: 1,
			totalSeats: 6
		},
		{
			number: 2,
			totalSeats: 4
		},
		{
			number: 3,
			totalSeats: 6
		},
		{
			number: 4,
			totalSeats: 6
		},
		{
			number: 5,
			totalSeats: 4
		},
		{
			number: 6,
			totalSeats: 8
		},
	],
	// list 2
	[
		{
			number: 1,
			totalSeats: 4
		},
		{
			number: 2,
			totalSeats: 4
		},
		{
			number: 3,
			totalSeats: 4
		},
		{
			number: 4,
			totalSeats: 6
		},
		{
			number: 5,
			totalSeats: 6
		},
		{
			number: 6,
			totalSeats: 6
		},
	]
]

const slotsTableSets = [
	{
		slotId: 1,
		listIndex: 0
	},
	{
		slotId: 2,
		listIndex: 1
	},
	{
		slotId: 3,
		listIndex: 1
	},
	{
		slotId: 4,
		listIndex: 0
	},
	{
		slotId: 5,
		listIndex: 1
	},
	{
		slotId: 6,
		listIndex: 0
	},
	{
		slotId: 7,
		listIndex: 1
	},
]

db.serialize(() => {
	// for each slot-tableList assignment, load the list on the db
	slotsTableSets.forEach(({ slotId, listIndex }) => {
		// for each table in the list, load it on the db
		tableLists[listIndex].forEach((table) => {
			db.run(
				`INSERT INTO tables (tableNumber, totalSeats, freeSeats, timeSLotId)
			 VALUES (?, ?, ?, ?)`,
				[
					table.number,
					table.totalSeats,
					table.totalSeats,
					slotId
				]
			);
		})
	});
});

// reservations seeding

const reservations = [
	{
		userId: 1,
		timeSlotId: 1,
		partySize: 2,
		dietaryRequirements: [],
		tmpHikerName: "GianFranco DelMonte",
		tmpHikerPhone: null
	},
	{
		userId: 3,
		timeSlotId: 2,
		partySize: 6,
		dietaryRequirements: [
			{ allergies: true, description: "1 No nuts" },
			{ allergies: false, description: "1 Vegetarian" },
		],
		tmpHikerName: null,
		tmpHikerPhone: null
	}
];

// db.serialize(() => {
// 	// for each slot-tableList assignment, load the list on the db
//     reservations.forEach(({userId, timeSlotId, partySize, dietaryRequirements, tmpHikerName, tmpHikerPhone}) => {
// 		// for each table in the list, load it on the db
// 		tableLists[listIndex].forEach((table) => {
// 			db.run(
//             `INSERT INTO reservations (userId, timeSlotId, partySize, dietaryRequirements, temporaryHikerName, temporaryHikerPhone)
// 			 VALUES (?, ?, ?, ?, ?, ?)`,
//             [
// 				table.number,
// 				table.totalSeats,
// 				table.totalSeats,
// 				slotId
// 			]
//         );

// 		// table assignments update....

// 		})
//     });
// });

for (const { userId, timeSlotId, partySize, dietaryRequirements, tmpHikerName, tmpHikerPhone } of reservations) {
	await createReservation(userId, timeSlotId, partySize, dietaryRequirements, tmpHikerName, tmpHikerPhone);
}


// Hike times are offsets in minutes from a single reference time.
const seededAt = Date.now();
const hikeTime = minutes => new Date(seededAt + minutes * 60000).toISOString();

const hikes = [
	{
		email: 'elena@example.com', start: -90, end: 150,
		destination: 'Viso Mozzo',
		route: 'Via Chiaretto Lake and the north ridge.',
		passagePoints: ['Chiaretto Lake', 'Colle del Viso']
	},
	{
		email: 'sara@example.com', start: -180, end: 90,
		destination: 'Buco di Viso',
		route: 'Climb past the Giacoletti refuge to the alpine tunnel.',
		passagePoints: ['Pian del Re', 'Traversette Pass']
	},
	// Moves from in progress to late while the page is open.
	{
		email: 'luca@example.com', start: -58, end: 2,
		destination: 'Pian del Re',
		route: 'Walk to the source of the Po and back.',
		passagePoints: ['Po spring']
	},
	// The later departure is the most overdue.
	{
		email: 'anna@example.com', start: -360, end: -15,
		destination: 'Monviso Lakes Loop',
		route: 'Follow the marked circuit around the four lakes.',
		passagePoints: ['Fiorenza Lake', 'Chiaretto Lake', 'Lausetto Lake', 'Superiore Lake']
	},
	{
		email: 'gio.ilMucia@gmail.com', start: -240, end: -125,
		destination: 'Chiaretto Lake',
		route: 'Via Fiorenza Lake, then along the marked trail.',
		passagePoints: ['Fiorenza Lake']
	}
];

db.serialize(() => {
	hikes.forEach((hike) => {
		db.run(
			`INSERT INTO hikes (userId, destination, route, passagePoints, plannedStartDateTime,
				expectedReturnDateTime)
			VALUES ((SELECT userId FROM users WHERE email = ?), ?, ?, ?, ?, ?)`,
			[
				hike.email, hike.destination, hike.route, JSON.stringify(hike.passagePoints),
				hikeTime(hike.start), hikeTime(hike.end)
			]
		);
	});
});

db.close();