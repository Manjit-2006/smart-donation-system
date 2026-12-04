const API_BASE_URL = 'https://manjit123.pythonanywhere.com';

export async function apiFetch(path, body = null, method = null) {
    const options = {
        method: method ?? (body ? 'POST' : 'GET'),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
    };

    if (body) options.body = JSON.stringify(body);

    const url = `${API_BASE_URL}${path}`;

    const res = await fetch(url, options);

    let data = {};
    const contentType = res.headers.get('Content-Type') || '';
    const text = await res.text();

    if (text && contentType.includes('application/json')) {
        try {
            data = JSON.parse(text);
        } catch {
            data = { error: 'Invalid response from server.' };
        }
    } else if (text) {
        data = { error: `Server error (${res.status})` };
    }

    if (!res.ok) {
        throw new Error(data.error || `Request failed with status ${res.status}.`);
    }

    return data;
}