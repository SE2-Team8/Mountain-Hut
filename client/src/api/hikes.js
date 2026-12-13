import httpClient from "@/lib/http-client";

const hikesApi = {
    create: (data) => httpClient.post('/hikes', data),
    getAll: () => httpClient.get('/hikes'),
    close: (hikeId) => httpClient.patch(`/hikes/${hikeId}`, {})
};

export default hikesApi;
