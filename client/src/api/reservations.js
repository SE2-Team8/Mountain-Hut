import httpClient from "@/lib/http-client";

const reservationsApi = {
    create: (userId, timeSlotId, partySize, dietaryRequirements) => {
        let body = {
            userId: userId,
            timeSlotId: timeSlotId,
            partySize: partySize,
            dietaryRequirements: dietaryRequirements
        }

        return httpClient.post('/reservations', body)
    },
    getAll: () => httpClient.get('/reservations', {}, { silent: true }),
    get: (reservId) => {
        return httpClient.get(`/reservations/${reservId}`)
    },
    update: (reservId, timeSlotId, partySize, dietaryRequirements) => {
        let body = {
            timeSlotId: timeSlotId,
            partySize: partySize,
            dietaryRequirements: dietaryRequirements,
        }

        return httpClient.put(`/reservations/${reservId}`, body)
    },
    delete: (reservId) => {
        return httpClient.delete(`/reservations/${reservId}`)
    }
};

export default reservationsApi;
