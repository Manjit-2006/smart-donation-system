/**
 * Thin fetch wrapper — all API calls go through here.
 * The Vite proxy forwards /api/* → http://127.0.0.1:5000
 */
export async function apiFetch(path, body = null, method = null) {
    const options = {
        method: method ?? (body ? 'POST' : 'GET'),
        credentials: 'include',   // send session cookie
        headers: { 'Content-Type': 'application/json' },
    };
    if (body) options.body = JSON.stringify(body);

    const res = await fetch(path, options);

    // Safely parse JSON — guard against empty or non-JSON responses (e.g. 500 HTML pages)
    let data = {};
    const contentType = res.headers.get('Content-Type') || '';
    const text = await res.text();
    if (text && contentType.includes('application/json')) {
        try {
            data = JSON.parse(text);
        } catch {
            // JSON parse failed even though Content-Type said JSON
            data = { error: 'Invalid response from server.' };
        }
    } else if (text) {
        // Non-JSON body (HTML error page etc.) — extract a short message
        data = { error: `Server error (${res.status})` };
    }

    if (!res.ok) {
        throw new Error(data.error || `Request failed with status ${res.status}.`);
    }
    return data;
}
