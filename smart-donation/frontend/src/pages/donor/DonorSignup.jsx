import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout, InputField, Alert, Icon, PasswordStrengthMeter, checkPassword } from '../../components/FormComponents';
import { apiFetch } from '../../api';
import LocationPicker from '../../components/LocationPicker';

export default function DonorSignup() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        firstName: '', lastName: '', email: '', phone: '',
        address: '', city: '', state: '', pincode: '',
        password: '', confirmPassword: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

    const handleSubmit = async e => {
        e.preventDefault();
        setError('');
        if (!checkPassword(form.password)) {
            setError('Password must be at least 8 characters and include uppercase, lowercase, a number, and a symbol.');
            return;
        }
        if (form.password !== form.confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        setLoading(true);
        try {
            const data = await apiFetch('/api/donor/signup', form);
            alert(data.message);
            navigate('/donor/login');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            role="donor"
            wide
            badge="Donor registration"
            title="Create your account"
            subtitle="Join thousands making real change — it takes about a minute."
            footer={
                <div className="auth-switch">
                    Already have an account? <Link to="/donor/login">Sign in</Link>
                </div>
            }
        >
            <Alert>{error}</Alert>
            <form onSubmit={handleSubmit}>
                <div className="form-section-label">Personal info</div>
                <div className="form-grid-2">
                    <InputField label="First name" id="d-fn" icon="user" placeholder="John"
                        value={form.firstName} onChange={set('firstName')} required />
                    <InputField label="Last name" id="d-ln" icon="user" placeholder="Doe"
                        value={form.lastName} onChange={set('lastName')} required />
                </div>
                <div className="form-grid-2" style={{ marginTop: 12 }}>
                    <InputField label="Email address" id="d-email" type="email" icon="mail"
                        placeholder="john@email.com" value={form.email} onChange={set('email')} required />
                    <InputField label="Phone number" id="d-phone" type="tel" icon="phone"
                        placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')} required />
                </div>

                <div className="form-section-label">Address</div>
                <LocationPicker
                    label="Street address"
                    id="d-addr"
                    value={form.address}
                    pincode={form.pincode}
                    onChange={address => setForm(f => ({ ...f, address }))}
                    onLocationSelect={({ city, state, postcode }) => setForm(f => ({
                        ...f,
                        ...(city && { city }),
                        ...(state && { state }),
                        ...(postcode && { pincode: postcode }),
                    }))}
                    required
                />
                <div className="form-grid-3" style={{ marginTop: 12 }}>
                    <InputField label="City" id="d-city" icon="city" placeholder="Mumbai"
                        value={form.city} onChange={set('city')} required />
                    <InputField label="State" id="d-state" icon="map" placeholder="Maharashtra"
                        value={form.state} onChange={set('state')} required />
                    <InputField label="Pincode" id="d-pin" icon="post" placeholder="400001"
                        value={form.pincode} onChange={set('pincode')} required />
                </div>

                <div className="form-section-label">Security</div>
                <div className="form-grid-2">
                    <div>
                        <InputField label="Password" id="d-pw" type="password" icon="lock"
                            placeholder="Min 8 characters" value={form.password} onChange={set('password')} required />
                        <PasswordStrengthMeter password={form.password} />
                    </div>
                    <InputField label="Confirm password" id="d-cpw" type="password" icon="lock"
                        placeholder="Repeat password" value={form.confirmPassword} onChange={set('confirmPassword')} required />
                </div>

                <button type="submit" className="btn-primary" style={{ marginTop: 20 }} disabled={loading}>
                    {loading ? 'Creating account…' : <>Create donor account <Icon name="arrow" size={16} /></>}
                </button>
            </form>
        </AuthLayout>
    );
}
