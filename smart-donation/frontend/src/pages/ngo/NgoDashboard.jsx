import { createPortal } from 'react-dom';
import { useState, useEffect, useCallback, useId, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthBackground, Brand, Icon } from '../../components/FormComponents';
import { apiFetch } from '../../api';
import ThemeToggle from '../../components/ThemeToggle';
import LocationPicker from '../../components/LocationPicker';

const ITEM_PRESETS = [
    { label: '-- Choose Item --', value: '', category: '' },
    { label: 'Clothing (Shirts, Pants, Sweaters)', value: 'Clothing', category: 'Clothing' },
    { label: 'Shirts & Tops', value: 'Shirts & Tops', category: 'Clothing' },
    { label: 'Trousers & Jeans', value: 'Trousers & Jeans', category: 'Clothing' },
    { label: "Children's Clothing", value: "Children's Clothing", category: 'Clothing' },
    { label: 'School Uniforms', value: 'School Uniforms', category: 'Clothing' },
    { label: 'Sarees & Traditional Clothing', value: 'Sarees & Traditional Clothing', category: 'Clothing' },
    { label: 'Winter Blankets & Warm Jackets', value: 'Winter Blankets', category: 'Clothing' },
    { label: 'Shoes & Sandals', value: 'Footwear', category: 'Clothing' },
    { label: 'Dry Rations & Food Staples (Rice, Wheat, Dal)', value: 'Dry Rations & Staples', category: 'Food & Nutrition' },
    { label: 'Rice', value: 'Rice', category: 'Food & Nutrition' },
    { label: 'Wheat Flour & Grains', value: 'Wheat Flour & Grains', category: 'Food & Nutrition' },
    { label: 'Pulses & Lentils', value: 'Pulses & Lentils', category: 'Food & Nutrition' },
    { label: 'Cooking Oil & Spices', value: 'Cooking Oil & Spices', category: 'Food & Nutrition' },
    { label: 'Packaged Meals & Groceries', value: 'Packaged Food', category: 'Food & Nutrition' },
    { label: 'Fresh Fruits & Vegetables', value: 'Fresh Fruits & Vegetables', category: 'Food & Nutrition' },
    { label: 'Baby Food & Infant Formula', value: 'Baby Food & Infant Formula', category: 'Food & Nutrition' },
    { label: 'School Stationery & Study Kits', value: 'School Stationery Kits', category: 'Education' },
    { label: 'Notebooks & Writing Supplies', value: 'Notebooks & Writing Supplies', category: 'Education' },
    { label: 'Textbooks & Educational Reading Books', value: 'Books & Learning Material', category: 'Education' },
    { label: 'School Bags & Backpacks', value: 'School Bags & Backpacks', category: 'Education' },
    { label: 'Art & Craft Supplies', value: 'Art & Craft Supplies', category: 'Education' },
    { label: 'First-Aid Kits & Medical Supplies', value: 'First-Aid & Medical Supplies', category: 'Healthcare' },
    { label: 'Prescription Medicines', value: 'Prescription Medicines', category: 'Healthcare' },
    { label: 'Mobility Aids (Wheelchairs, Walkers)', value: 'Mobility Aids', category: 'Healthcare' },
    { label: 'Hygiene & Sanitary Kits', value: 'Hygiene & Sanitation', category: 'Healthcare' },
    { label: 'Adult Diapers & Incontinence Supplies', value: 'Adult Diapers', category: 'Healthcare' },
    { label: 'Soap, Shampoo & Personal Care', value: 'Personal Care Supplies', category: 'Healthcare' },
    { label: 'Refurbished Laptops & Student Tablets', value: 'Digital Learning Devices', category: 'Technology' },
    { label: 'Mobile Phones', value: 'Mobile Phones', category: 'Technology' },
    { label: 'Chargers & Computer Accessories', value: 'Chargers & Computer Accessories', category: 'Technology' },
    { label: 'Mattresses & Bedding', value: 'Mattresses & Bedding', category: 'Household' },
    { label: 'Kitchen Utensils & Cookware', value: 'Kitchen Utensils & Cookware', category: 'Household' },
    { label: 'Water Filters & Storage Containers', value: 'Water Filters & Storage Containers', category: 'Household' },
    { label: 'Cleaning Supplies', value: 'Cleaning Supplies', category: 'Household' },
    { label: 'Toys & Games', value: 'Toys & Games', category: 'Childcare' },
    { label: 'Baby Care Kits', value: 'Baby Care Kits', category: 'Childcare' },
    { label: 'Other Essential Resource', value: 'Other Resource', category: 'General' },
];

const URGENCY_OPTIONS = [
    { label: 'Low (Routine requirement)', value: 'Low' },
    { label: 'Medium (Standard requirement)', value: 'Medium' },
    { label: 'High (Urgent within 48-72h)', value: 'High' },
    { label: 'Critical (Immediate crisis/shortage)', value: 'Critical' },
];

// 5-Step Workflow Configuration
const WORKFLOW_STEPS = [
    { key: 'Matched', label: '1. Matched' },
    { key: 'Pickup Scheduled', label: '2. Pickup Scheduled' },
    { key: 'Received', label: '3. Received' },
    { key: 'Proof Uploaded', label: '4. Proof Uploaded' },
    { key: 'Completed', label: '5. Completed' }
];

function WorkflowStepper({ currentStatus }) {
    if (currentStatus === 'Cancelled') {
        return <p className="wf-donor-stage-note">The donor cancelled this pickup request.</p>;
    }

    const stepOrder = ['Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded', 'Completed'];
    const currentIndex = stepOrder.indexOf(currentStatus);
    const activeIdx = currentIndex >= 0 ? currentIndex : 0;
    const progressPct = (activeIdx / (stepOrder.length - 1)) * 100;

    return (
        <div className="wf-stepper">
            <div className="wf-stepper-line">
                <div className="wf-stepper-fill" style={{ width: `${progressPct}%` }} />
            </div>
            {WORKFLOW_STEPS.map((s, idx) => {
                const isCompleted = idx < activeIdx || currentStatus === 'Completed';
                const isActive = idx === activeIdx && currentStatus !== 'Completed';
                return (
                    <div key={s.key} className={`wf-step-item ${isCompleted ? 'completed' : isActive ? 'active' : ''}`}>
                        <div className="wf-step-node">
                            {isCompleted ? <Icon name="check" size={16} /> : (idx + 1)}
                        </div>
                        <span className="wf-step-label">{s.label}</span>
                    </div>
                );
            })}
        </div>
    );
}

function getStatusBadgeClass(status) {
    switch (status) {
        case 'Matched': return 'wf-status-matched';
        case 'Pickup Scheduled': return 'wf-status-scheduled';
        case 'Received': return 'wf-status-received';
        case 'Proof Uploaded': return 'wf-status-proof';
        case 'Completed': return 'wf-status-completed';
        case 'Cancelled': return 'wf-status-cancelled';
        default: return 'wf-status-matched';
    }
}

export default function NgoDashboard() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') || 'create_request';

    const [ngo, setNgo] = useState(null);
    const ngoId = ngo?.id;
    const [loading, setLoading] = useState(true);
    const [requests, setRequests] = useState([]);
    const [loadingRequests, setLoadingRequests] = useState(false);

    // Fulfillments & Notifications state
    const [fulfillments, setFulfillments] = useState([]);
    const [loadingFulfillments, setLoadingFulfillments] = useState(false);
    const [inventory, setInventory] = useState([]);
    const [loadingInventory, setLoadingInventory] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [showNotifs, setShowNotifs] = useState(false);

    // Form state for Create Donation Request
    const [form, setForm] = useState({
        itemName: '',
        category: '',
        quantity: '1',
        urgency: 'Medium',
        neededBy: '',
        location: '',
        notes: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [formSuccess, setFormSuccess] = useState('');
    const [formError, setFormError] = useState('');

    // Proof Upload Modal State
    const proofFileInputRef = useRef(null);
    const [activeProofModal, setActiveProofModal] = useState(null);
    const [proofForm, setProofForm] = useState({
        proofImage: '',
        proofNotes: '',
        quantityReceived: ''
    });
    const [submittingProof, setSubmittingProof] = useState(false);

    // Image Zoom Modal
    const [previewImage, setPreviewImage] = useState(null);

    const formSelectItemId = useId();
    const formCategoryId = useId();
    const formQuantityId = useId();
    const formUrgencyId = useId();
    const formNeededById = useId();
    const formLocationId = useId();
    const formNotesId = useId();

    // Verify authentication on mount
    useEffect(() => {
        apiFetch('/api/me')
            .then(data => {
                if (data.user.role !== 'ngo') {
                    navigate('/dashboard', { replace: true });
                    return;
                }
                setNgo(data.user);
            })
            .catch(() => navigate('/ngo/login', { replace: true }))
            .finally(() => setLoading(false));
    }, [navigate]);

    // Fetch Notifications
    const fetchNotifications = useCallback(async () => {
        try {
            const res = await apiFetch('/api/notifications');
            setNotifications(res?.notifications || []);
            setUnreadCount(res?.unread_count || 0);
        } catch {
            // ignore
        }
    }, []);

    // Mark Notifications Read
    const handleMarkAllRead = async () => {
        try {
            await apiFetch('/api/notifications/read', null, 'POST');
            setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
            setUnreadCount(0);
        } catch {
            // ignore
        }
    };

    // Load requests when viewing 'my_requests' or 'overview'
    const loadRequests = useCallback(async () => {
        setLoadingRequests(true);
        try {
            const data = await apiFetch('/api/ngo/requests');
            setRequests(data.requests || []);
        } catch {
            setRequests([]);
        } finally {
            setLoadingRequests(false);
        }
    }, []);

    // Load Fulfillments
    const loadFulfillments = useCallback(async () => {
        setLoadingFulfillments(true);
        try {
            const data = await apiFetch('/api/fulfillments');
            setFulfillments(data.fulfillments || []);
        } catch {
            setFulfillments([]);
        } finally {
            setLoadingFulfillments(false);
        }
    }, []);

    const loadInventory = useCallback(async () => {
        setLoadingInventory(true);
        try {
            const data = await apiFetch('/api/ngo/inventory');
            setInventory(data.inventory || []);
        } catch {
            setInventory([]);
        } finally {
            setLoadingInventory(false);
        }
    }, []);

    useEffect(() => {
        if (!ngo) return;
        loadRequests();
        loadFulfillments();
        loadInventory();
        fetchNotifications();
    }, [ngo, loadRequests, loadFulfillments, loadInventory, fetchNotifications]);

    // Refresh fulfillments when tab switches to 'matched'
    useEffect(() => {
        if (!ngo) return;
        if (activeTab === 'matched') {
            loadFulfillments();
        } else if (activeTab === 'my_requests' || activeTab === 'overview') {
            loadRequests();
        }
    }, [ngo, activeTab, loadFulfillments, loadRequests]);

    useEffect(() => {
        if (!ngoId) return undefined;
        const timer = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                loadFulfillments();
                loadInventory();
                fetchNotifications();
            }
        }, 5000);
        return () => window.clearInterval(timer);
    }, [ngoId, loadFulfillments, loadInventory, fetchNotifications]);

    const handleTabChange = (tabName) => {
        setSearchParams({ tab: tabName });
        setFormSuccess('');
        setFormError('');
        setShowNotifs(false);
    };

    const handleItemChange = (e) => {
        const val = e.target.value;
        const matched = ITEM_PRESETS.find(p => p.value === val);
        setForm(prev => ({
            ...prev,
            itemName: val,
            category: matched?.category || prev.category,
        }));
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setFormError('');
        setFormSuccess('');

        if (!form.itemName) {
            setFormError('Please select or specify an item.');
            return;
        }
        if (!form.quantity || Number(form.quantity) <= 0) {
            setFormError('Please enter a valid quantity.');
            return;
        }
        if (!form.location.trim()) {
            setFormError('Please enter a delivery or pickup location.');
            return;
        }

        setSubmitting(true);
        try {
            await apiFetch('/api/ngo/requests', {
                itemName: form.itemName,
                category: form.category || 'General',
                quantity: Number(form.quantity),
                urgency: form.urgency,
                neededBy: form.neededBy,
                location: form.location,
                notes: form.notes,
            });

            setFormSuccess('Donation request published successfully! Matched donors will be notified.');
            setForm({
                itemName: '',
                category: '',
                quantity: '1',
                urgency: 'Medium',
                neededBy: '',
                location: '',
                notes: '',
            });
            loadRequests();
            fetchNotifications();
        } catch (err) {
            setFormError(err.message || 'Failed to submit request. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteRequest = async (id) => {
        if (!window.confirm('Are you sure you want to cancel this request?')) return;
        try {
            await apiFetch(`/api/ngo/requests/${id}`, null, 'DELETE');
            loadRequests();
        } catch (err) {
            alert(err.message || 'Failed to cancel request.');
        }
    };

    // ─── NGO Workflow Handlers ─────────────────────────────────────────
    const handleMarkReceived = async (fId) => {
        try {
            await apiFetch(`/api/fulfillments/${fId}/receive`, null, 'POST');
            alert('Items marked as received! Please upload delivery verification proof.');
            loadFulfillments();
            fetchNotifications();
        } catch (err) {
            alert(err.message || 'Failed to update received status.');
        }
    };

    const handleConfirmPickup = async (fId) => {
        try {
            await apiFetch(`/api/fulfillments/${fId}/confirm-pickup`, null, 'POST');
            alert('Pickup confirmed. The donor has been notified.');
            await loadFulfillments();
            fetchNotifications();
        } catch (err) {
            alert(err.message || 'Failed to confirm pickup.');
        }
    };

    const handleProofFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            alert('Please select an image file.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setProofForm(prev => ({ ...prev, proofImage: reader.result }));
        };
        reader.readAsDataURL(file);
    };

    const handleUploadProofSubmit = async (e) => {
        e.preventDefault();
        if (!activeProofModal || !proofForm.proofImage) {
            alert('Please select a photo image.');
            return;
        }
        setSubmittingProof(true);
        try {
            await apiFetch(`/api/fulfillments/${activeProofModal.id}/upload-proof`, {
                proofImage: proofForm.proofImage,
                proofNotes: proofForm.proofNotes,
                quantityReceived: Number(proofForm.quantityReceived)
            }, 'POST');
            alert('Delivery proof photo uploaded! Confirm receipt to complete the workflow.');
            setActiveProofModal(null);
            setProofForm({ proofImage: '', proofNotes: '', quantityReceived: '' });
            loadFulfillments();
            fetchNotifications();
        } catch (err) {
            alert(err.message || 'Failed to upload proof.');
        } finally {
            setSubmittingProof(false);
        }
    };

    const handleConfirmReceipt = async (fId) => {
        if (!window.confirm('Confirm receipt of these donated items? This updates inventory progress and completes the donation loop.')) {
            return;
        }
        try {
            await apiFetch(`/api/fulfillments/${fId}/confirm-receipt`, null, 'POST');
            alert('🎉 Receipt confirmed! The donor has been notified and request progress updated.');
            loadFulfillments();
            loadInventory();
            loadRequests();
            fetchNotifications();
        } catch (err) {
            alert(err.message || 'Failed to confirm receipt.');
        }
    };

    const handleLogout = async () => {
        try { await apiFetch('/api/logout', null, 'POST'); } catch { /* ignore */ }
        navigate('/', { replace: true });
    };

    if (loading) {
        return (
            <>
                <AuthBackground subtle />
                <div className="loading-screen">
                    <div className="loading-box">
                        <div className="spinner" />
                        <p>Loading NGO Workspace…</p>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <AuthBackground subtle />
            <div className="dash-page ngo-dashboard-page">
                {/* Top Site Navigation */}
                <header className="dash-nav">
                    <Brand />
                    <div className="dash-user" style={{ position: 'relative' }}>
                        <div className="dash-avatar"><Icon name="building" size={18} /></div>
                        <div className="dash-user-info">
                            <strong>{ngo?.name || 'NGO Partner'}</strong>
                            <span className="user-role-tag">
                                <span className="status-live-dot" /> Verified NGO
                            </span>
                        </div>
                        <ThemeToggle />

                        {/* NGO Topbar Notifications Bell */}
                        <div>
                            <button
                                type="button"
                                className="dash-nav-icon-btn"
                                title={unreadCount > 0 ? `${unreadCount} Unread Notifications` : 'Notifications'}
                                onClick={() => {
                                    setShowNotifs(prev => {
                                        const next = !prev;
                                        if (next) fetchNotifications();
                                        return next;
                                    });
                                }}
                                aria-label="Toggle notifications"
                            >
                                <Icon name="bell" size={18} />
                                {unreadCount > 0 && (
                                    <span className="nav-notif-pill">{unreadCount}</span>
                                )}
                            </button>

                            {showNotifs && createPortal(
                                <>
                                    <div
                                        className="notif-drawer-backdrop"
                                        onClick={() => setShowNotifs(false)}
                                    />
                                    <aside className="notif-side-drawer" role="dialog" aria-label="Notifications panel">
                                        <div className="notif-header">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <Icon name="bell" size={18} />
                                                <span className="notif-header-title">Notifications</span>
                                                {unreadCount > 0 && (
                                                    <span className="nav-notif-pill-inline">{unreadCount}</span>
                                                )}
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                {unreadCount > 0 && (
                                                    <button type="button" className="btn-mark-all" onClick={handleMarkAllRead}>
                                                        Mark all read
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    className="btn-close-notif-drawer"
                                                    onClick={() => setShowNotifs(false)}
                                                    title="Close notifications"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        </div>

                                        <div className="notif-list">
                                            {notifications.length === 0 ? (
                                                <div className="notif-empty-state">
                                                    <Icon name="bell" size={32} />
                                                    <p>No notifications yet</p>
                                                    <span>Live updates about donor fulfillments, pickup dates, and proofs will appear here.</span>
                                                </div>
                                            ) : (
                                                notifications.map(n => (
                                                    <div
                                                        key={n.id}
                                                        className={`notif-item ${!n.is_read ? 'unread' : ''}`}
                                                        onClick={() => {
                                                            if (n.link_tab) handleTabChange(n.link_tab);
                                                            setShowNotifs(false);
                                                        }}
                                                        style={{ cursor: n.link_tab ? 'pointer' : 'default' }}
                                                    >
                                                        <div className="notif-icon-col">
                                                            <Icon name={n.type === 'match' ? 'spark' : n.type === 'pickup' ? 'city' : n.type === 'proof' ? 'camera' : 'bell'} size={15} />
                                                        </div>
                                                        <div className="notif-content-col">
                                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                                                <strong className="notif-item-title">{n.title}</strong>
                                                                {!n.is_read && <span className="notif-unread-dot" />}
                                                            </div>
                                                            <span className="notif-item-text">{n.message}</span>
                                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
                                                                <span className="notif-item-time">{n.created_at ? n.created_at.split(' ')[0] : 'Just now'}</span>
                                                                {n.link_tab && (
                                                                    <span className="notif-link-hint">
                                                                        Open {n.link_tab.replace('_', ' ')} →
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </aside>
                                </>,
                                document.body
                            )}
                        </div>

                        <button className="btn-logout" onClick={handleLogout} title="Sign out">
                            <Icon name="logout" size={15} /> Logout
                        </button>
                    </div>
                </header>

                {/* Main NGO Workspace Shell */}
                <div className="ngo-workspace-shell">
                    {/* NGO Navigation Sidebar */}
                    <aside className="ngo-sidebar">
                        <div className="ngo-sidebar-top">
                            <span className="ngo-nav-kicker">NGO Workspace</span>
                            <h2 className="ngo-org-name">{ngo?.name}</h2>
                        </div>

                        <nav className="ngo-nav-menu" aria-label="NGO Navigation">
                            <button
                                type="button"
                                className={`ngo-nav-item ${activeTab === 'overview' ? 'active' : ''}`}
                                onClick={() => handleTabChange('overview')}
                            >
                                <Icon name="chart" size={16} />
                                <span>Dashboard</span>
                            </button>

                            <button
                                type="button"
                                className={`ngo-nav-item ${activeTab === 'create_request' ? 'active' : ''}`}
                                onClick={() => handleTabChange('create_request')}
                            >
                                <Icon name="file" size={16} />
                                <span>Create Request</span>
                                <span className="tab-pill-highlight">New</span>
                            </button>

                            <button
                                type="button"
                                className={`ngo-nav-item ${activeTab === 'my_requests' ? 'active' : ''}`}
                                onClick={() => handleTabChange('my_requests')}
                            >
                                <Icon name="gift" size={16} />
                                <span>My Requests</span>
                                {requests.length > 0 && (
                                    <span className="tab-count-badge">{requests.length}</span>
                                )}
                            </button>

                            <button
                                type="button"
                                className={`ngo-nav-item ${activeTab === 'matched' ? 'active' : ''}`}
                                onClick={() => handleTabChange('matched')}
                            >
                                <Icon name="spark" size={16} />
                                <span>Matched Donations</span>
                                {fulfillments.length > 0 && (
                                    <span className="tab-count-badge">{fulfillments.length}</span>
                                )}
                            </button>

                            <button
                                type="button"
                                className={`ngo-nav-item ${activeTab === 'settings' ? 'active' : ''}`}
                                onClick={() => handleTabChange('settings')}
                            >
                                <Icon name="shield" size={16} />
                                <span>Organisation Info</span>
                            </button>
                        </nav>

                        <div className="ngo-sidebar-bottom">
                            <div className="ngo-trust-card">
                                <div className="trust-head">
                                    <Icon name="shield" size={15} />
                                    <span>TRUST BADGE</span>
                                </div>
                                <p>100% Verified Non-Profit Status Active.</p>
                            </div>
                        </div>
                    </aside>

                    {/* NGO Main Content Area */}
                    <main className="ngo-main-content">
                        {/* ─── TAB: CREATE DONATION REQUEST ─── */}
                        {activeTab === 'create_request' && (
                            <section className="ngo-card-panel create-request-panel">
                                <div className="ngo-panel-header">
                                    <div className="header-badge-icon">
                                        <Icon name="file" size={20} />
                                    </div>
                                    <div>
                                        <h1 className="panel-title">Create Donation Request</h1>
                                        <p className="panel-subtitle">
                                            Define donation resources your organization currently needs.
                                        </p>
                                    </div>
                                </div>

                                {formSuccess && (
                                    <div className="alert alert-success animate-fade-in" role="status">
                                        <Icon name="check" size={16} />
                                        <span>{formSuccess}</span>
                                    </div>
                                )}

                                {formError && (
                                    <div className="alert alert-error animate-fade-in" role="alert">
                                        <Icon name="warn" size={16} />
                                        <span>{formError}</span>
                                    </div>
                                )}

                                <form onSubmit={handleFormSubmit} className="create-request-form">
                                    {/* 1. SELECT ITEM */}
                                    <div className="form-group">
                                        <label htmlFor={formSelectItemId} className="field-label">
                                            SELECT ITEM <span className="req-star">*</span>
                                        </label>
                                        <div className="input-wrap">
                                            <select
                                                id={formSelectItemId}
                                                className="field-input no-icon select-field"
                                                value={form.itemName}
                                                onChange={handleItemChange}
                                                required
                                            >
                                                {ITEM_PRESETS.map((p, i) => (
                                                    <option key={i} value={p.value}>
                                                        {p.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    {/* 2. CATEGORY & QUANTITY REQUIRED */}
                                    <div className="form-row-2col">
                                        <div className="form-group">
                                            <label htmlFor={formCategoryId} className="field-label">CATEGORY</label>
                                            <div className="input-wrap">
                                                <input
                                                    id={formCategoryId}
                                                    type="text"
                                                    className="field-input no-icon"
                                                    placeholder="e.g. Clothing, Food, Education"
                                                    value={form.category}
                                                    onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                                                />
                                            </div>
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor={formQuantityId} className="field-label">
                                                QUANTITY REQUIRED <span className="req-star">*</span>
                                            </label>
                                            <div className="input-wrap">
                                                <input
                                                    id={formQuantityId}
                                                    type="number"
                                                    min="1"
                                                    className="field-input no-icon"
                                                    placeholder="1"
                                                    value={form.quantity}
                                                    onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                                                    required
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* 3. URGENCY LEVEL & NEEDED BY DATE */}
                                    <div className="form-row-2col">
                                        <div className="form-group">
                                            <label htmlFor={formUrgencyId} className="field-label">
                                                URGENCY LEVEL <span className="req-star">*</span>
                                            </label>
                                            <div className="input-wrap">
                                                <select
                                                    id={formUrgencyId}
                                                    className="field-input no-icon select-field"
                                                    value={form.urgency}
                                                    onChange={e => setForm(f => ({ ...f, urgency: e.target.value }))}
                                                    required
                                                >
                                                    {URGENCY_OPTIONS.map(opt => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor={formNeededById} className="field-label">NEEDED BY DATE</label>
                                            <div className="input-wrap">
                                                <input
                                                    id={formNeededById}
                                                    type="date"
                                                    className="field-input no-icon"
                                                    value={form.neededBy}
                                                    onChange={e => setForm(f => ({ ...f, neededBy: e.target.value }))}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* 4. DELIVERY / PICKUP LOCATION */}
                                    <div className="form-group">
                                        <LocationPicker
                                            id={formLocationId}
                                            label="DELIVERY / PICKUP LOCATION"
                                            required
                                            value={form.location}
                                            onChange={location => setForm(f => ({ ...f, location }))}
                                        />
                                    </div>

                                    {/* 5. REQUEST NOTES / DETAILS */}
                                    <div className="form-group">
                                        <label htmlFor={formNotesId} className="field-label">REQUEST NOTES / DETAILS</label>
                                        <div className="input-wrap">
                                            <textarea
                                                id={formNotesId}
                                                className="field-input no-icon"
                                                placeholder="Specify sizing, styles, or other preferences..."
                                                rows={4}
                                                value={form.notes}
                                                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                                            />
                                        </div>
                                    </div>

                                    {/* 6. ACTION BUTTONS */}
                                    <div className="form-action-footer">
                                        <button
                                            type="button"
                                            className="btn-cancel"
                                            onClick={() => handleTabChange('my_requests')}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="btn-submit-request"
                                            disabled={submitting}
                                        >
                                            {submitting ? 'Submitting…' : 'Submit Request'}
                                        </button>
                                    </div>
                                </form>
                            </section>
                        )}

                        {/* ─── TAB: MY REQUESTS (With Real-Time Fulfillment Progress) ─── */}
                        {activeTab === 'my_requests' && (
                            <section className="ngo-card-panel">
                                <div className="panel-header-row">
                                    <div>
                                        <h2 className="panel-title">Active Donation Requests &amp; Fulfillment Progress</h2>
                                        <p className="panel-subtitle">Manage all active resource requests and monitor progress toward targets.</p>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-primary-sm"
                                        onClick={() => handleTabChange('create_request')}
                                    >
                                        <Icon name="file" size={14} /> New Request
                                    </button>
                                </div>

                                {loadingRequests ? (
                                    <p className="loading-text">Loading requests…</p>
                                ) : requests.length === 0 ? (
                                    <div className="empty-state-card">
                                        <Icon name="gift" size={32} />
                                        <h3>No Donation Requests Yet</h3>
                                        <p>Create your first donation request so matched donors can fulfill your organization's needs.</p>
                                        <button
                                            type="button"
                                            className="btn-primary"
                                            onClick={() => handleTabChange('create_request')}
                                        >
                                            Create Request
                                        </button>
                                    </div>
                                ) : (
                                    <div className="requests-table-wrap">
                                        <table className="ngo-table">
                                            <thead>
                                                <tr>
                                                    <th>Item &amp; Progress</th>
                                                    <th>Category</th>
                                                    <th>Remaining</th>
                                                    <th>Urgency</th>
                                                    <th>Needed By</th>
                                                    <th>Location</th>
                                                    <th>Status</th>
                                                    <th>Action</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {requests.map(req => {
                                                    const fulfilled = req.fulfilled_quantity || 0;
                                                    const remaining = req.quantity || 0;
                                                    const total = remaining + fulfilled;
                                                    const pct = total > 0 ? Math.min(100, Math.round((fulfilled / total) * 100)) : (req.status === 'Fulfilled' ? 100 : 0);

                                                    return (
                                                        <tr key={req.id}>
                                                            <td style={{ minWidth: '220px' }}>
                                                                <strong>{req.item_name}</strong>
                                                                <div className="ngo-progress-wrap">
                                                                    <div className="ngo-progress-label-row">
                                                                        <span>Fulfilled: {fulfilled} / {total} units</span>
                                                                        <span>{pct}%</span>
                                                                    </div>
                                                                    <div className="ngo-progress-track">
                                                                        <div className="ngo-progress-fill" style={{ width: `${pct}%` }} />
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td><span className="category-chip">{req.category}</span></td>
                                                            <td><strong>{req.quantity}</strong> units</td>
                                                            <td>
                                                                <span className={`urgency-chip urgency-${(req.urgency || 'medium').toLowerCase()}`}>
                                                                    {req.urgency}
                                                                </span>
                                                            </td>
                                                            <td>{req.needed_by || 'Flexible'}</td>
                                                            <td className="location-cell">{req.location}</td>
                                                            <td>
                                                                <span className={`status-badge ${req.status === 'Fulfilled' ? 'badge-approved' : 'badge-pending'}`}>
                                                                    {req.status || 'Active'}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <button
                                                                    type="button"
                                                                    className="btn-delete-row"
                                                                    onClick={() => handleDeleteRequest(req.id)}
                                                                    title="Cancel request"
                                                                >
                                                                    Cancel
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        )}

                        {/* ─── TAB: DASHBOARD OVERVIEW ─── */}
                        {activeTab === 'overview' && (
                            <div className="overview-container">
                                <div className="ngo-hero-banner">
                                    <span className="role-badge ngo">NGO Workspace</span>
                                    <h1 className="overview-greeting">Welcome, {ngo?.name} 👋</h1>
                                    <p className="overview-copy">
                                        Track incoming donor matches, create resource demands, and maintain 100% verified trust on Smart Donation Platform.
                                    </p>
                                </div>

                                <div className="ngo-metrics-grid">
                                    <article className="ngo-metric-card">
                                        <span className="metric-label">Active Requests</span>
                                        <strong className="metric-value">{requests.filter(r => r.status !== 'Fulfilled').length}</strong>
                                    </article>
                                    <article className="ngo-metric-card">
                                        <span className="metric-label">Units Needed</span>
                                        <strong className="metric-value">
                                            {requests.reduce((acc, r) => acc + (Number(r.quantity) || 0), 0)}
                                        </strong>
                                    </article>
                                    <article className="ngo-metric-card">
                                        <span className="metric-label">Active Fulfillments</span>
                                        <strong className="metric-value">{fulfillments.length}</strong>
                                    </article>
                                    <article className="ngo-metric-card">
                                        <span className="metric-label">Trust Score</span>
                                        <strong className="metric-value text-green">100%</strong>
                                    </article>
                                </div>

                                <div className="quick-cta-card">
                                    <div className="cta-left">
                                        <h3>Need More Supplies or Support?</h3>
                                        <p>Publish a clear request specifying items, quantities, and urgency to reach donors immediately.</p>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={() => handleTabChange('create_request')}
                                    >
                                        <Icon name="file" size={16} /> Create Donation Request
                                    </button>
                                </div>

                                <section className="ngo-card-panel ngo-overview-donors">
                                    <div className="panel-header-row">
                                        <div>
                                            <h2 className="panel-title">Donors to Your Organization</h2>
                                            <p className="panel-subtitle">Real donor and item details from donations linked to your NGO.</p>
                                        </div>
                                        <button
                                            type="button"
                                            className="btn-primary-sm"
                                            onClick={loadFulfillments}
                                            disabled={loadingFulfillments}
                                        >
                                            {loadingFulfillments ? 'Refreshing…' : 'Refresh Donors'}
                                        </button>
                                    </div>

                                    {loadingFulfillments ? (
                                        <p className="loading-text">Loading donor contributions…</p>
                                    ) : fulfillments.length === 0 ? (
                                        <div className="empty-state-card">
                                            <Icon name="gift" size={28} />
                                            <h3>No donations linked to your organization yet</h3>
                                            <p>Donor details will appear here when a donor selects one of your requests and confirms a donation.</p>
                                        </div>
                                    ) : (
                                        <div className="ngo-donor-list">
                                            {fulfillments.map(donation => (
                                                <article className="ngo-donor-row" key={donation.id}>
                                                    <div className="ngo-donor-item">
                                                        <strong>{donation.item_name}</strong>
                                                        <span>
                                                            {donation.category} · {donation.quantity_received ?? donation.quantity} {donation.unit || 'units'}
                                                            {donation.quantity_received != null ? ' received' : ' pledged'}
                                                        </span>
                                                    </div>
                                                    <div className="ngo-donor-identity">
                                                        <strong>{donation.donor_name}</strong>
                                                        {donation.donor_email
                                                            ? <a href={`mailto:${donation.donor_email}`}>{donation.donor_email}</a>
                                                            : <span>Email not available</span>}
                                                    </div>
                                                    <span className={`wf-status-badge ${getStatusBadgeClass(donation.status)}`}>
                                                        {donation.status}
                                                    </span>
                                                </article>
                                            ))}
                                        </div>
                                    )}
                                </section>

                                <section className="ngo-card-panel ngo-overview-donors">
                                    <div className="panel-header-row">
                                        <div>
                                            <h2 className="panel-title">Received Inventory</h2>
                                            <p className="panel-subtitle">Inventory increases only after an NGO verifies proof and completes a donation.</p>
                                        </div>
                                        <button type="button" className="btn-primary-sm" onClick={loadInventory} disabled={loadingInventory}>
                                            {loadingInventory ? 'Refreshing…' : 'Refresh Inventory'}
                                        </button>
                                    </div>
                                    {loadingInventory ? (
                                        <p className="loading-text">Loading inventory…</p>
                                    ) : inventory.length === 0 ? (
                                        <div className="empty-state-card">
                                            <Icon name="box" size={28} />
                                            <h3>No completed donations in inventory yet</h3>
                                            <p>Verified item quantities will appear here after the donation workflow is completed.</p>
                                        </div>
                                    ) : (
                                        <div className="requests-table-wrap">
                                            <table className="ngo-table">
                                                <thead>
                                                    <tr><th>Item</th><th>Category</th><th>Quantity Received</th><th>Last Updated</th></tr>
                                                </thead>
                                                <tbody>
                                                    {inventory.map(item => (
                                                        <tr key={`${item.item_name}-${item.category}-${item.unit}`}>
                                                            <td><strong>{item.item_name}</strong></td>
                                                            <td>{item.category}</td>
                                                            <td>{item.quantity} {item.unit}</td>
                                                            <td>{item.updated_at || '—'}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </section>
                            </div>
                        )}

                        {/* ─── TAB: MATCHED DONATIONS (Full 5-Stage Stepper & Actions) ─── */}
                        {activeTab === 'matched' && (
                            <section className="ngo-card-panel">
                                <div className="panel-header-row">
                                    <div>
                                        <h2 className="panel-title">Matched Donations &amp; Logistics Tracking</h2>
                                        <p className="panel-subtitle">Review incoming donations, confirm receipt, upload delivery proof, and sign off deliveries.</p>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-primary-sm"
                                        onClick={loadFulfillments}
                                        disabled={loadingFulfillments}
                                    >
                                        Refresh Matches
                                    </button>
                                </div>

                                {loadingFulfillments ? (
                                    <p className="loading-text" style={{ padding: '24px 0' }}>Loading fulfillment updates…</p>
                                ) : fulfillments.length === 0 ? (
                                    <div className="empty-state-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-3)' }}>
                                        <Icon name="spark" size={36} />
                                        <h3 style={{ marginTop: '12px', color: 'var(--text-1)' }}>No Matched Donations Yet</h3>
                                        <p style={{ marginTop: '6px', fontSize: '0.88rem' }}>
                                            When donors select your organization for fulfillment, interactive delivery trackers will appear here.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="wf-container" style={{ marginTop: '20px' }}>
                                        {fulfillments.map(f => (
                                            <div key={f.id} className="wf-card">
                                                <div className="wf-card-header">
                                                    <div>
                                                        <h3 className="wf-card-title">{f.item_name}</h3>
                                                        <div className="wf-donor-contact">
                                                            <strong>Donated by: {f.donor_name}</strong>
                                                            {f.donor_email
                                                                ? <a href={`mailto:${f.donor_email}`}>{f.donor_email}</a>
                                                                : <span>Email not available</span>}
                                                        </div>
                                                        <p className="wf-card-subtitle">
                                                            {f.category} · <strong>{f.quantity_received ?? f.quantity} {f.unit || 'units'}{f.quantity_received != null ? ' received' : ''}</strong>
                                                        </p>
                                                    </div>
                                                    <span className={`wf-status-badge ${getStatusBadgeClass(f.status)}`}>
                                                        {f.status}
                                                    </span>
                                                </div>

                                                {/* Stepper */}
                                                <WorkflowStepper currentStatus={f.status} />

                                                {/* Details */}
                                                <div className="wf-details-grid">
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Donor Name</span>
                                                        <span className="wf-detail-val">{f.donor_name}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Pickup Scheduled</span>
                                                        <span className="wf-detail-val">{f.pickup_date ? `${f.pickup_date} · ${f.pickup_time || 'General'}` : 'Pending Donor'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Pickup Confirmation</span>
                                                        <span className="wf-detail-val">{f.pickup_confirmed_at ? 'Confirmed' : f.status === 'Pickup Scheduled' ? 'Awaiting NGO confirmation' : 'Not scheduled'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Pickup Address</span>
                                                        <span className="wf-detail-val">{f.pickup_address || 'Pending'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Donor Phone</span>
                                                        <span className="wf-detail-val">{f.contact_phone || 'None'}</span>
                                                    </div>
                                                </div>

                                                {/* Handover Proof Box */}
                                                {f.proof_image && (
                                                    <div className="wf-proof-box">
                                                        <img
                                                            src={f.proof_image}
                                                            alt="Handover Proof"
                                                            className="wf-proof-img"
                                                            onClick={() => setPreviewImage(f.proof_image)}
                                                        />
                                                        <div className="wf-proof-info">
                                                            <strong style={{ color: 'var(--green-light)' }}>Handover Proof Photo Uploaded ✓</strong>
                                                            <span>{f.proof_notes || 'Handover photo verified.'}</span>
                                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>Click image to zoom</span>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Action Buttons for NGO */}
                                                <div className="wf-actions-row">
                                                    {f.status === 'Pickup Scheduled' && !f.pickup_confirmed_at && (
                                                        <button
                                                            type="button"
                                                            className="btn-primary-sm"
                                                            onClick={() => handleConfirmPickup(f.id)}
                                                        >
                                                            <Icon name="check" size={14} /> Confirm Pickup
                                                        </button>
                                                    )}

                                                    {f.status === 'Pickup Scheduled' && f.pickup_confirmed_at && (
                                                        <button
                                                            type="button"
                                                            className="btn-primary-sm"
                                                            onClick={() => handleMarkReceived(f.id)}
                                                        >
                                                            <Icon name="check" size={14} /> Mark Items Received
                                                        </button>
                                                    )}

                                                    {f.status === 'Received' && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="btn-primary-sm"
                                                                onClick={() => {
                                                                    setActiveProofModal(f);
                                                                    setProofForm({ proofImage: '', proofNotes: '', quantityReceived: String(f.quantity) });
                                                                }}
                                                            >
                                                                <Icon name="camera" size={14} /> Upload Delivery Proof
                                                            </button>
                                                        </>
                                                    )}

                                                    {f.status === 'Proof Uploaded' && (
                                                        <button
                                                            type="button"
                                                            className="btn-primary-sm btn-confirm-receipt"
                                                            onClick={() => handleConfirmReceipt(f.id)}
                                                        >
                                                            <Icon name="check" size={14} /> Confirm Receipt &amp; Complete Handover
                                                        </button>
                                                    )}

                                                    {f.status === 'Completed' && (
                                                        <span className="wf-completed-pill">
                                                            <Icon name="check" size={15} /> Handover 100% Completed &amp; Verified
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        {/* ─── TAB: SETTINGS & ORGANISATION INFO ─── */}
                        {activeTab === 'settings' && (
                            <section className="ngo-card-panel">
                                <h2 className="panel-title">Organisation Profile</h2>
                                <p className="panel-subtitle">Details provided during organisation registration.</p>

                                <div className="org-profile-grid">
                                    <div className="profile-item">
                                        <label>Organisation Name</label>
                                        <strong>{ngo?.name || 'Not provided during registration'}</strong>
                                    </div>
                                    <div className="profile-item">
                                        <label>Registered Email</label>
                                        <strong>{ngo?.email || 'Not provided during registration'}</strong>
                                    </div>
                                    <div className="profile-item">
                                        <label>Registration Number</label>
                                        <strong>{ngo?.reg_number || 'Not provided during registration'}</strong>
                                    </div>
                                    <div className="profile-item">
                                        <label>Phone Number</label>
                                        <strong>{ngo?.phone || 'Not provided during registration'}</strong>
                                    </div>
                                    <div className="profile-item">
                                        <label>Website</label>
                                        <strong>{ngo?.website || 'Not provided during registration'}</strong>
                                    </div>
                                    <div className="profile-item">
                                        <label>Verification Status</label>
                                        <span className={`status-badge ${ngo?.status === 'approved' ? 'badge-approved' : ''}`}>
                                            {ngo?.status ? `${ngo.status.charAt(0).toUpperCase()}${ngo.status.slice(1)}` : 'Unavailable'}
                                        </span>
                                    </div>
                                    <div className="profile-item">
                                        <label>Organisation Address</label>
                                        <strong>
                                            {[ngo?.address, ngo?.city, ngo?.state, ngo?.pincode].filter(Boolean).join(', ') || 'Not provided during registration'}
                                        </strong>
                                    </div>
                                    <div className="profile-item">
                                        <label>About the Organisation</label>
                                        <strong>{ngo?.description || 'Not provided during registration'}</strong>
                                    </div>
                                </div>
                            </section>
                        )}
                    </main>
                </div>
            </div>

            {/* ─── MODAL: NGO UPLOAD PROOF ─── */}
            {activeProofModal && (
                <div className="modal-backdrop">
                    <div className="modal-card donate-fulfill-modal" style={{ maxWidth: '460px' }}>
                        <div className="modal-header-row">
                            <h3 className="modal-title">Upload Delivery Proof</h3>
                            <button
                                type="button"
                                className="btn-close-modal"
                                onClick={() => setActiveProofModal(null)}
                            >
                                ✕
                            </button>
                        </div>
                        <p className="modal-desc-sub">
                            Provide proof of item intake for <strong>{activeProofModal.item_name}</strong> from donor {activeProofModal.donor_name}.
                        </p>
                        <form onSubmit={handleUploadProofSubmit}>
                            <div style={{ marginBottom: '14px' }}>
                                <label className="cell-label">Quantity Received *</label>
                                <input
                                    type="number"
                                    className="cell-input"
                                    min="1"
                                    max={activeProofModal.quantity}
                                    value={proofForm.quantityReceived}
                                    onChange={e => setProofForm(p => ({ ...p, quantityReceived: e.target.value }))}
                                    required
                                />
                            </div>
                            <div style={{ marginBottom: '14px' }}>
                                <label className="cell-label">Intake Photo *</label>
                                <input
                                    ref={proofFileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="cell-input"
                                    onChange={handleProofFileChange}
                                    required
                                />
                                {proofForm.proofImage && (
                                    <div style={{ marginTop: '10px' }}>
                                        <img
                                            src={proofForm.proofImage}
                                            alt="Proof preview"
                                            style={{ maxHeight: '140px', borderRadius: '8px', border: '1px solid var(--border)' }}
                                        />
                                    </div>
                                )}
                            </div>
                            <div style={{ marginBottom: '18px' }}>
                                <label className="cell-label">Verification Remarks / Intake Notes</label>
                                <textarea
                                    className="cell-input"
                                    rows={3}
                                    placeholder="Received in good condition and cataloged in center storage..."
                                    value={proofForm.proofNotes}
                                    onChange={e => setProofForm(p => ({ ...p, proofNotes: e.target.value }))}
                                />
                            </div>
                            <div className="modal-actions-footer">
                                <button
                                    type="button"
                                    className="btn-action-edit"
                                    onClick={() => setActiveProofModal(null)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-donate-need"
                                    disabled={submittingProof}
                                >
                                    {submittingProof ? 'Uploading…' : 'Submit Handover Proof'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ─── MODAL: IMAGE ZOOM PREVIEW ─── */}
            {previewImage && (
                <div className="modal-backdrop" onClick={() => setPreviewImage(null)}>
                    <div className="modal-card preview-zoom-card" onClick={e => e.stopPropagation()}>
                        <img
                            src={previewImage}
                            alt="Full preview"
                            className="preview-zoom-img"
                        />
                        <div className="preview-zoom-actions">
                            <button type="button" className="btn-action-edit" onClick={() => setPreviewImage(null)}>
                                Close Preview
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
