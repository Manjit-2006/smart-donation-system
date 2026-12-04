import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout, InputField, Alert, Icon } from '../../components/FormComponents';
import { apiFetch } from '../../api';

export default function DonorLogin() {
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
            await apiFetch('/api/donor/login', { email: form.email, password: form.password });
            navigate('/dashboard');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            role="donor"
            badge="Donor portal"
            title="Welcome back"
            subtitle="Sign in to continue your journey of giving."
            footer={
                <div className="auth-switch">
                    New to Smart Donation Platform? <Link to="/donor/signup">Create account</Link>
                </div>
            }
        >
            <Alert>{error}</Alert>
            <form onSubmit={handleSubmit}>
                <div className="form-stack">
                    <InputField label="Email address" id="d-email" type="email" icon="mail"
                        placeholder="you@email.com" value={form.email} onChange={set('email')} required />
                    <InputField label="Password" id="d-pw" type="password" icon="lock"
                        placeholder="Your password" value={form.password} onChange={set('password')} required />
                </div>
                <a href="#" className="forgot-link">Forgot your password?</a>
                <button type="submit" className="btn-primary" disabled={loading}>
                    {loading ? 'Signing in…' : <>Sign in <Icon name="arrow" size={16} /></>}
                </button>
            </form>
        </AuthLayout>
    );
}
