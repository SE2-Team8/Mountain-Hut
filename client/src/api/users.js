import httpClient from "@/lib/http-client";

const usersApi = {
    get: (userId) => {
        return httpClient.get(`/users/${userId}`)
    },
    search: (value) => {
        return httpClient.get(`/users/search`, { value }, { silent: true })
    },
    create: (email, fullName, phone, notes, emergencyContact) => {
        let body = {
            email: email,
            fullName: fullName,
            phone: phone,
        }
        if (emergencyContact)
			body.emergencyContact = emergencyContact;
		if (notes)
			body.notes = notes;
        
        return httpClient.post(`/users`, body)
    },
};

export default usersApi;
