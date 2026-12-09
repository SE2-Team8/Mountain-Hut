import httpClient from "@/lib/http-client";

const timeslotsApi = {
    getAll: (params) => httpClient.get(`/timeslots`, params),
    get: (timeSlotStart) => httpClient.get(`/timeslots/${timeSlotStart}`),
    create: (data) => httpClient.post(`/timeslots`, data),
    checkAvailability: (params) => httpClient.get(`/timeslots/availability`, params),
    getWeeklySchedule: (params) => httpClient.get(`/timeslots/weekly-schedule`, params),
    copySchedule: (data) => httpClient.post(`/timeslots/copy-schedule`, data),
    updateMenu: (timeSlotStart, data) => httpClient.patch(`/timeslots/${timeSlotStart}`, data),
};

export default timeslotsApi;
