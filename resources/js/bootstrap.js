import axios from 'axios';
window.axios = axios;

window.axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';
window.axios.defaults.headers.common['Accept'] = 'application/json';

function getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') : null;
}
if (getCsrfToken()) {
    window.axios.defaults.headers.common['X-CSRF-TOKEN'] = getCsrfToken();
}

// Set CSRF on every request (in case token was refreshed) and handle 419
window.axios.interceptors.request.use((config) => {
    const token = getCsrfToken();
    if (token) config.headers['X-CSRF-TOKEN'] = token;
    return config;
});
window.axios.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 419) {
            window.location.reload();
        }
        return Promise.reject(error);
    }
);
