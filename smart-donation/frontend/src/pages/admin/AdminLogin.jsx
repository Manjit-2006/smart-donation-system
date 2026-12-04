import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout, InputField, Alert, Icon } from '../../components/FormComponents';
import { apiFetch } from '../../api';

export default function AdminLogin() {
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

    const handleSubmit = async e => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await apiFetch('/api/admin/login', { email: form.email, password: form.password });
            navigate('/admin/dashboard');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            role="admin"
            badge="Secure zone"
            title="Admin access"
            subtitle="Restricted area — authorised personnel only."
            notice={
                <div className="security-notice">
                    <Icon name="warn" size={16} />
                    <span>All login attempts are logged and monitored. Unauthorised access is a punishable offence.</span>
                </div>
            }
        >
            <Alert>{error}</Alert>
            <form onSubmit={handleSubmit}>
                <div className="form-stack">
                    <InputField label="Admin email" id="a-email" type="email" icon="shield"
                        placeholder="admin@smartdonation.org" value={form.email} onChange={set('email')} required />
                    <InputField label="Admin password" id="a-pw" type="password" icon="key"
                        placeholder="Secure password" value={form.password} onChange={set('password')} required />
                </div>
                <a href="#" className="forgot-link">Forgot password?</a>
                <button type="submit" className="btn-primary btn-warning" disabled={loading}>
                    {loading ? 'Verifying…' : <>Access dashboard <Icon name="arrow" size={16} /></>}
                </button>
            </form>
        </AuthLayout>
    );
}
