import httpClient from "@/lib/http-client";

const hikesApi = {
    create: (destination, route, passagePoints, plannedStartDateTime, expectedReturnDateTime) => {
        let body = {
            destination: destination,
            route: route,
            passagePoints: passagePoints,
            plannedStartDateTime: plannedStartDateTime,
            expectedReturnDateTime: expectedReturnDateTime
        }

        return httpClient.post('/hikes', body)
    },
    getAll: () => {
        return httpClient.get('/hikes')
    },
    getActive: () => {
        return httpClient.get('/hikes/active')
    },
    close: (hikeId) => {
        return httpClient.patch(`/hikes/${hikeId}`)
    }
};

export default hikesApi;
