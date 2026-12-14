// Popular hikes starting and ending at the hut.
export const POPULAR_HIKES = [
    {
        id: "chiaretto-lake",
        destination: "Chiaretto Lake",
        route: "Via the Fiorenza lake, then along the marked path to the Chiaretto lake",
        passagePoints: ["Fiorenza Lake", "Chiaretto Lake"],
        durationMinutes: 180,
    },
    {
        id: "viso-mozzo",
        destination: "Viso Mozzo",
        route: "Via the Chiaretto lake and the north ridge",
        passagePoints: ["Chiaretto Lake", "Colle del Viso"],
        durationMinutes: 360,
    },
    {
        id: "buco-di-viso",
        destination: "Buco di Viso",
        route: "Climbing up the Po valley past the Giacoletti refuge to the historic alpine tunnel",
        passagePoints: ["Pian del Re", "Traversette Pass"],
        durationMinutes: 240,
    },
    {
        id: "monviso-lakes-loop",
        destination: "Monviso Lakes Loop",
        route: "Scenic loop connecting all four alpine glacial lakes above Pian del Re",
        passagePoints: ["Fiorenza Lake", "Chiaretto Lake", "Lausetto Lake", "Superiore Lake"],
        durationMinutes: 240,
    },
];

// e.g. 180 -> "about 3 hours"
export function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (rest === 0) return `about ${hours} ${hours === 1 ? "hour" : "hours"}`;
    return hours > 0 ? `about ${hours} h ${rest} min` : `about ${rest} min`;
}

export const HikeStatus = {
    PLANNED: "PLANNED",
    ONGOING: "ONGOING",
    LATE: "LATE",
    RETURNED: "RETURNED",
    CANCELLED: "CANCELLED",
};

// A hike is late when its expected return time has passed and no return was confirmed.
export function getHikeStatus(hike, now = new Date()) {
    // the backend closes a hike before its start as cancelled, after its start as returned
    if (hike.actualReturnDateTime) {
        const closedBeforeStart = new Date(hike.actualReturnDateTime).getTime() < new Date(hike.plannedStartDateTime).getTime();
        return closedBeforeStart ? HikeStatus.CANCELLED : HikeStatus.RETURNED;
    }
    const time = now.getTime();
    if (time < new Date(hike.plannedStartDateTime).getTime()) return HikeStatus.PLANNED;
    if (time > new Date(hike.expectedReturnDateTime).getTime()) return HikeStatus.LATE;
    return HikeStatus.ONGOING;
}

export function sortHikesByStart(hikes) {
    return [...hikes].sort(
        (a, b) => new Date(a.plannedStartDateTime).getTime() - new Date(b.plannedStartDateTime).getTime()
    );
}