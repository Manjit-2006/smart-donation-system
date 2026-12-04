import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout, InputField, Alert, Icon, PasswordStrengthMeter, checkPassword } from '../../components/FormComponents';
import { apiFetch } from '../../api';
import LocationPicker from '../../components/LocationPicker';

export default function NgoSignup() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        ngoName: '', regNumber: '', email: '', phone: '',
        website: '', description: '',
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
            const data = await apiFetch('/api/ngo/signup', form);
            alert(data.message);
            navigate('/ngo/login');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            role="ngo"
            wide
            badge="NGO registration"
            title="Register organisation"
            subtitle="Get verified and start receiving transparent, AI-matched donations."
            footer={
                <div className="auth-switch">
                    Already registered? <Link to="/ngo/login">Sign in</Link>
                </div>
            }
        >
            <Alert>{error}</Alert>
            <form onSubmit={handleSubmit}>
                <div className="form-section-label">Organisation details</div>
                <div className="form-grid-2">
                    <InputField label="NGO name" id="n-name" icon="building" placeholder="Help Foundation"
                        value={form.ngoName} onChange={set('ngoName')} required />
                    <InputField label="Registration number" id="n-reg" icon="file" placeholder="MH/2024/0001234"
                        value={form.regNumber} onChange={set('regNumber')} required />
                </div>
                <div className="form-grid-2" style={{ marginTop: 12 }}>
                    <InputField label="Email address" id="n-email" type="email" icon="mail"
                        placeholder="contact@ngo.org" value={form.email} onChange={set('email')} required />
                    <InputField label="Phone number" id="n-phone" type="tel" icon="phone"
                        placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')} required />
                </div>
                <div style={{ marginTop: 12 }}>
                    <InputField label="Website (optional)" id="n-web" type="url" icon="globe"
                        placeholder="https://yourngo.org" value={form.website} onChange={set('website')} />
                </div>
                <div className="form-group" style={{ marginTop: 12 }}>
                    <label className="field-label" htmlFor="n-desc">Description</label>
                    <div className="input-wrap">
                        <textarea id="n-desc" className="field-input no-icon" rows={3} required
                            placeholder="Briefly describe your NGO's mission and the causes you support…"
                            value={form.description} onChange={set('description')} />
                    </div>
                </div>

                <div className="form-section-label">Address</div>
                <LocationPicker
                    label="Street address"
                    id="n-addr"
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
                    <InputField label="City" id="n-city" icon="city" placeholder="Delhi"
                        value={form.city} onChange={set('city')} required />
                    <InputField label="State" id="n-state" icon="map" placeholder="Delhi"
                        value={form.state} onChange={set('state')} required />
                    <InputField label="Pincode" id="n-pin" icon="post" placeholder="110001"
                        value={form.pincode} onChange={set('pincode')} required />
                </div>

                <div className="form-section-label">Security</div>
                <div className="form-grid-2">
                    <div>
                        <InputField label="Password" id="n-pw" type="password" icon="lock"
                            placeholder="Min 8 characters" value={form.password} onChange={set('password')} required />
                        <PasswordStrengthMeter password={form.password} />
                    </div>
                    <InputField label="Confirm password" id="n-cpw" type="password" icon="lock"
                        placeholder="Repeat password" value={form.confirmPassword} onChange={set('confirmPassword')} required />
                </div>

                <button type="submit" className="btn-primary btn-accent" style={{ marginTop: 20 }} disabled={loading}>
                    {loading ? 'Registering…' : <>Register organisation <Icon name="arrow" size={16} /></>}
                </button>
            </form>
        </AuthLayout>
    );
}
