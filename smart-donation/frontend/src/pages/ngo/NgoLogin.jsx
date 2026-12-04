import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout, InputField, Alert, Icon } from '../../components/FormComponents';
import { apiFetch } from '../../api';

export default function NgoLogin() {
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
            await apiFetch('/api/ngo/login', { email: form.email, password: form.password });
            navigate('/ngo/dashboard');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            role="ngo"
            badge="NGO portal"
            title="Organisation sign in"
            subtitle="Access your dashboard and manage donations with clarity."
            footer={
                <div className="auth-switch">
                    New organisation? <Link to="/ngo/signup">Register now</Link>
                </div>
            }
        >
            <Alert>{error}</Alert>
            <form onSubmit={handleSubmit}>
                <div className="form-stack">
                    <InputField label="Email address" id="n-email" type="email" icon="mail"
                        placeholder="contact@ngo.org" value={form.email} onChange={set('email')} required />
                    <InputField label="Password" id="n-pw" type="password" icon="lock"
                        placeholder="Your password" value={form.password} onChange={set('password')} required />
                </div>
                <a href="#" className="forgot-link">Forgot your password?</a>
                <button type="submit" className="btn-primary btn-accent" disabled={loading}>
                    {loading ? 'Signing in…' : <>Sign in <Icon name="arrow" size={16} /></>}
                </button>
            </form>
        </AuthLayout>
    );
}
