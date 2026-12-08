import httpClient from "@/lib/http-client";

const timeslotsApi = {
    getAll: (params) => httpClient.get(`/timeslots`, params),
    create: (data) => httpClient.post(`/timeslots`, data),
    checkAvailability: (params) => httpClient.get(`/timeslots/availability`, params),
    getWeeklySchedule: (params) => httpClient.get(`/timeslots/weekly-schedule`, params),
    copySchedule: (data) => httpClient.post(`/timeslots/copy-schedule`, data),
};

export default timeslotsApi;
