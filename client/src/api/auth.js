import httpClient from "@/lib/http-client";

const authApi = {
    login: (email, password) => {
		return httpClient.post('/auth/login', {
			username: email,
			password: password
		});
	},
    signUp: (email, password, fullName, phone, emergencyContact, notes) => {
		let body = {
			email: email,
			password: password,
			fullName: fullName,
			phone: phone,
		}
		if (emergencyContact)
			body.emergencyContact = emergencyContact;
		if (notes)
			body.notes = notes;

		return httpClient.post('/auth/register', body);
	},
    getCurrentSession: () => {
		return httpClient.get('/auth/me', {}, {silent: true});
	},
    logout: () => {
		return httpClient.post('/auth/logout');
	},
    setupPassword: (token, password) => {
		return httpClient.post('/auth/setup-password', { token, password });
	},
    resetPassword: (token, password) => {
		return httpClient.post('/auth/set-new-password', { token, password });
	},
    forgotPassword: (email) => {
		return httpClient.post('/auth/forgot-password', { email: email });
	},
    changePassword: (currentPassword, newPassword) => {
		return httpClient.post('/auth/change-password', {
			currentPassword: currentPassword,
			newPassword: newPassword }
		);
	},
};

export default authApi;
