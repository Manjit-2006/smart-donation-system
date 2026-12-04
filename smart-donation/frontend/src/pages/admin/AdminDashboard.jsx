import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthBackground, Brand, Icon, Alert } from '../../components/FormComponents';
import { apiFetch } from '../../api';
import ThemeToggle from '../../components/ThemeToggle';

const DENIAL_PRESETS = [
    'Incomplete information',
    'Duplicate account',
    'Policy violation',
    'Suspicious activity',
    'Invalid credentials',
    'Unverifiable details',
];

function StatusBadge({ status }) {
    const map = {
        pending: { cls: 'badge-pending', label: 'Pending' },
        approved: { cls: 'badge-approved', label: 'Approved' },
        denied: { cls: 'badge-denied', label: 'Denied' },
    };
    const { cls, label } = map[status] ?? map.pending;
    return <span className={`status-badge ${cls}`}>{label}</span>;
}

function DenyModal({ target, onConfirm, onCancel }) {
    const [reason, setReason] = useState('');
    const [custom, setCustom] = useState('');

    const finalReason = custom.trim() || reason;

    return (
        <div className="modal-overlay">
            <div className="modal-box">
                <h3 className="modal-title">
                    <Icon name="warn" size={18} /> Deny Registration
                </h3>
                <p className="modal-sub">
                    You are about to deny <strong>{target.name}</strong> ({target.email}).
                    Please select or enter a reason.
                </p>

                <div className="preset-chips">
                    {DENIAL_PRESETS.map(p => (
                        <button
                            key={p}
                            type="button"
                            className={`chip ${reason === p && !custom ? 'chip-active' : ''}`}
                            onClick={() => { setReason(p); setCustom(''); }}
                        >
                            {p}
                        </button>
                    ))}
                </div>

                <div className="modal-or"><span>or write a custom reason</span></div>

                <textarea
                    className="modal-textarea"
                    placeholder="Enter a custom reason…"
                    value={custom}
                    onChange={e => { setCustom(e.target.value); setReason(''); }}
                    rows={3}
                />

                <div className="modal-actions">
                    <button className="btn-modal-cancel" onClick={onCancel}>Cancel</button>
                    <button
                        className="btn-modal-confirm"
                        disabled={!finalReason}
                        onClick={() => onConfirm(finalReason)}
                    >
                        <Icon name="warn" size={14} /> Confirm Denial
                    </button>
                </div>
            </div>
        </div>
    );
}

function DonationTrackingTable({ rows }) {
    if (!rows.length) {
        return <p className="empty-state">No donation transfers have been recorded yet.</p>;
    }

    return (
        <div className="reg-table-wrap">
            <table className="reg-table donation-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Donor</th>
                        <th>NGO Receiver</th>
                        <th>Item / Category</th>
                        <th>Donated</th>
                        <th>Remaining</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => (
                        <tr key={row.id}>
                            <td className="td-id">{row.id}</td>
                            <td className="td-name">{row.donor_name}</td>
                            <td className="td-name">{row.ngo_name}</td>
                            <td>
                                <strong>{row.item_name}</strong>
                                <div className="td-category">{row.category}</div>
                            </td>
                            <td className="td-quantity">
                                {row.donated_quantity} {row.unit}
                            </td>
                            <td className="td-quantity remaining">
                                {row.remaining_quantity} {row.unit}
                            </td>
                            <td>
                                <span className={`status-badge ${row.status === 'Completed' ? 'badge-approved' : 'badge-pending'}`}>
                                    {row.status}
                                </span>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function RegistrationTable({ rows, type, onApprove, onDeny }) {
    if (!rows.length) {
        return <p className="empty-state">No {type} registrations yet.</p>;
    }

    return (
        <div className="reg-table-wrap">
            <table className="reg-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Status</th>
                        <th>Denial Reason</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => (
                        <tr key={row.id} className={`row-${row.status}`}>
                            <td className="td-id">{row.id}</td>
                            <td className="td-name">{row.name}</td>
                            <td className="td-email">{row.email}</td>
                            <td><StatusBadge status={row.status} /></td>
                            <td className="td-reason">{row.denial_reason || '—'}</td>
                            <td className="td-actions">
                                {row.status !== 'approved' && (
                                    <button
                                        className="btn-action approve"
                                        onClick={() => onApprove(row)}
                                        title="Approve"
                                    >
                                        <Icon name="check" size={14} /> Approve
                                    </button>
                                )}
                                {row.status !== 'denied' && (
                                    <button
                                        className="btn-action deny"
                                        onClick={() => onDeny(row)}
                                        title="Deny"
                                    >
                                        <Icon name="warn" size={14} /> Deny
                                    </button>
                                )}
                                {row.status === 'approved' && row.status !== 'denied' && (
                                    <span className="action-done">✓ Active</span>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [admin, setAdmin] = useState(null);
    const [tab, setTab] = useState('donors');
    const [donors, setDonors] = useState([]);
    const [ngos, setNgos] = useState([]);
    const [donationTracking, setDonationTracking] = useState([]);
    const [donationSummary, setDonationSummary] = useState({
        records: 0,
        total_matched: 0,
        total_donated: 0,
        total_remaining: 0,
    });
    const [loading, setLoading] = useState(true);
    const [alert, setAlert] = useState({ msg: '', tone: 'error' });
    const [denyTarget, setDenyTarget] = useState(null); // { row, type }

    // ── Auth check
    useEffect(() => {
        apiFetch('/api/me')
            .then(data => {
                if (data.user.role !== 'admin') { navigate('/', { replace: true }); return; }
                setAdmin(data.user);
            })
            .catch(() => navigate('/', { replace: true }));
    }, [navigate]);

    // ── Load data
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [ud, nd, dd] = await Promise.all([
                apiFetch('/api/admin/users'),
                apiFetch('/api/admin/ngos'),
                apiFetch('/api/admin/donations'),
            ]);
            setDonors(ud.users);
            setNgos(nd.ngos);
            setDonationTracking(dd.donations);
            setDonationSummary(dd.summary);
        } catch {
            setAlert({ msg: 'Failed to load data. Is the backend running?', tone: 'error' });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { if (admin) loadData(); }, [admin, loadData]);

    // ── Actions
    const flash = (msg, tone = 'success') => {
        setAlert({ msg, tone });
        setTimeout(() => setAlert({ msg: '', tone: 'error' }), 3500);
    };

    const handleApprove = async (row, type) => {
        try {
            await apiFetch(`/api/admin/${type}/${row.id}/approve`, {});
            flash(`${row.name} approved successfully.`, 'success');
            loadData();
        } catch (e) { flash(e.message); }
    };

    const handleDenyConfirm = async (reason) => {
        const { row, type } = denyTarget;
        setDenyTarget(null);
        try {
            await apiFetch(`/api/admin/${type}/${row.id}/deny`, { reason });
            flash(`${row.name} denied.`, 'warn');
            loadData();
        } catch (e) { flash(e.message); }
    };

    const handleLogout = async () => {
        try { await apiFetch('/api/logout', null, 'POST'); } catch { /* ignore */ }
        navigate('/', { replace: true });
    };

    // ── Stats
    const stats = (list) => ({
        total: list.length,
        pending: list.filter(r => r.status === 'pending').length,
        approved: list.filter(r => r.status === 'approved').length,
        denied: list.filter(r => r.status === 'denied').length,
    });
    const ds = stats(donors);
    const ns = stats(ngos);
    const current = tab === 'donors' ? donors : ngos;
    const currentStats = tab === 'donors' ? ds : ns;
    const currentType = tab === 'donors' ? 'users' : 'ngos';

    return (
        <>
            <AuthBackground subtle />
            {denyTarget && (
                <DenyModal
                    target={denyTarget.row}
                    onConfirm={handleDenyConfirm}
                    onCancel={() => setDenyTarget(null)}
                />
            )}

            <div className="admin-dash">
                {/* ── Nav */}
                <header className="admin-nav">
                    <Brand />
                    <div className="admin-nav-center">
                        <span className="admin-nav-title">Admin Control Panel</span>
                    </div>
                    <div className="dash-user">
                        <div className="dash-avatar"><Icon name="shield" size={18} /></div>
                        <div>
                            <strong>{admin?.name}</strong>
                            <span>Administrator</span>
                        </div>
                        <ThemeToggle />
                        <button className="btn-logout" onClick={handleLogout}>
                            <Icon name="logout" size={15} /> Logout
                        </button>
                    </div>
                </header>

                <div className="admin-body">
                    {/* ── Alert */}
                    {alert.msg && <Alert tone={alert.tone}>{alert.msg}</Alert>}

                    {/* ── Summary stats */}
                    <div className="admin-stats-row">
                        <div className="admin-stat">
                            <span>Total Donors</span><strong>{ds.total}</strong>
                        </div>
                        <div className="admin-stat pending">
                            <span>Pending</span><strong>{ds.pending + ns.pending}</strong>
                        </div>
                        <div className="admin-stat approved">
                            <span>Approved</span><strong>{ds.approved + ns.approved}</strong>
                        </div>
                        <div className="admin-stat denied">
                            <span>Denied</span><strong>{ds.denied + ns.denied}</strong>
                        </div>
                        <div className="admin-stat">
                            <span>Total NGOs</span><strong>{ns.total}</strong>
                        </div>
                    </div>

                    <div className="admin-stats-row donation-summary-row">
                        <div className="admin-stat approved">
                            <span>Total Donated</span><strong>{donationSummary.total_donated}</strong>
                        </div>
                        <div className="admin-stat pending">
                            <span>Matched Quantity</span><strong>{donationSummary.total_matched}</strong>
                        </div>
                        <div className="admin-stat">
                            <span>Remaining</span><strong>{donationSummary.total_remaining}</strong>
                        </div>
                    </div>

                    {/* ── Tabs */}
                    <div className="admin-tabs">
                        <button
                            className={`admin-tab ${tab === 'donors' ? 'active' : ''}`}
                            onClick={() => setTab('donors')}
                        >
                            <Icon name="heart" size={15} /> Donors
                            {ds.pending > 0 && <span className="tab-badge">{ds.pending}</span>}
                        </button>
                        <button
                            className={`admin-tab ${tab === 'ngos' ? 'active' : ''}`}
                            onClick={() => setTab('ngos')}
                        >
                            <Icon name="building" size={15} /> NGOs
                            {ns.pending > 0 && <span className="tab-badge">{ns.pending}</span>}
                        </button>
                        <button
                            className={`admin-tab ${tab === 'donations' ? 'active' : ''}`}
                            onClick={() => setTab('donations')}
                        >
                            <Icon name="chart" size={15} /> Donations
                            {donationSummary.records > 0 && (
                                <span className="tab-badge">{donationSummary.records}</span>
                            )}
                        </button>
                    </div>

                    {/* ── Tab content */}
                    <div className="admin-panel">
                        <div className="admin-panel-head">
                            <h2>
                                {tab === 'donors'
                                    ? 'Donor Registrations'
                                    : tab === 'ngos'
                                        ? 'NGO Registrations'
                                        : 'Donation & NGO Allocation Tracking'}
                            </h2>
                            {tab !== 'donations' && (
                                <div className="mini-stats">
                                    <span className="mini-stat pending">{currentStats.pending} pending</span>
                                    <span className="mini-stat approved">{currentStats.approved} approved</span>
                                    <span className="mini-stat denied">{currentStats.denied} denied</span>
                                </div>
                            )}
                            <button className="btn-refresh" onClick={loadData} title="Refresh">
                                <Icon name="spark" size={15} /> Refresh
                            </button>
                        </div>

                        {loading ? (
                            <div className="loading-screen" style={{ minHeight: 200 }}>
                                <div><div className="spinner" /><p>Loading…</p></div>
                            </div>
                        ) : tab === 'donations' ? (
                            <DonationTrackingTable rows={donationTracking} />
                        ) : (
                            <RegistrationTable
                                rows={current}
                                type={tab}
                                onApprove={row => handleApprove(row, currentType)}
                                onDeny={row => setDenyTarget({ row, type: currentType })}
                            />
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
