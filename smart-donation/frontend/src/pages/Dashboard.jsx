import { createPortal } from 'react-dom';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthBackground, Brand, Icon } from '../components/FormComponents';
import { apiFetch } from '../api';
import ThemeToggle from '../components/ThemeToggle';
import LocationPicker from '../components/LocationPicker';

// Fallback demo NGOs matching database
const DEMO_NGOS = [
    {
        id: 1,
        name: 'Demo NGO',
        location: 'Bangalore, Karnataka',
        description: 'Verified community assistance NGO',
        isApproved: true,
        requests: [
            {
                id: 1,
                item_name: 'Books & Learning Material',
                category: 'Education',
                quantity: 4,
                urgency: 'Medium',
                location: 'Bangalore, Karnataka'
            }
        ]
    }
];

// Fallback demo donations matching database
const DEMO_DONATIONS = [];

const NGO_PAGE_ITEM_PRESETS = [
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
        return <p className="wf-donor-stage-note">This pickup was cancelled by the donor.</p>;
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

const CATALOG_RULES = [
    [/notebook|stationery|backpack|school bag|\bbags?\b|pencil|eraser|ruler|\bpen\b/, 'Notebooks & Stationery (Education)'],
    [/book|textbook|novel|magazine/, 'Book (Education)'],
    [/dress|shirt|cloth|jacket|sweater|hoodie|trouser|jeans|skirt|coat|saree|uniform|shoe|sandal|sock/, 'Dress (Clothing)'],
    [/blanket|pillow|bedding|quilt|mattress|sheet|towel|tent/, 'Blanket (Living & Relief)'],
    [/phone|mobile|laptop|computer|tablet|keyboard|monitor|headphone|charger|camera/, 'Mobile Phone (Technology)'],
    [/rice|food|grain|\bdal\b|wheat|flour|milk|cereal|\boil\b|biscuit|snack/, 'Rice Staples (Food & Nutrition)'],
];

const NUMBER_WORDS = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
    sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
    thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
    hundred: 100, dozen: 12, couple: 2,
};

const NUMBER_WORD_PATTERN = /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|dozen|couple|a|an)\b/gi;

function mapCatalogItem(text) {
    const lowered = String(text || '').toLowerCase();
    const rule = CATALOG_RULES.find(([pattern]) => pattern.test(lowered));
    return rule ? rule[1] : '';
}

function getCatalogCategory(catalogItem) {
    return String(catalogItem || '').match(/\(([^)]+)\)/)?.[1] || 'General';
}

function getItemNameKeywords(value) {
    return (String(value || '').toLowerCase().match(/[a-z0-9]+/g) || []).map(word => (
        word.length > 4 && word.endsWith('ies')
            ? `${word.slice(0, -3)}y`
            : word.length > 3 && word.endsWith('s') && !word.endsWith('ss')
                ? word.slice(0, -1)
                : word
    ));
}

function hasMatchingItemKeyword(donationName, requestName) {
    const requestKeywords = new Set(getItemNameKeywords(requestName));
    return getItemNameKeywords(donationName).some(keyword => requestKeywords.has(keyword));
}

function parseSpokenQuantity(text) {
    const digit = text.match(/\b\d{1,3}\b/);
    if (digit) return Math.max(1, parseInt(digit[0], 10));

    const words = text.toLowerCase().match(/\b[a-z]+\b/g) || [];
    let total = 0;
    for (const word of words) {
        const value = NUMBER_WORDS[word];
        if (value === undefined) continue;
        total = value === 100 && total > 0 ? total * 100 : total + value;
    }
    return Math.max(1, total || 1);
}

function stripSpokenQuantity(text) {
    return text
        .replace(/\b\d{1,3}\b/g, ' ')
        .replace(NUMBER_WORD_PATTERN, ' ')
        .replace(/^\s*of\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function parseSpokenItems(transcript) {
    const chunks = transcript
        .split(/\band\b|,|;|\+/i)
        .map(chunk => chunk.trim())
        .filter(Boolean);
    const spokenParts = chunks.length ? chunks : [transcript];

    return spokenParts.map((part, index) => {
        const titleText = stripSpokenQuantity(part) || part.trim();
        return {
            id: Date.now() + index,
            title: titleText.charAt(0).toUpperCase() + titleText.slice(1),
            tag: 'Voice Detected',
            catalogItem: mapCatalogItem(part),
            category: getCatalogCategory(mapCatalogItem(part)),
            quantity: parseSpokenQuantity(part),
            unit: 'pieces',
        };
    });
}

function VoiceFieldButton({ field, activeTarget, voiceListening, voiceStarting, onClick }) {
    const active = activeTarget === field && (voiceListening || voiceStarting);
    const disabled = voiceStarting || (voiceListening && !active);
    const label = active ? (voiceListening ? 'Stop' : 'Starting...') : 'Dictate';

    return (
        <button
            type="button"
            className={`btn-voice-field${active && voiceListening ? ' listening' : ''}`}
            onClick={() => onClick(field)}
            disabled={disabled}
            aria-label={`${label} ${field === 'itemName' ? 'item name' : field === 'deliveryAddress' ? 'delivery address' : field}`}
            title={active && voiceListening ? 'Stop listening and keep this field' : `Dictate ${field}`}
        >
            <Icon name="mic" size={14} />
            <span>{label}</span>
        </button>
    );
}

function VoiceLiveTranscript({ listening, transcript, target }) {
    if (!listening && !transcript) return null;
    const targetLabel = target === 'itemName' ? 'item name'
        : target === 'deliveryAddress' ? 'delivery address'
            : target === 'quantity' ? 'quantity'
                : target || 'donation items';

    return (
        <div className={`voice-live-panel${listening ? ' is-listening' : ''}`}>
            <div className="voice-live-head">
                <span className="voice-live-dot" />
                <strong>{listening ? `Listening in real time — ${targetLabel}` : 'Voice transcript'}</strong>
            </div>
            <p className="voice-live-text">
                {transcript || 'Speak now — words appear here as you talk.'}
            </p>
        </div>
    );
}

function prepareImageDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                try {
                    const maxSide = 1024;
                    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(img.width * scale));
                    canvas.height = Math.max(1, Math.round(img.height * scale));
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', 0.88));
                } catch (error) {
                    reject(error);
                }
            };
            img.onerror = () => reject(new Error('Could not decode this image.'));
            img.src = reader.result;
        };
        reader.onerror = () => reject(new Error('Could not read this image.'));
        reader.readAsDataURL(file);
    });
}

export default function Dashboard() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedTab = searchParams.get('tab');
    const activeTab = requestedTab === 'upload' ? 'add_donation' : requestedTab || 'overview';

    const [user, setUser] = useState(null);
    const donorId = user?.id;
    const [loading, setLoading] = useState(true);
    const [pageNotice, setPageNotice] = useState({ type: '', text: '' });

    // Donor Data State
    const [ngos, setNgos] = useState([]);
    const [ngoRequests, setNgoRequests] = useState([]);
    const [donations, setDonations] = useState([]);
    const [loadingData, setLoadingData] = useState(false);

    // Matching State
    const [matches, setMatches] = useState([]);
    const [loadingMatches, setLoadingMatches] = useState(false);

    // Fulfillments / Pickups Workflow State
    const [fulfillments, setFulfillments] = useState([]);
    const [loadingFulfillments, setLoadingFulfillments] = useState(false);

    // Notifications State
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [showNotifs, setShowNotifs] = useState(false);

    // Search & Filter State for My Donations
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');

    // Search & Filter State for NGO Requests
    const [ngoSearch, setNgoSearch] = useState('');
    const [ngoCategoryFilter, setNgoCategoryFilter] = useState('All');
    const [ngoUrgencyFilter, setNgoUrgencyFilter] = useState('All');

    // Donate & Schedule Pickup Modal State
    const [activeDonateNeed, setActiveDonateNeed] = useState(null);
    const [donateForm, setDonateForm] = useState({
        quantity: 1,
        pickupDate: '',
        pickupTime: 'Morning (9:00 AM - 12:00 PM)',
        city: '',
        state: '',
        pickupAddress: '',
        contactPhone: '',
        notes: ''
    });
    const [fulfilling, setFulfilling] = useState(false);

    // Digital Donation Receipt Modal State
    const [currentReceipt, setCurrentReceipt] = useState(null);

    // Edit Donation Modal State
    const [editingDonation, setEditingDonation] = useState(null);

    // ─── Add Donation Tab State ───────────────────────────────────────────────
    const [addDonationForm, setAddDonationForm] = useState({
        itemName: '',
        category: 'General',
        quantity: 1,
        unit: 'units',
        notes: '',
        deliveryAddress: ''
    });
    const [addingDonation, setAddingDonation] = useState(false);
    const [donationsWithMatches, setDonationsWithMatches] = useState([]);
    const [loadingDonationsMatches, setLoadingDonationsMatches] = useState(false);
    const [expandedMatchDonationId, setExpandedMatchDonationId] = useState(null);
    const [addDonationSuccess, setAddDonationSuccess] = useState('');

    // Schedule Pickup Modal State (from Matching selection)
    const [activePickupModal, setActivePickupModal] = useState(null);
    const [pickupForm, setPickupForm] = useState({
        pickupDate: '',
        pickupTime: 'Morning (9:00 AM - 12:00 PM)',
        city: '',
        state: '',
        pickupAddress: '',
        contactPhone: '',
        notes: ''
    });
    const [submittingPickup, setSubmittingPickup] = useState(false);

    // Image Zoom Preview Modal
    const [previewImage, setPreviewImage] = useState(null);

    // ─── Upload Donation UI States (Matching User Provided Design) ───
    const fileInputRef = useRef(null);
    const [uploadedImage, setUploadedImage] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [detectedItems, setDetectedItems] = useState([]);
    const [voiceListening, setVoiceListening] = useState(false);
    const [voiceStarting, setVoiceStarting] = useState(false);
    const [voiceTarget, setVoiceTarget] = useState(null);
    const [voiceTranscript, setVoiceTranscript] = useState('');
    const [selectingDetectedMatch, setSelectingDetectedMatch] = useState(false);

    // Florence-2 detection + camera capture state
    const [detecting, setDetecting] = useState(false);
    const [detectionState, setDetectionState] = useState('idle');
    const [cameraOpen, setCameraOpen] = useState(false);
    const [cameraReady, setCameraReady] = useState(false);
    const [cameraError, setCameraError] = useState('');
    const voiceRecognitionRef = useRef(null);
    const voiceActiveRef = useRef(false);
    const voiceFinalRef = useRef('');
    const voiceTargetRef = useRef(null);
    const videoRef = useRef(null);
    const cameraStreamRef = useRef(null);
    const cameraRequestRef = useRef(0);

    // Verify session
    useEffect(() => {
        apiFetch('/api/me')
            .then(data => {
                if (data.user.role === 'admin') {
                    navigate('/admin/dashboard', { replace: true });
                    return;
                }
                if (data.user.role === 'ngo') {
                    navigate('/ngo/dashboard', { replace: true });
                    return;
                }
                setUser(data.user);
            })
            .catch(() => navigate('/', { replace: true }))
            .finally(() => setLoading(false));
    }, [navigate]);

    // Fetch verified NGOs, active requests, and donations
    const fetchData = useCallback(async () => {
        setLoadingData(true);
        try {
            const [ngoRes, donRes, reqRes] = await Promise.all([
                apiFetch('/api/ngos/verified').catch(() => ({ ngos: DEMO_NGOS })),
                apiFetch('/api/donor/donations').catch(() => ({ donations: DEMO_DONATIONS })),
                apiFetch('/api/donor/requests').catch(() => ({ requests: [] })),
            ]);

            const fetchedNgos = Array.isArray(ngoRes?.ngos) ? ngoRes.ngos : DEMO_NGOS;
            setNgos(fetchedNgos);
            setDonations(Array.isArray(donRes?.donations) ? donRes.donations : DEMO_DONATIONS);

            if (reqRes?.requests && reqRes.requests.length > 0) {
                setNgoRequests(reqRes.requests);
            } else {
                // Flatten requests from NGOs
                const flattened = [];
                fetchedNgos.forEach(n => {
                    (n.requests || []).forEach(r => {
                        flattened.push({
                            ...r,
                            ngo_name: n.name,
                            ngo_location: n.location,
                            ngo_email: n.email
                        });
                    });
                });
                setNgoRequests(flattened);
            }
        } catch {
            setNgos(DEMO_NGOS);
            setDonations(DEMO_DONATIONS);
        } finally {
            setLoadingData(false);
        }
    }, []);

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

    // Load AI Matches
    const loadMatches = useCallback(async () => {
        setLoadingMatches(true);
        try {
            const res = await apiFetch('/api/matching/run', null, 'POST');
            const fetchedMatches = Array.isArray(res?.matches) ? res.matches : [];
            setMatches(fetchedMatches.filter(match => (
                hasMatchingItemKeyword(match.item_name, match.requested_item)
            )));
        } catch {
            setMatches([]);
        } finally {
            setLoadingMatches(false);
        }
    }, []);

    // Load Fulfillments / Pickups
    const loadFulfillments = useCallback(async () => {
        setLoadingFulfillments(true);
        try {
            const res = await apiFetch('/api/fulfillments');
            setFulfillments(res?.fulfillments || []);
        } catch {
            setFulfillments([]);
        } finally {
            setLoadingFulfillments(false);
        }
    }, []);

    useEffect(() => {
        if (!user) return;
        fetchData();
        fetchNotifications();
    }, [user, fetchData, fetchNotifications]);

    // Tab-driven fetcher
    useEffect(() => {
        if (!user) return;
        if (activeTab === 'matching') {
            loadMatches();
        } else if (activeTab === 'overview' || activeTab === 'pickups' || activeTab === 'confirmed_pickups') {
            loadFulfillments();
        } else if (activeTab === 'find_ngos') {
            fetchData();
            loadMatches();
        } else if (activeTab === 'add_donation') {
            fetchDonationsWithMatches();
        }
    }, [user, activeTab, loadMatches, loadFulfillments, fetchData]);

    useEffect(() => {
        if (!donorId) return undefined;
        const timer = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                loadFulfillments();
                fetchNotifications();
                if (activeTab === 'find_ngos') {
                    fetchData();
                    loadMatches();
                }
                apiFetch('/api/me')
                    .then(data => setUser(data.user))
                    .catch(() => navigate('/', { replace: true }));
            }
        }, 5000);
        return () => window.clearInterval(timer);
    }, [donorId, activeTab, fetchData, loadMatches, loadFulfillments, fetchNotifications, navigate]);

    // Tab switcher
    const handleTabChange = (tabKey) => {
        setSearchParams({ tab: tabKey });
        setPageNotice({ type: '', text: '' });
        setShowNotifs(false);
    };

    // ─── Upload Donation Handlers ─────────────────────────────────────
    const runDonationDetection = async (file) => {
        setDetecting(true);
        setDetectionState('analyzing');
        setPageNotice({ type: 'success', text: 'Florence-2 is analyzing your image. This can take a few seconds…' });

        try {
            const image = await prepareImageDataUrl(file);
            const res = await apiFetch('/api/detect-items', { image }, 'POST');

            if (res?.detected && Array.isArray(res.items) && res.items.length > 0) {
                const items = res.items.map((item, index) => ({
                    id: Date.now() + index,
                    title: item.name || 'Item',
                    tag: 'Florence-2 Detected',
                    catalogItem: item.catalogItem || '',
                    category: item.category || getCatalogCategory(item.catalogItem),
                    quantity: item.quantity || 1,
                    unit: item.unit || 'pieces',
                }));
                let itemsWithMatches;
                let matchPreviewFailed = false;
                try {
                    const matchRes = await apiFetch('/api/matching/detected-preview', {
                        items: items.map(item => ({
                            item_name: item.title,
                            category: item.category,
                            quantity: item.quantity,
                            unit: item.unit,
                        })),
                    }, 'POST');
                    const previews = Array.isArray(matchRes?.items) ? matchRes.items : [];
                    itemsWithMatches = items.map((item, index) => ({
                        ...item,
                        matches: previews.find(preview => preview.index === index)?.matches || [],
                    }));
                } catch (error) {
                    matchPreviewFailed = true;
                    itemsWithMatches = items.map(item => ({ ...item, matches: [], matchPreviewFailed: true }));
                    setPageNotice({
                        type: 'error',
                        text: error.message || 'Image detected the item, but NGO matches could not be loaded. Please try again.',
                    });
                }
                setDetectedItems(itemsWithMatches);
                setAddDonationForm(prev => ({
                    ...prev,
                    itemName: itemsWithMatches[0].title,
                    category: itemsWithMatches[0].category,
                    quantity: itemsWithMatches[0].quantity,
                    unit: itemsWithMatches[0].unit,
                }));
                setDetectionState('done');
                if (!matchPreviewFailed) {
                    const availableMatches = itemsWithMatches.flatMap(item => item.matches);
                    if (itemsWithMatches.length === 1 && availableMatches.length === 1) {
                        setPageNotice({
                            type: 'success',
                            text: 'One NGO request matches the detected item. Opening pickup scheduling…',
                        });
                        await handleSelectDetectedMatch(itemsWithMatches[0], availableMatches[0]);
                    } else {
                        setPageNotice({
                            type: 'success',
                            text: availableMatches.length
                                ? `Florence-2 detected ${items.length} item type(s). Choose an NGO match below to schedule pickup.`
                                : `Florence-2 detected ${items.length} item type(s), but no active NGO request matches them yet.`,
                        });
                    }
                }
            } else {
                setDetectionState('none');
                setDetectedItems(prev => prev.filter(item => item.tag !== 'Florence-2 Detected'));
                setPageNotice({
                    type: 'error',
                    text: res?.message || 'Item is not detected. Please upload an image with a valid donation item.'
                });
            }
        } catch (error) {
            setDetectionState('error');
            setDetectedItems(prev => prev.filter(item => item.tag !== 'Florence-2 Detected'));
            setPageNotice({
                type: 'error',
                text: error?.message?.includes('Authentication')
                    ? 'Please log in again to analyze donation images.'
                    : error?.message || 'Florence-2 could not analyze this image. Please try again.'
            });
        } finally {
            setDetecting(false);
        }
    };

    const processSelectedFile = (file) => {
        if (!file.type.startsWith('image/')) {
            setPageNotice({ type: 'error', text: 'Please upload an image file (JPG, PNG, JPEG).' });
            return;
        }
        if (uploadedImage?.previewUrl) {
            URL.revokeObjectURL(uploadedImage.previewUrl);
        }
        const previewUrl = URL.createObjectURL(file);
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
        setUploadedImage({
            file,
            previewUrl,
            name: file.name,
            size: `${sizeMb} MB`
        });
        setDetectedItems([]);
        runDonationDetection(file);
    };

    const stopCamera = useCallback(() => {
        cameraRequestRef.current += 1;
        cameraStreamRef.current?.getTracks().forEach(track => track.stop());
        cameraStreamRef.current = null;
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setCameraOpen(false);
        setCameraReady(false);
        setCameraError('');
    }, []);

    const openCamera = async () => {
        const requestId = ++cameraRequestRef.current;
        setCameraError('');
        setCameraReady(false);
        setCameraOpen(true);

        if (!navigator.mediaDevices?.getUserMedia) {
            setCameraError('Camera capture is not supported in this browser. Please browse an image instead.');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false,
            });
            if (requestId !== cameraRequestRef.current) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            cameraStreamRef.current = stream;
            setCameraReady(true);
        } catch (error) {
            if (requestId !== cameraRequestRef.current) return;
            const denied = error?.name === 'NotAllowedError' || error?.name === 'SecurityError';
            setCameraError(
                denied
                    ? 'Camera permission was denied. Allow camera access in your browser, or browse an image instead.'
                    : 'No front camera was found. Please browse an image instead.'
            );
        }
    };

    const handleCapturePhoto = () => {
        const video = videoRef.current;
        if (!video || !video.videoWidth) {
            setCameraError('Camera is still starting. Wait a moment and try again.');
            return;
        }

        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob((blob) => {
            if (!blob) {
                setCameraError('Could not capture the photo. Please try again.');
                return;
            }
            const file = new File(
                [blob],
                `camera-capture-${Date.now()}.jpg`,
                { type: 'image/jpeg' }
            );
            stopCamera();
            processSelectedFile(file);
        }, 'image/jpeg', 0.92);
    };

    useEffect(() => {
        if (!cameraOpen) return;
        const video = videoRef.current;
        if (video && cameraStreamRef.current) {
            video.srcObject = cameraStreamRef.current;
            video.play().catch(() => {});
        }
    }, [cameraOpen, cameraReady]);

    useEffect(() => () => {
        voiceActiveRef.current = false;
        try { voiceRecognitionRef.current?.abort(); } catch { /* already stopped */ }
        cameraStreamRef.current?.getTracks().forEach(track => track.stop());
    }, []);

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const files = e.dataTransfer?.files;
        if (files && files[0]) {
            processSelectedFile(files[0]);
        }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            processSelectedFile(file);
        }
    };

    const handleRemoveImage = () => {
        if (uploadedImage?.previewUrl) {
            URL.revokeObjectURL(uploadedImage.previewUrl);
        }
        setUploadedImage(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleAddManualItem = () => {
        const newItem = {
            id: Date.now(),
            title: 'Unnamed Item',
            tag: 'Manually Added',
            catalogItem: '',
            category: 'General',
            quantity: 1,
            unit: 'pieces',
        };
        setDetectedItems(prev => [...prev, newItem]);
        handleUseDetectedItem(newItem);
    };

    const handleRemoveDetectedItem = (id) => {
        setDetectedItems(prev => prev.filter(item => item.id !== id));
    };

    const handleUseDetectedItem = (item) => {
        setAddDonationForm(prev => ({
            ...prev,
            itemName: item.title,
            category: item.category || getCatalogCategory(item.catalogItem),
            quantity: item.quantity || 1,
            unit: item.unit || 'pieces',
        }));
        setPageNotice({ type: 'success', text: `"${item.title}" details filled in the donation form.` });
    };

    const handleUpdateItem = (id, field, value) => {
        setDetectedItems(prev => prev.map(item => {
            if (item.id !== id) return item;
            const updated = { ...item, [field]: value };
            if (field === 'catalogItem') {
                updated.category = getCatalogCategory(value);
                if (value) {
                    const cleanTitle = value.split(' (')[0];
                    updated.title = cleanTitle || 'Item';
                } else {
                    updated.title = 'Unnamed Item';
                }
            }
            return updated;
        }));
    };

    const handleVoiceToggle = (targetField = null) => {
        if (voiceStarting) return;

        if (voiceActiveRef.current) {
            voiceActiveRef.current = false;
            try { voiceRecognitionRef.current?.stop(); } catch { /* already stopped */ }
            setVoiceListening(false);
            setVoiceStarting(false);
            setPageNotice({
                type: 'success',
                text: voiceTranscript.trim()
                    ? `Voice input stopped. Captured: "${voiceTranscript.trim()}"`
                    : 'Voice input stopped.',
            });
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setPageNotice({
                type: 'error',
                text: 'Real-time voice input is not supported in this browser. Use Chrome or Edge, or type the details manually.',
            });
            return;
        }

        setVoiceStarting(true);
        setVoiceListening(false);
        setVoiceTranscript('');
        voiceFinalRef.current = '';
        voiceTargetRef.current = targetField;
        setVoiceTarget(targetField);

        try {
            const recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.lang = 'en-US';
            recognition.maxAlternatives = 1;

            recognition.onstart = () => {
                setVoiceStarting(false);
                setVoiceListening(true);
                setPageNotice({
                    type: 'success',
                    text: targetField
                        ? `Listening in real time — dictate the ${targetField === 'itemName' ? 'item name' : targetField === 'deliveryAddress' ? 'delivery address' : targetField}.`
                        : 'Listening in real time — speak your donation items.',
                });
            };

            recognition.onresult = (event) => {
                let finalText = '';
                let interimText = '';

                for (let index = event.resultIndex; index < event.results.length; index += 1) {
                    const result = event.results[index];
                    const text = result[0]?.transcript || '';
                    if (result.isFinal) finalText += text;
                    else interimText += text;
                }

                const field = voiceTargetRef.current;

                if (finalText.trim()) {
                    const spoken = finalText.trim();
                    voiceFinalRef.current = `${voiceFinalRef.current} ${spoken}`.trim();

                    if (field) {
                        const value = field === 'quantity'
                            ? parseSpokenQuantity(voiceFinalRef.current)
                            : voiceFinalRef.current;
                        setAddDonationForm(prev => ({ ...prev, [field]: value }));
                        setPageNotice({
                            type: 'success',
                            text: `Filled ${field === 'itemName' ? 'item name' : field === 'deliveryAddress' ? 'delivery address' : field} from voice input.`,
                        });
                    } else {
                        const spokenItems = parseSpokenItems(spoken);
                        setDetectedItems(prev => [...prev, ...spokenItems]);
                        handleUseDetectedItem(spokenItems[0]);
                        setPageNotice({
                            type: 'success',
                            text: `Captured voice input: "${spoken}" — added ${spokenItems.length} item(s).`,
                        });
                    }
                }

                setVoiceTranscript(`${voiceFinalRef.current} ${interimText}`.replace(/\s+/g, ' ').trim());
            };

            recognition.onerror = (event) => {
                if (event.error === 'no-speech' || event.error === 'aborted') return;

                voiceActiveRef.current = false;
                setVoiceStarting(false);
                setVoiceListening(false);
                voiceTargetRef.current = null;
                setVoiceTarget(null);
                setPageNotice({
                    type: 'error',
                    text: event.error === 'not-allowed' || event.error === 'service-not-allowed'
                        ? 'Microphone access was denied. Allow microphone access in your browser settings and try again.'
                        : event.error === 'audio-capture'
                            ? 'No microphone was found. Connect a microphone and try again.'
                            : event.error === 'network'
                                ? 'Speech recognition needs a network connection. Check your internet and try again.'
                                : 'Voice input failed. Please try again.',
                });
            };

            recognition.onend = () => {
                if (voiceActiveRef.current) {
                    try {
                        recognition.start();
                    } catch {
                        setTimeout(() => {
                            if (!voiceActiveRef.current) return;
                            try { recognition.start(); } catch { /* retried on next end event */ }
                        }, 300);
                    }
                    return;
                }

                voiceRecognitionRef.current = null;
                setVoiceStarting(false);
                setVoiceListening(false);
            };

            voiceRecognitionRef.current = recognition;
            voiceActiveRef.current = true;
            recognition.start();
        } catch {
            voiceActiveRef.current = false;
            setVoiceStarting(false);
            setVoiceListening(false);
            voiceTargetRef.current = null;
            setVoiceTarget(null);
            setPageNotice({ type: 'error', text: 'Voice input could not start. Check microphone access and try again.' });
        }
    };

    // Select NGO Match & Transition to Scheduling
    const handleSelectMatch = async (match) => {
        if (!hasMatchingItemKeyword(match.item_name, match.requested_item)) {
            setPageNotice({ type: 'error', text: 'This NGO request does not match your donation item.' });
            return;
        }

        try {
            const res = await apiFetch('/api/matches/select', {
                donation_id: match.donation_id,
                request_id: match.request_id,
                quantity: match.suggested_quantity
            }, 'POST');

            setPageNotice({
                type: 'success',
                text: `Selected ${match.ngo_name}! Now choose your pickup date and address.`
            });

            await loadFulfillments();
            fetchNotifications();
            handleTabChange('pickups');

            if (res?.fulfillment_id) {
                setActivePickupModal({
                    id: res.fulfillment_id,
                    ngo_name: match.ngo_name,
                    item_name: match.item_name,
                    quantity: match.suggested_quantity,
                    pickup_address: match.location || ''
                });
                setPickupForm(prev => ({
                    ...prev,
                    pickupAddress: match.location || '',
                    city: 'Bangalore',
                    state: 'Karnataka'
                }));
            }
        } catch (err) {
            setPageNotice({ type: 'error', text: err.message || 'Failed to select match.' });
        }
    };

    const handleSelectDetectedMatch = async (item, match) => {
        setSelectingDetectedMatch(true);
        try {
            const quantity = Math.min(Number(item.quantity) || 1, Number(match.quantity_needed) || 1);
            const res = await apiFetch('/api/matching/detected-select', {
                item_name: item.title,
                category: item.category,
                unit: item.unit || 'pieces',
                quantity,
                request_id: match.request_id,
            }, 'POST');

            setPickupForm({
                pickupDate: '',
                pickupTime: 'Morning (9:00 AM - 12:00 PM)',
                city: '',
                state: '',
                pickupAddress: '',
                contactPhone: '',
                notes: '',
            });
            setActivePickupModal({
                id: res.fulfillment_id,
                ngo_name: res.ngo_name || match.ngo_name,
                item_name: res.item_name || item.title,
                quantity: res.quantity || quantity,
            });
            handleTabChange('pickups');
            setPageNotice({
                type: 'success',
                text: `Matched ${item.title} with ${res.ngo_name || match.ngo_name}. Add your pickup details to send the request.`,
            });
            await loadFulfillments();
            await fetchData();
            await fetchDonationsWithMatches();
            fetchNotifications();
        } catch (error) {
            setPageNotice({ type: 'error', text: error.message || 'Could not select this NGO match.' });
        } finally {
            setSelectingDetectedMatch(false);
        }
    };

    // Schedule Pickup Modal Submit (from Matching)
    const handleSchedulePickupSubmit = async (e) => {
        e.preventDefault();
        if (!activePickupModal) return;

        if (!pickupForm.pickupDate) {
            setPageNotice({ type: 'error', text: 'Please select a pickup date.' });
            return;
        }
        if (!pickupForm.city.trim() || !pickupForm.state.trim()) {
            setPageNotice({ type: 'error', text: 'Please specify both City and State.' });
            return;
        }

        setSubmittingPickup(true);
        try {
            const res = await apiFetch(`/api/fulfillments/${activePickupModal.id}/schedule-pickup`, {
                pickupDate: pickupForm.pickupDate,
                pickupTime: pickupForm.pickupTime,
                city: pickupForm.city,
                state: pickupForm.state,
                pickupAddress: pickupForm.pickupAddress,
                contactPhone: pickupForm.contactPhone,
                notes: pickupForm.notes
            }, 'POST');

            setPageNotice({
                type: 'success',
                text: 'Pickup request sent to the NGO for confirmation.'
            });

            setActivePickupModal(null);
            setPickupForm({
                pickupDate: '',
                pickupTime: 'Morning (9:00 AM - 12:00 PM)',
                city: '',
                state: '',
                pickupAddress: '',
                contactPhone: '',
                notes: ''
            });

            loadFulfillments();
            fetchNotifications();

            if (res?.receipt) {
                setCurrentReceipt(res.receipt);
            }
        } catch (err) {
            setPageNotice({ type: 'error', text: err.message || 'Failed to schedule pickup.' });
        } finally {
            setSubmittingPickup(false);
        }
    };

    // ─── NGO Fulfill & Schedule Pickup Modal Open ──────────────────────
    const handleOpenDonateModal = (need) => {
        setActiveDonateNeed(need);
        setDonateForm({
            quantity: 1,
            pickupDate: new Date().toISOString().split('T')[0],
            pickupTime: 'Morning (9:00 AM - 12:00 PM)',
            city: (need.location || '').split(',')[0]?.trim() || 'Bangalore',
            state: (need.location || '').split(',')[1]?.trim() || 'Karnataka',
            pickupAddress: need.location || '',
            contactPhone: '',
            notes: ''
        });
    };

    // Submit Donation + Schedule Pickup -> Generates Receipt + Notifications
    const handleDonateSubmit = async (e) => {
        e.preventDefault();
        if (!activeDonateNeed) return;

        if (Number(donateForm.quantity) <= 0) {
            setPageNotice({ type: 'error', text: 'Please enter a valid donation quantity.' });
            return;
        }
        if (!donateForm.pickupDate) {
            setPageNotice({ type: 'error', text: 'Please choose a pickup date.' });
            return;
        }
        if (!donateForm.city.trim() || !donateForm.state.trim()) {
            setPageNotice({ type: 'error', text: 'Please specify both City and State.' });
            return;
        }

        setFulfilling(true);
        try {
            const res = await apiFetch('/api/donor/fulfill', {
                requestId: activeDonateNeed.id,
                quantity: Number(donateForm.quantity)
            }, 'POST');

            try {
                await apiFetch(`/api/fulfillments/${res.fulfillment_id}/schedule-pickup`, {
                    pickupDate: donateForm.pickupDate,
                    pickupTime: donateForm.pickupTime,
                    city: donateForm.city,
                    state: donateForm.state,
                    pickupAddress: donateForm.pickupAddress,
                    contactPhone: donateForm.contactPhone,
                    notes: donateForm.notes
                }, 'POST');
            } catch (scheduleError) {
                setActiveDonateNeed(null);
                setActivePickupModal({
                    id: res.fulfillment_id,
                    ngo_name: activeDonateNeed.ngo_name,
                    item_name: activeDonateNeed.item_name,
                    quantity: Number(donateForm.quantity),
                });
                setPickupForm({ ...donateForm });
                await loadFulfillments();
                fetchNotifications();
                setPageNotice({ type: 'error', text: `Donation confirmed, but pickup was not scheduled: ${scheduleError.message}` });
                return;
            }

            setActiveDonateNeed(null);
            fetchData();
            loadFulfillments();
            fetchNotifications();

            setPageNotice({
                type: 'success',
                text: `Donation matched with ${activeDonateNeed.ngo_name}. Pickup details were sent to the NGO for confirmation.`
            });
        } catch (err) {
            setPageNotice({ type: 'error', text: err.message || 'Failed to complete donation.' });
        } finally {
            setFulfilling(false);
        }
    };

    // Reconstruct receipt view for existing fulfillment
    const handleViewExistingReceipt = (f) => {
        setCurrentReceipt({
            receipt_no: f.receipt_no || `REC-${f.id.toString().padStart(5, '0')}`,
            fulfillment_id: f.id,
            donor_name: f.donor_name || user?.name,
            donor_email: user?.email || '',
            ngo_name: f.ngo_name,
            item_name: f.item_name,
            category: f.category,
            quantity: f.quantity_received || f.quantity,
            unit: f.unit || 'unit',
            pickup_date: f.pickup_date || 'Confirmed',
            pickup_time: f.pickup_time || 'Standard Window',
            city: f.city || 'Local',
            state: f.state || 'Karnataka',
            pickup_address: f.pickup_address || 'Registered Location',
            contact_phone: f.contact_phone || 'On File',
            notes: f.notes || '',
            created_at: f.created_at || 'Recently',
            status: f.status
        });
    };

    // Delete Donation
    const handleDeleteDonation = async (id) => {
        if (!window.confirm('Are you sure you want to delete this donation record?')) return;
        try {
            await apiFetch(`/api/donor/donations/${id}`, null, 'DELETE');
            fetchData();
        } catch {
            setDonations(prev => prev.filter(d => d.id !== id));
        }
    };

    const handleCancelPickup = async (fulfillment) => {
        const actionName = fulfillment.status === 'Matched' ? 'match' : 'pickup';
        if (!window.confirm(`Cancel the ${actionName} for ${fulfillment.item_name} with ${fulfillment.ngo_name}? The reserved quantity will be released.`)) return;
        try {
            await apiFetch(`/api/fulfillments/${fulfillment.id}/cancel`, {}, 'POST');
            await Promise.all([loadFulfillments(), fetchData(), fetchDonationsWithMatches()]);
            fetchNotifications();
            setPageNotice({ type: 'success', text: 'Pickup cancelled. The item and NGO request are available for matching again.' });
        } catch (error) {
            setPageNotice({ type: 'error', text: error.message || 'Failed to cancel pickup.' });
        }
    };

    // Fetch donations enriched with matched NGOs
    const fetchDonationsWithMatches = async () => {
        setLoadingDonationsMatches(true);
        try {
            const res = await apiFetch('/api/donor/donations/with-ngo-matches');
            setDonationsWithMatches(Array.isArray(res?.donations) ? res.donations : []);
        } catch {
            setDonationsWithMatches([]);
        } finally {
            setLoadingDonationsMatches(false);
        }
    };

    // Handle Add Donation form submit
    const handleAddDonationSubmit = async (e) => {
        e.preventDefault();
        if (!addDonationForm.itemName.trim()) {
            setPageNotice({ type: 'error', text: 'Item name is required.' });
            return;
        }
        if (!addDonationForm.deliveryAddress.trim()) {
            setPageNotice({ type: 'error', text: 'Delivery address is required.' });
            return;
        }
        if (Number(addDonationForm.quantity) <= 0) {
            setPageNotice({ type: 'error', text: 'Please enter a valid quantity.' });
            return;
        }
        setAddingDonation(true);
        try {
            await apiFetch('/api/donor/donations', {
                itemName: addDonationForm.itemName.trim(),
                category: addDonationForm.category,
                quantity: Number(addDonationForm.quantity),
                unit: addDonationForm.unit,
                notes: addDonationForm.notes.trim(),
                deliveryAddress: addDonationForm.deliveryAddress.trim()
            }, 'POST');
            setAddDonationSuccess(`✅ "${addDonationForm.itemName}" added! Checking for matching NGOs...`);
            setAddDonationForm({
                itemName: '',
                category: 'General',
                quantity: 1,
                unit: 'units',
                notes: '',
                deliveryAddress: ''
            });
            await fetchData();
            await fetchDonationsWithMatches();
            setTimeout(() => setAddDonationSuccess(''), 4000);
        } catch (err) {
            setPageNotice({ type: 'error', text: err.message || 'Failed to add donation.' });
        } finally {
            setAddingDonation(false);
        }
    };

    // Handle delete from add_donation tab
    const handleDeleteFromTab = async (id) => {
        if (!window.confirm('Are you sure you want to delete this donation?')) return;
        try {
            await apiFetch(`/api/donor/donations/${id}`, null, 'DELETE');
            setDonationsWithMatches(prev => prev.filter(d => d.id !== id));
            fetchData();
        } catch {
            setDonationsWithMatches(prev => prev.filter(d => d.id !== id));
        }
    };

    // Save Edited Donation
    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!editingDonation) return;
        try {
            await apiFetch(`/api/donor/donations/${editingDonation.id}`, {
                availableQty: Number(editingDonation.available_qty),
                status: editingDonation.status
            }, 'PUT');
            fetchData();
        } catch {
            setDonations(prev => prev.map(d => d.id === editingDonation.id ? editingDonation : d));
        } finally {
            setEditingDonation(null);
        }
    };

    const handleLogout = async () => {
        try { await apiFetch('/api/logout', null, 'POST'); } catch { /* ignore */ }
        navigate('/', { replace: true });
    };

    // Filter donations
    const filteredDonations = donations.filter(d => {
        const matchesSearch = d.item_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              d.category.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === 'All' ||
            (statusFilter === 'Available' && d.status.toLowerCase().includes('avail')) ||
            (statusFilter === 'Fully Matched' && d.status.toLowerCase().includes('matched'));
        return matchesSearch && matchesStatus;
    });

    // Show all active NGO requests; matching is displayed on the separate Matching page.
    const filteredNgoRequests = ngoRequests.filter(r => {
        const matchesSearch = (r.item_name || '').toLowerCase().includes(ngoSearch.toLowerCase()) ||
                              (r.ngo_name || '').toLowerCase().includes(ngoSearch.toLowerCase()) ||
                              (r.location || '').toLowerCase().includes(ngoSearch.toLowerCase());
        const matchesCat = ngoCategoryFilter === 'All' || r.category === ngoCategoryFilter;
        const matchesUrg = ngoUrgencyFilter === 'All' || (r.urgency || '').toLowerCase() === ngoUrgencyFilter.toLowerCase();
        return matchesSearch && matchesCat && (r.status === 'Active' || !r.status) && (Number(r.quantity) > 0);
    });

    // Categories list for filter
    const uniqueCategories = ['All', ...new Set(ngoRequests.map(r => r.category).filter(Boolean))];

    // Filter active and confirmed fulfillments
    const activeFulfillments = fulfillments.filter(f => !['Completed', 'Cancelled'].includes(f.status));
    const confirmedFulfillments = fulfillments.filter(f => f.status === 'Completed');

    if (loading) {
        return (
            <>
                <AuthBackground subtle />
                <div className="loading-screen">
                    <div className="loading-box">
                        <div className="spinner" />
                        <p>Preparing your giving portal…</p>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <AuthBackground subtle />
            <div className="dash-page donor-dashboard-page">
                {/* Top Site Navigation Bar */}
                <header className="dash-nav donor-top-nav">
                    <div className="dash-nav-left">
                        <Brand />
                        <h1 className="nav-welcome-title">Welcome back, {user?.name?.split(' ')[0] || 'donor'} 👋</h1>
                    </div>
                    <div className="dash-nav-actions-right" style={{ position: 'relative' }}>
                        <ThemeToggle />
                        
                        {/* Notification Bell & Front Slide-out Side Drawer */}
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
                                                    <span>Live updates about donations, requests, scheduled pickups, and receipts will appear here.</span>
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

                        <div className="dash-user-pill">
                            <span className="dash-avatar-circle">
                                {user?.name ? user.name[0].toUpperCase() : 'D'}
                            </span>
                            <span className="dash-status-badge">
                                <span className="status-live-dot" /> ACTIVE
                            </span>
                        </div>
                        <button className="btn-logout" onClick={handleLogout} title="Sign out">
                            <Icon name="logout" size={15} /> Logout
                        </button>
                    </div>
                </header>

                {/* Giving Highlights Marquee Banner */}
                <div className="giving-highlights-strip">
                    <span className="highlights-badge">
                        <Icon name="spark" size={13} /> GIVING HIGHLIGHTS
                    </span>
                    <span className="highlights-text">
                        🏆 You have supported verified grassroots causes · 24 lives impacted this month · Complete scheduled pickups to earn donor rewards!
                    </span>
                </div>

                {/* Donor Workspace Shell */}
                <div className="donor-workspace-shell">
                    {/* Left Sidebar Navigation */}
                    <aside className="donor-sidebar">
                        <div className="donor-sidebar-top">
                            <span className="donor-nav-kicker">Donor Portal</span>
                            <h2 className="donor-user-name">{user?.name || 'Donor'}</h2>
                        </div>

                        <nav className="donor-nav-menu" aria-label="Donor Navigation">
                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'overview' ? 'active' : ''}`}
                                onClick={() => handleTabChange('overview')}
                            >
                                <Icon name="chart" size={16} />
                                <span>Dashboard</span>
                            </button>

                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'find_ngos' ? 'active' : ''}`}
                                onClick={() => handleTabChange('find_ngos')}
                            >
                                <Icon name="pin" size={16} />
                                <span>NGO Requests</span>
                                {filteredNgoRequests.length > 0 && (
                                    <span className="tab-count-badge is-brand">
                                        {filteredNgoRequests.length}
                                    </span>
                                )}
                            </button>

                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'add_donation' ? 'active' : ''}`}
                                onClick={() => handleTabChange('add_donation')}
                            >
                                <Icon name="plus" size={16} />
                                <span>Add / Upload Donation</span>
                            </button>

                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'my_donations' ? 'active' : ''}`}
                                onClick={() => handleTabChange('my_donations')}
                            >
                                <Icon name="gift" size={16} />
                                <span>My Donations</span>
                                {donations.length > 0 && (
                                    <span className="tab-count-badge">{donations.length}</span>
                                )}
                            </button>

                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'matching' ? 'active' : ''}`}
                                onClick={() => handleTabChange('matching')}
                            >
                                <Icon name="spark" size={16} />
                                <span>Matching</span>
                                {matches.length > 0 && (
                                    <span className="tab-count-badge is-warning">{matches.length}</span>
                                )}
                            </button>

                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'pickups' ? 'active' : ''}`}
                                onClick={() => handleTabChange('pickups')}
                            >
                                <Icon name="city" size={16} />
                                <span>Pickup Schedule</span>
                                {activeFulfillments.length > 0 && (
                                    <span className="tab-count-badge">{activeFulfillments.length}</span>
                                )}
                            </button>

                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'confirmed_pickups' ? 'active' : ''}`}
                                onClick={() => handleTabChange('confirmed_pickups')}
                            >
                                <Icon name="check" size={16} />
                                <span>Confirmed Receipts</span>
                                {confirmedFulfillments.length > 0 && (
                                    <span className="tab-count-badge is-success">{confirmedFulfillments.length}</span>
                                )}
                            </button>

                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'rewards' ? 'active' : ''}`}
                                onClick={() => handleTabChange('rewards')}
                            >
                                <Icon name="shield" size={16} />
                                <span>Rewards</span>
                            </button>

                            <button
                                type="button"
                                className={`donor-nav-item ${activeTab === 'settings' ? 'active' : ''}`}
                                onClick={() => handleTabChange('settings')}
                            >
                                <Icon name="user" size={16} />
                                <span>Settings</span>
                            </button>
                        </nav>
                    </aside>

                    {/* Main Content Area */}
                    <main className="donor-main-content">
                        {pageNotice.text && (
                            <div className={`alert alert-${pageNotice.type || 'success'} animate-fade-in`}>
                                <Icon name={pageNotice.type === 'error' ? 'warn' : 'check'} size={16} />
                                <span>{pageNotice.text}</span>
                            </div>
                        )}

                        {activeTab === 'overview' && (
                            <section className="donor-panel-card">
                                <div className="panel-title-header">
                                    <div>
                                        <h1 className="panel-heading">Donation Dashboard</h1>
                                        <p className="panel-subtext">Track the items you have donated, their quantities, and the NGOs receiving them.</p>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-primary-sm"
                                        onClick={loadFulfillments}
                                        disabled={loadingFulfillments}
                                    >
                                        {loadingFulfillments ? 'Refreshing…' : 'Refresh'}
                                    </button>
                                </div>

                                <div className="donor-giving-summary">
                                    <article className="donor-giving-stat">
                                        <span className="metric-label">Donation Records</span>
                                        <strong className="metric-value">{fulfillments.length}</strong>
                                    </article>
                                    <article className="donor-giving-stat">
                                        <span className="metric-label">Items Donated</span>
                                        <strong className="metric-value">
                                            {fulfillments.reduce((total, donation) => total + (Number(donation.quantity) || 0), 0)}
                                        </strong>
                                    </article>
                                    <article className="donor-giving-stat">
                                        <span className="metric-label">NGOs Supported</span>
                                        <strong className="metric-value">{new Set(fulfillments.map(donation => donation.ngo_id)).size}</strong>
                                    </article>
                                </div>

                                {loadingFulfillments ? (
                                    <p className="loading-text">Loading your donation records…</p>
                                ) : fulfillments.length === 0 ? (
                                    <div className="empty-state-card" style={{ textAlign: 'center', padding: '40px 20px' }}>
                                        <Icon name="gift" size={32} />
                                        <h3 style={{ marginTop: '12px' }}>No donations to NGOs yet</h3>
                                        <p style={{ marginTop: '6px' }}>Once you confirm a donation to an NGO request, the item, quantity, and recipient will appear here.</p>
                                        <button type="button" className="btn-primary" onClick={() => handleTabChange('find_ngos')}>
                                            Browse NGO Requests
                                        </button>
                                    </div>
                                ) : (
                                    <div className="donor-giving-table-wrap">
                                        <table className="ngo-table">
                                            <thead>
                                                <tr>
                                                    <th>Item</th>
                                                    <th>Quantity</th>
                                                    <th>Recipient NGO</th>
                                                    <th>Status</th>
                                                    <th>Donation Date</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {fulfillments.map(donation => (
                                                    <tr key={donation.id}>
                                                        <td>
                                                            <strong>{donation.item_name}</strong>
                                                            <span className="donor-giving-category">{donation.category}</span>
                                                        </td>
                                                        <td>{donation.quantity} {donation.unit || 'units'}</td>
                                                        <td>{donation.ngo_name}</td>
                                                        <td>
                                                            <span className={`wf-status-badge ${getStatusBadgeClass(donation.status)}`}>
                                                                {donation.status}
                                                            </span>
                                                        </td>
                                                        <td>{donation.pickup_date || (donation.created_at ? donation.created_at.split(' ')[0] : '—')}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        )}

                        {/* ─── TAB: NGO REQUESTS & CAUSES (Requested Live Feature) ─── */}
                        {activeTab === 'find_ngos' && (
                            <section className="donor-panel-card">
                                <div className="panel-title-header">
                                    <div>
                                        <h1 className="panel-heading">Active NGO Needs &amp; Resource Requests</h1>
                                        <p className="panel-subtext">
                                            Whenever partner NGOs publish requirements, they appear here live. Choose what you would like to donate, schedule a pickup, and receive a verified digital receipt.
                                        </p>
                                    </div>
                                    <span className="available-count-tag is-brand">
                                        {filteredNgoRequests.length} Active Request(s)
                                    </span>
                                </div>

                                {/* Filters */}
                                <div className="ngo-requests-filter-bar">
                                    <div className="search-input-wrap">
                                        <Icon name="file" size={15} />
                                        <input
                                            type="text"
                                            className="table-search-input"
                                            placeholder="Search items, NGOs, or cities..."
                                            value={ngoSearch}
                                            onChange={e => setNgoSearch(e.target.value)}
                                        />
                                    </div>

                                    <div className="filter-dropdown-wrap">
                                        <select
                                            className="status-filter-select"
                                            value={ngoCategoryFilter}
                                            onChange={e => setNgoCategoryFilter(e.target.value)}
                                        >
                                            {uniqueCategories.map(cat => (
                                                <option key={cat} value={cat}>{cat === 'All' ? 'All Categories' : cat}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="filter-dropdown-wrap">
                                        <select
                                            className="status-filter-select"
                                            value={ngoUrgencyFilter}
                                            onChange={e => setNgoUrgencyFilter(e.target.value)}
                                        >
                                            <option value="All">All Urgencies</option>
                                            <option value="Critical">Critical</option>
                                            <option value="High">High</option>
                                            <option value="Medium">Medium</option>
                                            <option value="Low">Low</option>
                                        </select>
                                    </div>
                                </div>

                                {filteredNgoRequests.length === 0 ? (
                                    <div className="empty-state-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-3)' }}>
                                        <Icon name="gift" size={36} />
                                        <h3 style={{ marginTop: '12px', color: 'var(--text-1)' }}>No Requests Matching Criteria</h3>
                                        <p style={{ marginTop: '6px', fontSize: '0.88rem' }}>
                                            No active NGO needs match your search filters right now.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="ngo-requests-grid">
                                        {filteredNgoRequests.map(req => (
                                            <article key={req.id} className="ngo-req-card">
                                                <div>
                                                    <div className="ngo-req-header">
                                                        <div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <strong style={{ fontSize: '1rem', color: 'var(--text-1)' }}>
                                                                    {req.ngo_name}
                                                                </strong>
                                                                <span className="approved-badge" style={{ fontSize: '0.68rem', padding: '2px 6px' }}>
                                                                    <Icon name="check" size={10} /> Verified
                                                                </span>
                                                            </div>
                                                            <span style={{ fontSize: '0.78rem', color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                                                                <Icon name="pin" size={13} /> {req.location || 'Bangalore'}
                                                            </span>
                                                        </div>

                                                        <span className={`urgency-pill-tag urgency-${(req.urgency || 'medium').toLowerCase()}`}>
                                                            {req.urgency} Urgency
                                                        </span>
                                                    </div>

                                                    <h3 className="ngo-req-item-title">{req.item_name}</h3>

                                                    <div className="ngo-req-meta-box">
                                                        <div className="ngo-req-meta-row">
                                                            <span>Category:</span>
                                                            <span className="category-chip" style={{ fontSize: '0.72rem' }}>{req.category}</span>
                                                        </div>
                                                        <div className="ngo-req-meta-row">
                                                            <span>Required Units:</span>
                                                            <strong style={{ color: 'var(--green-light)', fontSize: '0.92rem' }}>{req.quantity} units needed</strong>
                                                        </div>
                                                        <div className="ngo-req-meta-row">
                                                            <span>Needed By:</span>
                                                            <span>{req.needed_by || 'Immediate / Flexible'}</span>
                                                        </div>
                                                        {req.notes && (
                                                            <div style={{ fontSize: '0.76rem', color: 'var(--text-2)', marginTop: '4px', fontStyle: 'italic', borderTop: '1px solid var(--border)', paddingTop: '6px' }}>
                                                                "{req.notes}"
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="btn-donate-need"
                                                    style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
                                                    onClick={() => handleOpenDonateModal(req)}
                                                >
                                                    <Icon name="gift" size={16} /> Donate &amp; Schedule Pickup
                                                </button>
                                            </article>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        {/* ─── TAB: ADD DONATION ─── */}
                        {activeTab === 'add_donation' && (
                            <section className="donor-panel-card donation-entry-form-panel">
                                <div className="panel-title-header">
                                    <div>
                                        <h1 className="panel-heading">Add Donation Item</h1>
                                        <p className="panel-subtext">
                                            Add items you'd like to donate. We'll automatically find matching NGOs that need the same type of item and show their locations.
                                        </p>
                                    </div>
                                    <span className="available-count-tag is-accent">
                                        {donationsWithMatches.length} Donation(s) Listed
                                    </span>
                                </div>

                                {/* Add Donation Form */}
                                <div className="add-donation-form-card">
                                    <div className="add-donation-form-header">
                                        <Icon name="plus" size={18} />
                                        <h3>New Donation Entry</h3>
                                    </div>

                                    {voiceTarget !== null && (
                                        <VoiceLiveTranscript
                                            listening={voiceListening}
                                            transcript={voiceTranscript}
                                            target={voiceTarget}
                                        />
                                    )}

                                    {addDonationSuccess && (
                                        <div className="alert alert-success animate-fade-in" style={{ marginBottom: '16px' }}>
                                            <Icon name="check" size={16} />
                                            <span>{addDonationSuccess}</span>
                                        </div>
                                    )}

                                    <form onSubmit={handleAddDonationSubmit} className="add-donation-form-grid">
                                        <div className="add-donation-field-full">
                                            <div className="add-donation-label-row">
                                                <label className="cell-label">Item Name *</label>
                                                <VoiceFieldButton field="itemName" activeTarget={voiceTarget} voiceListening={voiceListening} voiceStarting={voiceStarting} onClick={handleVoiceToggle} />
                                            </div>
                                            <input
                                                type="text"
                                                className="cell-input"
                                                list="donation-item-options"
                                                placeholder="e.g. Winter Jackets, School Books, Rice Bags..."
                                                value={addDonationForm.itemName}
                                                onChange={e => setAddDonationForm(f => ({ ...f, itemName: e.target.value }))}
                                                required
                                            />
                                            <datalist id="donation-item-options">
                                                {NGO_PAGE_ITEM_PRESETS.filter(item => item.value).map(item => (
                                                    <option key={item.value} value={item.value} />
                                                ))}
                                            </datalist>
                                        </div>
                                        <div>
                                            <div className="add-donation-label-row">
                                                <label className="cell-label" htmlFor="donation-category">Category *</label>
                                                <VoiceFieldButton field="category" activeTarget={voiceTarget} voiceListening={voiceListening} voiceStarting={voiceStarting} onClick={handleVoiceToggle} />
                                            </div>
                                            <input
                                                id="donation-category"
                                                className="cell-input"
                                                list="donation-category-options"
                                                value={addDonationForm.category}
                                                onChange={e => setAddDonationForm(f => ({ ...f, category: e.target.value }))}
                                                required
                                            />
                                            <datalist id="donation-category-options">
                                                <option value="General" />
                                                <option value="Education" />
                                                <option value="Clothing" />
                                                <option value="Food & Nutrition" />
                                                <option value="Healthcare" />
                                                <option value="Technology" />
                                                <option value="Living & Relief" />
                                                <option value="Sports & Recreation" />
                                                <option value="Furniture" />
                                            </datalist>
                                        </div>
                                        <div>
                                            <div className="add-donation-label-row">
                                                <label className="cell-label">Quantity *</label>
                                                <VoiceFieldButton field="quantity" activeTarget={voiceTarget} voiceListening={voiceListening} voiceStarting={voiceStarting} onClick={handleVoiceToggle} />
                                            </div>
                                            <input
                                                type="number"
                                                min="1"
                                                className="cell-input"
                                                value={addDonationForm.quantity}
                                                onChange={e => setAddDonationForm(f => ({ ...f, quantity: e.target.value }))}
                                                required
                                            />
                                        </div>
                                        <div>
                                            <div className="add-donation-label-row">
                                                <label className="cell-label" htmlFor="donation-unit">Unit</label>
                                                <VoiceFieldButton field="unit" activeTarget={voiceTarget} voiceListening={voiceListening} voiceStarting={voiceStarting} onClick={handleVoiceToggle} />
                                            </div>
                                            <input
                                                id="donation-unit"
                                                className="cell-input"
                                                list="donation-unit-options"
                                                value={addDonationForm.unit}
                                                onChange={e => setAddDonationForm(f => ({ ...f, unit: e.target.value }))}
                                            />
                                            <datalist id="donation-unit-options">
                                                <option value="units" />
                                                <option value="kg" />
                                                <option value="pieces" />
                                                <option value="boxes" />
                                                <option value="bags" />
                                                <option value="sets" />
                                                <option value="liters" />
                                            </datalist>
                                        </div>
                                        <div className="add-donation-field-full">
                                            <div className="add-donation-label-row">
                                                <label className="cell-label" htmlFor="donation-delivery-address">Delivery Address *</label>
                                                <VoiceFieldButton field="deliveryAddress" activeTarget={voiceTarget} voiceListening={voiceListening} voiceStarting={voiceStarting} onClick={handleVoiceToggle} />
                                            </div>
                                            <LocationPicker
                                                id="donation-delivery-address"
                                                inputClassName="cell-input"
                                                value={addDonationForm.deliveryAddress}
                                                onChange={deliveryAddress => setAddDonationForm(f => ({ ...f, deliveryAddress }))}
                                                required
                                            />
                                        </div>
                                        <div className="add-donation-field-full">
                                            <div className="add-donation-label-row">
                                                <label className="cell-label">Notes (Optional)</label>
                                                <VoiceFieldButton field="notes" activeTarget={voiceTarget} voiceListening={voiceListening} voiceStarting={voiceStarting} onClick={handleVoiceToggle} />
                                            </div>
                                            <input
                                                type="text"
                                                className="cell-input"
                                                placeholder="Condition, brand, special instructions..."
                                                value={addDonationForm.notes}
                                                onChange={e => setAddDonationForm(f => ({ ...f, notes: e.target.value }))}
                                            />
                                        </div>
                                        <div className="add-donation-field-full" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '4px' }}>
                                            <button
                                                type="button"
                                                className="btn-action-edit"
                                                onClick={() => setAddDonationForm({
                                                    itemName: '',
                                                    category: 'General',
                                                    quantity: 1,
                                                    unit: 'units',
                                                    notes: '',
                                                    deliveryAddress: ''
                                                })}
                                            >
                                                Clear
                                            </button>
                                            <button
                                                type="submit"
                                                className="btn-proceed-matching"
                                                disabled={addingDonation}
                                            >
                                                <Icon name="plus" size={16} />
                                                <span>{addingDonation ? 'Adding...' : 'Add Donation & Find NGOs'}</span>
                                            </button>
                                        </div>
                                    </form>
                                </div>

                            </section>
                        )}

                        {/* ─── TAB: UPLOAD DONATION ─── */}
                        {activeTab === 'add_donation' && (
                            <div className="upload-donation-container donation-upload-first">
                                <div className="upload-donation-grid">
                                    {/* Left Column: Upload Donation Image */}
                                    <section className="upload-col-panel upload-image-panel">
                                        <div className="upload-panel-heading">
                                            <h2 className="upload-heading-title">Upload Donation Image</h2>
                                            <p className="upload-heading-subtitle">Supported formats: JPG, PNG, JPEG</p>
                                        </div>

                                        <div
                                            className={`donation-dropzone-box ${isDragging ? 'drag-over' : ''} ${uploadedImage ? 'has-preview' : ''}`}
                                            onDragOver={handleDragOver}
                                            onDragLeave={handleDragLeave}
                                            onDrop={handleDrop}
                                            onClick={() => !uploadedImage && fileInputRef.current?.click()}
                                        >
                                            {!uploadedImage ? (
                                                <div className="dropzone-idle-content">
                                                    <div className="camera-icon-badge">
                                                        <Icon name="camera" size={24} />
                                                    </div>
                                                    <p className="dropzone-primary-text">Drag &amp; drop your donation image here</p>
                                                    <span className="dropzone-or-divider">or</span>
                                                    <div className="dropzone-actions-row">
                                                        <button
                                                            type="button"
                                                            className="btn-browse-image"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                fileInputRef.current?.click();
                                                            }}
                                                        >
                                                            Browse Image
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn-capture-image"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openCamera();
                                                            }}
                                                        >
                                                            <Icon name="camera" size={16} />
                                                            <span>Capture Image</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="dropzone-preview-content" onClick={e => e.stopPropagation()}>
                                                    <div className="preview-image-wrapper">
                                                        <img src={uploadedImage.previewUrl} alt="Uploaded donation preview" className="preview-thumb" />
                                                        <div className={`preview-overlay-tag ${detectionState === 'none' || detectionState === 'error' ? 'is-error' : ''} ${detecting ? 'is-analyzing' : ''}`}>
                                                            <Icon name={(detectionState === 'none' || detectionState === 'error') && !detecting ? 'alertCircle' : 'spark'} size={13} />
                                                            <span>
                                                                {detecting
                                                                    ? 'Analyzing with Florence-2…'
                                                                    : detectionState === 'none'
                                                                        ? 'Item not detected'
                                                                        : detectionState === 'error'
                                                                            ? 'Detection unavailable'
                                                                            : 'Florence-2 detected items'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="preview-meta-row">
                                                        <div className="preview-info">
                                                            <strong className="preview-name">{uploadedImage.name}</strong>
                                                            <span className="preview-size">{uploadedImage.size}</span>
                                                        </div>
                                                        <div className="preview-actions">
                                                            <button
                                                                type="button"
                                                                className="btn-change-image"
                                                                onClick={() => fileInputRef.current?.click()}
                                                            >
                                                                Change
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-remove-image"
                                                                onClick={handleRemoveImage}
                                                                title="Remove Image"
                                                            >
                                                                <Icon name="trash" size={16} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="image/jpeg,image/png,image/jpg"
                                                className="hidden-file-input"
                                                onChange={handleFileSelect}
                                            />
                                        </div>
                                    </section>

                                    {/* Right Column: Detected Items Column */}
                                    <section className="upload-col-panel detected-items-panel">
                                        <div className="detected-panel-heading">
                                            <div>
                                                <h2 className="upload-heading-title">Detected Items</h2>
                                                <p className="upload-heading-subtitle">AI-identified items ready for distribution</p>
                                            </div>
                                            <div className="link-spark-badge">
                                                <Icon name="link" size={18} />
                                            </div>
                                        </div>

                                        {detecting && (
                                            <div className="ai-detect-status">
                                                <span className="ai-detect-spinner" />
                                                <div>
                                                    <strong>Florence-2 is analyzing…</strong>
                                                    <span>Detecting items, quantities, and categories.</span>
                                                </div>
                                            </div>
                                        )}

                                        <div className="detected-cards-stack">
                                            {detectedItems.length === 0 && !detecting && (
                                                <div className="detected-empty-state">
                                                    <Icon name={detectionState === 'none' || detectionState === 'error' ? 'alertCircle' : 'box'} size={22} />
                                                    <p>
                                                        {detectionState === 'none'
                                                            ? 'Item is not detected.'
                                                            : detectionState === 'error'
                                                                ? 'Image analysis could not be completed.'
                                                                : 'No items detected yet.'}
                                                    </p>
                                                    <span>
                                                        {detectionState === 'none'
                                                            ? 'Please upload an image with a valid donation item, or enter the item manually.'
                                                            : detectionState === 'error'
                                                                ? 'Check the error message above and try again after resolving the image-analysis issue.'
                                                                : 'Upload an image or use voice input. Your donation fields will appear below.'}
                                                    </span>
                                                </div>
                                            )}
                                            {detectedItems.map(item => (
                                                <div key={item.id} className="detected-item-card">
                                                    <div className="item-card-header">
                                                        <div>
                                                            <h3 className="item-card-title">{item.title}</h3>
                                                            <span className="item-card-tag">{item.tag}</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className="btn-action-edit"
                                                            onClick={() => handleUseDetectedItem(item)}
                                                        >
                                                            Use in form
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn-item-delete"
                                                            onClick={() => handleRemoveDetectedItem(item.id)}
                                                            title="Delete item"
                                                        >
                                                            <Icon name="trash" size={15} />
                                                        </button>
                                                    </div>

                                                    <div className="item-card-form-grid">
                                                        <div>
                                                            <span className="cell-label">Catalog Item</span>
                                                            <select
                                                                className="cell-select"
                                                                value={item.catalogItem}
                                                                onChange={e => handleUpdateItem(item.id, 'catalogItem', e.target.value)}
                                                            >
                                                                <option value="">Select Catalog Match...</option>
                                                                {NGO_PAGE_ITEM_PRESETS.filter(itemOption => itemOption.value).map(itemOption => (
                                                                    <option key={itemOption.value} value={`${itemOption.value} (${itemOption.category})`}>
                                                                        {itemOption.value} ({itemOption.category})
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <span className="cell-label">Quantity</span>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                className="cell-input"
                                                                value={item.quantity}
                                                                onChange={e => handleUpdateItem(item.id, 'quantity', Number(e.target.value))}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="detected-actions-bar">
                                            <button
                                                type="button"
                                                className="btn-add-manually"
                                                onClick={handleAddManualItem}
                                            >
                                                <Icon name="plus" size={16} />
                                                <span>Add Item Manually</span>
                                            </button>
                                            <button
                                                type="button"
                                                className={`btn-voice-input ${voiceListening || voiceStarting ? 'listening' : ''}`}
                                                onClick={() => handleVoiceToggle()}
                                                disabled={voiceStarting || (voiceListening && voiceTarget !== null)}
                                            >
                                                <Icon name="mic" size={16} />
                                                <span>
                                                    {voiceListening
                                                        ? voiceTarget ? 'Recording Field...' : 'Listening… Stop'
                                                        : voiceStarting ? 'Starting…' : 'Voice Input'}
                                                </span>
                                            </button>
                                        </div>

                                        {voiceTarget === null && (
                                            <VoiceLiveTranscript
                                                listening={voiceListening}
                                                transcript={voiceTranscript}
                                                target={voiceTarget}
                                            />
                                        )}

                                        <div className="upload-bottom-bar">
                                            <span className="mode-title-label">
                                                {detectedItems.length > 0
                                                    ? 'Review the detected item details and delivery address below before adding the donation.'
                                                    : 'Upload a clear item photo or enter your donation details below.'}
                                            </span>
                                        </div>
                                    </section>
                                </div>
                            </div>
                        )}

                        {/* ─── TAB: AI CAUSE MATCHING ─── */}
                        {activeTab === 'matching' && (
                            <section className="donor-panel-card">
                                <div className="panel-title-header">
                                    <div>
                                        <h1 className="panel-heading">AI Cause Matching Engine</h1>
                                        <p className="panel-subtext">Intelligent matching algorithm evaluates item categories, keywords, demand urgency, and location proximity.</p>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={loadMatches}
                                        disabled={loadingMatches}
                                    >
                                        <Icon name="spark" size={16} />
                                        <span>{loadingMatches ? 'Running AI Engine…' : 'Re-Run Matching'}</span>
                                    </button>
                                </div>

                                {loadingMatches ? (
                                    <div className="loading-screen" style={{ minHeight: '200px' }}>
                                        <div className="loading-box">
                                            <div className="spinner" />
                                            <p>Analyzing requirements across verified grassroots causes…</p>
                                        </div>
                                    </div>
                                ) : matches.length === 0 ? (
                                    <div className="empty-state-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-3)' }}>
                                        <Icon name="spark" size={36} />
                                        <h3 style={{ marginTop: '12px', color: 'var(--text-1)' }}>No Active Matches Found</h3>
                                        <p style={{ marginTop: '6px', fontSize: '0.88rem' }}>
                                            Upload items or check back shortly as partner NGOs register new demands.
                                        </p>
                                        <button
                                            type="button"
                                            className="btn-primary"
                                            style={{ marginTop: '16px' }}
                                            onClick={() => handleTabChange('upload')}
                                        >
                                            Upload New Items
                                        </button>
                                    </div>
                                ) : (
                                    <div className="match-card-grid" style={{ marginTop: '20px' }}>
                                        {matches.map(m => (
                                            <div key={m.id} className="match-item-card">
                                                <div>
                                                    <span className="cell-label" style={{ color: 'var(--amber-light)', fontWeight: 800 }}>
                                                        {m.category} · {m.urgency} Urgency
                                                    </span>
                                                    <h3 style={{ margin: '6px 0', fontSize: '1.15rem', color: 'var(--text-1)' }}>
                                                        {m.ngo_name}
                                                    </h3>
                                                    <p style={{ fontSize: '0.84rem', color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                        <Icon name="pin" size={14} /> {m.location}
                                                    </p>
                                                </div>

                                                <div className="match-breakdown-box">
                                                    <div className="match-breakdown-row">
                                                        <span>Your Donation:</span>
                                                        <strong>{m.item_name}</strong>
                                                    </div>
                                                    <div className="match-breakdown-row">
                                                        <span>NGO Request:</span>
                                                        <strong>{m.requested_item}</strong>
                                                    </div>
                                                    <div className="match-breakdown-row">
                                                        <span>Matched Units:</span>
                                                        <strong className="text-brand">{m.suggested_quantity} {m.unit || 'units'}</strong>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="btn-proceed-matching"
                                                    style={{ width: '100%', justifyContent: 'center' }}
                                                    onClick={() => handleSelectMatch(m)}
                                                >
                                                    <span>Select NGO &amp; Schedule</span>
                                                    <Icon name="arrow" size={16} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        {/* ─── TAB: PICKUP SCHEDULE ─── */}
                        {activeTab === 'pickups' && (
                            <section className="donor-panel-card">
                                <div className="panel-title-header">
                                    <div>
                                        <h1 className="panel-heading">Active Pickup &amp; Delivery Workflow</h1>
                                        <p className="panel-subtext">
                                            Track the 5-stage handover lifecycle: Matched → Pickup Scheduled → Received → Proof Uploaded → Completed.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-action-edit"
                                        onClick={loadFulfillments}
                                        disabled={loadingFulfillments}
                                    >
                                        Refresh Status
                                    </button>
                                </div>

                                {loadingFulfillments ? (
                                    <p className="loading-text" style={{ padding: '24px 0' }}>Loading fulfillment status…</p>
                                ) : activeFulfillments.length === 0 ? (
                                    <div className="empty-state-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-3)' }}>
                                        <Icon name="city" size={36} />
                                        <h3 style={{ marginTop: '12px', color: 'var(--text-1)' }}>No Pickups Currently in Progress</h3>
                                        <p style={{ marginTop: '6px', fontSize: '0.88rem' }}>
                                            Browse active NGO requests or AI Cause Matching to book a new pickup.
                                        </p>
                                        <button
                                            type="button"
                                            className="btn-primary"
                                            style={{ marginTop: '16px' }}
                                            onClick={() => handleTabChange('find_ngos')}
                                        >
                                            Browse NGO Requests
                                        </button>
                                    </div>
                                ) : (
                                    <div className="wf-container" style={{ marginTop: '20px' }}>
                                        {activeFulfillments.map(f => (
                                            <div key={f.id} className="wf-card">
                                                <div className="wf-card-header">
                                                    <div>
                                                        <h3 className="wf-card-title">{f.item_name}</h3>
                                                        <p className="wf-card-subtitle">
                                                            {f.category} · {f.quantity} {f.unit || 'units'} · Recipient: <strong>{f.ngo_name}</strong>
                                                        </p>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <button
                                                            type="button"
                                                            className="btn-action-edit"
                                                            style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                                                            onClick={() => handleViewExistingReceipt(f)}
                                                        >
                                                            📄 View Receipt
                                                        </button>
                                                        <span className={`wf-status-badge ${getStatusBadgeClass(f.status)}`}>
                                                            {f.status}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Visual Stepper */}
                                                <WorkflowStepper currentStatus={f.status} />

                                                {/* Details Grid */}
                                                <div className="wf-details-grid">
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Pickup Date</span>
                                                        <span className="wf-detail-val">{f.pickup_date || 'Awaiting Schedule'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Time Window</span>
                                                        <span className="wf-detail-val">{f.pickup_time || 'Pending'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">City, State</span>
                                                        <span className="wf-detail-val">{f.city ? `${f.city}, ${f.state || ''}` : 'Pending'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Pickup Address</span>
                                                        <span className="wf-detail-val">{f.pickup_address || 'Pending'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Pickup Confirmation</span>
                                                        <span className="wf-detail-val">{f.pickup_confirmed_at ? 'Confirmed by NGO' : f.status === 'Pickup Scheduled' ? 'Awaiting NGO confirmation' : 'Not scheduled'}</span>
                                                    </div>
                                                    {f.quantity_received != null && (
                                                        <div className="wf-detail-item">
                                                            <span className="wf-detail-label">Quantity Received</span>
                                                            <span className="wf-detail-val">{f.quantity_received} {f.unit || 'units'} of {f.quantity}</span>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Delivery Proof Thumbnail if available */}
                                                {f.proof_image && (
                                                    <div className="wf-proof-box">
                                                        <img
                                                            src={f.proof_image}
                                                            alt="Handover Proof"
                                                            className="wf-proof-img"
                                                            onClick={() => setPreviewImage(f.proof_image)}
                                                        />
                                                        <div className="wf-proof-info">
                                                            <strong style={{ color: 'var(--green-light)' }}>Handover Photo Uploaded ✓</strong>
                                                            <span>{f.proof_notes || 'Receipt handover verified by courier/recipient.'}</span>
                                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>Click image to zoom</span>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Action Buttons depending on status */}
                                                <div className="wf-actions-row">
                                                    {f.status === 'Matched' && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="btn-donate-need"
                                                                onClick={() => {
                                                                    setActivePickupModal(f);
                                                                    setPickupForm(p => ({
                                                                        ...p,
                                                                        pickupAddress: f.pickup_address || '',
                                                                        city: f.city || 'Bangalore',
                                                                        state: f.state || 'Karnataka'
                                                                    }));
                                                                }}
                                                            >
                                                                <Icon name="city" size={15} /> Schedule Pickup
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-action-delete"
                                                                onClick={() => handleCancelPickup(f)}
                                                            >
                                                                Cancel Match
                                                            </button>
                                                        </>
                                                    )}

                                                    {f.status === 'Pickup Scheduled' && (
                                                        <>
                                                            {f.pickup_confirmed_at ? (
                                                                <span className="wf-donor-stage-note">The NGO confirmed pickup. Awaiting collection.</span>
                                                            ) : (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        className="btn-action-edit"
                                                                        onClick={() => {
                                                                            setActivePickupModal(f);
                                                                            setPickupForm({
                                                                                pickupDate: f.pickup_date || '',
                                                                                pickupTime: f.pickup_time || 'Morning (9:00 AM - 12:00 PM)',
                                                                                city: f.city || 'Bangalore',
                                                                                state: f.state || 'Karnataka',
                                                                                pickupAddress: f.pickup_address || '',
                                                                                contactPhone: f.contact_phone || '',
                                                                                notes: f.notes || ''
                                                                            });
                                                                        }}
                                                                    >
                                                                        Change Pickup Request
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="btn-action-delete"
                                                                        onClick={() => handleCancelPickup(f)}
                                                                    >
                                                                        Cancel Pickup
                                                                    </button>
                                                                </>
                                                            )}
                                                        </>
                                                    )}

                                                    {f.status === 'Received' && (
                                                        <span className="wf-donor-stage-note">The NGO confirmed collection. Proof of the received items is pending.</span>
                                                    )}

                                                    {f.status === 'Proof Uploaded' && (
                                                        <span className="wf-donor-stage-note">
                                                            NGO proof uploaded: {f.quantity_received} {f.unit || 'units'} received. Completion is awaiting NGO verification.
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        {/* ─── TAB: CONFIRMED PICKUPS & RECEIPTS ─── */}
                        {activeTab === 'confirmed_pickups' && (
                            <section className="donor-panel-card">
                                <div className="panel-title-header">
                                    <div>
                                        <h1 className="panel-heading">Confirmed Handover Receipts</h1>
                                        <p className="panel-subtext">Verified donation deliveries backed by digital handover proof, recipient sign-off, and downloadable receipts.</p>
                                    </div>
                                    <span className="available-count-tag">{confirmedFulfillments.length} Completed Handover(s)</span>
                                </div>

                                {confirmedFulfillments.length === 0 ? (
                                    <div className="empty-state-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-3)' }}>
                                        <Icon name="check" size={36} />
                                        <h3 style={{ marginTop: '12px', color: 'var(--text-1)' }}>No Completed Receipts Yet</h3>
                                        <p style={{ marginTop: '6px', fontSize: '0.88rem' }}>
                                            Once items are received and confirmed with delivery proof, verified certificates appear here.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="wf-container" style={{ marginTop: '20px' }}>
                                        {confirmedFulfillments.map(f => (
                                            <div key={f.id} className="wf-card is-completed">
                                                <div className="wf-card-header">
                                                    <div>
                                                        <h3 className="wf-card-title">{f.item_name}</h3>
                                                        <p className="wf-card-subtitle">
                                                            Fulfilled for <strong>{f.ngo_name}</strong> · {f.quantity_received || f.quantity} {f.unit || 'units'} received
                                                        </p>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <button
                                                            type="button"
                                                            className="btn-action-edit"
                                                            style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                                                            onClick={() => handleViewExistingReceipt(f)}
                                                        >
                                                            📄 View Receipt
                                                        </button>
                                                        <span className="wf-status-badge wf-status-completed">
                                                            <Icon name="check" size={13} /> Completed &amp; Verified
                                                        </span>
                                                    </div>
                                                </div>

                                                <WorkflowStepper currentStatus="Completed" />

                                                <div className="wf-details-grid">
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Handover Date</span>
                                                        <span className="wf-detail-val">{f.pickup_date || 'Completed'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Recipient Partner</span>
                                                        <span className="wf-detail-val">{f.ngo_name}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Receipt Confirmed</span>
                                                        <span className="wf-detail-val">{f.receipt_confirmed_at ? f.receipt_confirmed_at.split(' ')[0] : 'Verified'}</span>
                                                    </div>
                                                    <div className="wf-detail-item">
                                                        <span className="wf-detail-label">Impact Points</span>
                                                        <span className="wf-detail-val" style={{ color: 'var(--green-light)' }}>+{f.quantity_received || f.quantity} pts</span>
                                                    </div>
                                                </div>

                                                {f.proof_image && (
                                                    <div className="wf-proof-box">
                                                        <img
                                                            src={f.proof_image}
                                                            alt="Handover Proof"
                                                            className="wf-proof-img"
                                                            onClick={() => setPreviewImage(f.proof_image)}
                                                        />
                                                        <div className="wf-proof-info">
                                                            <strong style={{ color: 'var(--green-light)' }}>Verified Handover Certificate</strong>
                                                            <span>{f.proof_notes || 'Handover photo confirmed and verified by recipient.'}</span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        {/* ─── TAB: MY DONATIONS ─── */}
                        {activeTab === 'my_donations' && (
                            <section className="donor-panel-card">
                                <div className="panel-title-header">
                                    <div>
                                        <h1 className="panel-heading">My Donations</h1>
                                        <p className="panel-subtext">Track, manage, and verify all your registered donation contributions.</p>
                                    </div>
                                    <span className="available-count-tag">{filteredDonations.length} Contributions Listed</span>
                                </div>

                                <div className="donations-filter-bar">
                                    <div className="search-input-wrap">
                                        <Icon name="file" size={15} />
                                        <input
                                            type="text"
                                            className="table-search-input"
                                            placeholder="Search by item name..."
                                            value={searchQuery}
                                            onChange={e => setSearchQuery(e.target.value)}
                                        />
                                    </div>
                                    <div className="filter-dropdown-wrap">
                                        <select
                                            className="status-filter-select"
                                            value={statusFilter}
                                            onChange={e => setStatusFilter(e.target.value)}
                                        >
                                            <option value="All">All Statuses</option>
                                            <option value="Available">Available</option>
                                            <option value="Fully Matched">Fully Matched</option>
                                        </select>
                                    </div>
                                </div>

                                {filteredDonations.length === 0 ? (
                                    <div className="empty-state-card" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-3)' }}>
                                        <Icon name="gift" size={32} />
                                        <p style={{ marginTop: '10px', fontSize: '0.9rem' }}>No donations matching your filter criteria.</p>
                                    </div>
                                ) : (
                                    <div className="donations-table-container">
                                        <table className="donations-data-table">
                                            <thead>
                                                <tr>
                                                    <th>ITEM NAME</th>
                                                    <th>CATEGORY</th>
                                                    <th>QTY</th>
                                                    <th>STATUS</th>
                                                    <th>DATE LOGGED</th>
                                                    <th>ACTIONS</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredDonations.map(d => (
                                                    <tr key={d.id}>
                                                        <td><strong>{d.item_name}</strong></td>
                                                        <td>{d.category}</td>
                                                        <td className="qty-cell">{d.available_qty || d.original_qty} {d.unit || 'units'}</td>
                                                        <td>
                                                            <span className={`status-pill ${(d.status || '').toLowerCase().includes('avail') ? 'pill-available' : 'pill-matched'}`}>
                                                                {d.status}
                                                            </span>
                                                        </td>
                                                        <td>{d.created_at ? d.created_at.split(' ')[0] : 'Recent'}</td>
                                                        <td className="actions-cell">
                                                            <button
                                                                type="button"
                                                                className="btn-action-edit"
                                                                onClick={() => setEditingDonation(d)}
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-action-delete"
                                                                onClick={() => handleDeleteDonation(d.id)}
                                                            >
                                                                Delete
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        )}

                        {/* ─── TAB: REWARDS ─── */}
                        {activeTab === 'rewards' && (
                            <section className="donor-panel-card">
                                <h1 className="panel-heading">Donor Rewards &amp; Impact</h1>
                                <p className="panel-subtext">Earn community badges and track your cumulative positive impact.</p>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginTop: '20px' }}>
                                    <div className="donor-stat-box">
                                        <span className="stat-box-lbl">IMPACT SCORE</span>
                                        <span className="stat-box-val">{user?.reward_points || 0} pts</span>
                                    </div>
                                    <div className="donor-stat-box">
                                        <span className="stat-box-lbl">COMMUNITY BADGE</span>
                                        <span className="stat-box-val">Verified Champion 🏅</span>
                                    </div>
                                    <div className="donor-stat-box">
                                        <span className="stat-box-lbl">CONFIRMED HANDOVERS</span>
                                        <span className="stat-box-val">{confirmedFulfillments.length}</span>
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* ─── TAB: SETTINGS ─── */}
                        {activeTab === 'settings' && (
                            <section className="donor-panel-card">
                                <h1 className="panel-heading">Donor Settings</h1>
                                <p className="panel-subtext">Manage your account profile, notification preferences, and location settings.</p>
                                <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '500px' }}>
                                    <div>
                                        <label className="cell-label">Display Name</label>
                                        <input type="text" className="cell-input" value={user?.name || ''} readOnly />
                                    </div>
                                    <div>
                                        <label className="cell-label">Email Address</label>
                                        <input type="email" className="cell-input" value={user?.email || ''} readOnly />
                                    </div>
                                </div>
                            </section>
                        )}
                    </main>
                </div>
            </div>

            {/* ─── MODAL: DONATE & SCHEDULE PICKUP (Interactive User Request) ─── */}
            {activeDonateNeed && (
                <div className="modal-backdrop">
                    <div className="modal-card donate-fulfill-modal" style={{ maxWidth: '540px' }}>
                        <div className="modal-header-row">
                            <div>
                                <h3 className="modal-title">Donate to {activeDonateNeed.ngo_name}</h3>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-3)' }}>
                                    Fulfill request: <strong>{activeDonateNeed.item_name}</strong> ({activeDonateNeed.category})
                                </span>
                            </div>
                            <button
                                type="button"
                                className="btn-close-modal"
                                onClick={() => setActiveDonateNeed(null)}
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleDonateSubmit} style={{ marginTop: '12px' }}>
                            {/* Summary banner */}
                            <div className="donate-summary-banner">
                                <div className="donate-summary-top">
                                    <span>NGO Target: <strong>{activeDonateNeed.quantity} units needed</strong></span>
                                    <span className={`urgency-pill-tag urgency-${(activeDonateNeed.urgency || 'medium').toLowerCase()}`}>
                                        {activeDonateNeed.urgency} Urgency
                                    </span>
                                </div>
                                <div className="donate-summary-loc">
                                    Destination Center: {activeDonateNeed.location || 'Bangalore, Karnataka'}
                                </div>
                            </div>

                            <div style={{ marginBottom: '14px' }}>
                                <label className="cell-label">Quantity to Donate *</label>
                                <input
                                    type="number"
                                    min="1"
                                    max={activeDonateNeed.quantity || 1000}
                                    className="cell-input"
                                    value={donateForm.quantity}
                                    onChange={e => setDonateForm(d => ({ ...d, quantity: e.target.value }))}
                                    required
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                                <div>
                                    <label className="cell-label">Pickup Date *</label>
                                    <input
                                        type="date"
                                        className="cell-input"
                                        min={new Date().toISOString().split('T')[0]}
                                        value={donateForm.pickupDate}
                                        onChange={e => setDonateForm(d => ({ ...d, pickupDate: e.target.value }))}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="cell-label">Pickup Time Slot *</label>
                                    <select
                                        className="cell-select"
                                        value={donateForm.pickupTime}
                                        onChange={e => setDonateForm(d => ({ ...d, pickupTime: e.target.value }))}
                                        required
                                    >
                                        <option value="Morning (9:00 AM - 12:00 PM)">Morning (9:00 AM - 12:00 PM)</option>
                                        <option value="Afternoon (12:00 PM - 4:00 PM)">Afternoon (12:00 PM - 4:00 PM)</option>
                                        <option value="Evening (4:00 PM - 7:00 PM)">Evening (4:00 PM - 7:00 PM)</option>
                                    </select>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                                <div>
                                    <label className="cell-label">City *</label>
                                    <input
                                        type="text"
                                        className="cell-input"
                                        placeholder="e.g. Bangalore"
                                        value={donateForm.city}
                                        onChange={e => setDonateForm(d => ({ ...d, city: e.target.value }))}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="cell-label">State *</label>
                                    <input
                                        type="text"
                                        className="cell-input"
                                        placeholder="e.g. Karnataka"
                                        value={donateForm.state}
                                        onChange={e => setDonateForm(d => ({ ...d, state: e.target.value }))}
                                        required
                                    />
                                </div>
                            </div>

                            <div style={{ marginBottom: '14px' }}>
                                <LocationPicker
                                    id="donate-pickup-address"
                                    label="Pickup Street Address / Landmark"
                                    labelClassName="cell-label"
                                    inputClassName="cell-input"
                                    value={donateForm.pickupAddress}
                                    onChange={pickupAddress => setDonateForm(d => ({ ...d, pickupAddress }))}
                                    onLocationSelect={({ city, state }) => setDonateForm(d => ({
                                        ...d,
                                        ...(city && { city }),
                                        ...(state && { state }),
                                    }))}
                                    required
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                                <div>
                                    <label className="cell-label">Contact Phone</label>
                                    <input
                                        type="tel"
                                        className="cell-input"
                                        placeholder="+91 98765 43210"
                                        value={donateForm.contactPhone}
                                        onChange={e => setDonateForm(d => ({ ...d, contactPhone: e.target.value }))}
                                    />
                                </div>
                                <div>
                                    <label className="cell-label">Driver Notes (Optional)</label>
                                    <input
                                        type="text"
                                        className="cell-input"
                                        placeholder="Gate access code, call ahead"
                                        value={donateForm.notes}
                                        onChange={e => setDonateForm(d => ({ ...d, notes: e.target.value }))}
                                    />
                                </div>
                            </div>

                            <div className="modal-actions-footer">
                                <button
                                    type="button"
                                    className="btn-action-edit"
                                    onClick={() => setActiveDonateNeed(null)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-donate-need"
                                    disabled={fulfilling}
                                >
                                    {fulfilling ? 'Scheduling & Generating Receipt…' : 'Confirm Donation & Schedule'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ─── MODAL: OFFICIAL DIGITAL DONATION & PICKUP RECEIPT ─── */}
            {currentReceipt && (
                <div className="receipt-modal-backdrop" onClick={() => setCurrentReceipt(null)}>
                    <div className="receipt-modal-card" onClick={e => e.stopPropagation()}>
                        <div className="receipt-print-wrapper">
                            {/* Receipt Header */}
                            <div className="receipt-header-row">
                                <div>
                                    <div className="receipt-brand-title">
                                        <Icon name="spark" size={20} />
                                        <span>Smart Donation Platform</span>
                                    </div>
                                    <span style={{ fontSize: '0.74rem', color: '#64748b', display: 'block', marginTop: '2px' }}>
                                        Official Handover &amp; Pickup Confirmation Receipt
                                    </span>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <span className="receipt-no-badge">
                                        {currentReceipt.receipt_no}
                                    </span>
                                    <span style={{ fontSize: '0.7rem', color: '#64748b', display: 'block', marginTop: '4px' }}>
                                        Issued: {currentReceipt.created_at || 'Just Now'}
                                    </span>
                                </div>
                            </div>

                            {/* Parties Grid */}
                            <div className="receipt-parties-grid">
                                <div className="receipt-party-box">
                                    <h4>DONOR INFORMATION</h4>
                                    <strong>{currentReceipt.donor_name}</strong>
                                    <span>{currentReceipt.donor_email || user?.email}</span>
                                    {currentReceipt.contact_phone && <span>Phone: {currentReceipt.contact_phone}</span>}
                                </div>
                                <div className="receipt-party-box">
                                    <h4>BENEFICIARY CAUSE</h4>
                                    <strong>{currentReceipt.ngo_name}</strong>
                                    <span>Grassroots Verified NGO</span>
                                    <span>Status: Pre-Audited &amp; Approved</span>
                                </div>
                            </div>

                            {/* Donated Items Table */}
                            <table className="receipt-items-table">
                                <thead>
                                    <tr>
                                        <th>ITEM DESCRIPTION</th>
                                        <th>CATEGORY</th>
                                        <th style={{ textAlign: 'right' }}>QUANTITY</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td><strong>{currentReceipt.item_name}</strong></td>
                                        <td>{currentReceipt.category}</td>
                                        <td style={{ textAlign: 'right', fontWeight: 800, color: '#047857' }}>
                                            {currentReceipt.quantity} {currentReceipt.unit || 'units'}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>

                            {/* Pickup Logistics */}
                            <div className="receipt-logistics-box">
                                <div className="receipt-logistics-title">
                                    <Icon name="city" size={14} />
                                    <span>SCHEDULED PICKUP LOGISTICS</span>
                                </div>
                                <div className="receipt-logistics-grid">
                                    <div className="receipt-log-item">
                                        <span>PICKUP DATE</span>
                                        <strong>{currentReceipt.pickup_date}</strong>
                                    </div>
                                    <div className="receipt-log-item">
                                        <span>TIME WINDOW</span>
                                        <strong>{currentReceipt.pickup_time}</strong>
                                    </div>
                                    <div className="receipt-log-item">
                                        <span>CITY &amp; STATE</span>
                                        <strong>{currentReceipt.city}, {currentReceipt.state}</strong>
                                    </div>
                                    <div className="receipt-log-item" style={{ gridColumn: 'span 2' }}>
                                        <span>STREET ADDRESS</span>
                                        <strong>{currentReceipt.pickup_address}</strong>
                                    </div>
                                </div>
                            </div>

                            {/* Digital Stamp Seal */}
                            <div className="receipt-stamp-row">
                                <span className="receipt-seal">
                                    <Icon name="check" size={13} /> DIGITAL PICKUP VERIFIED
                                </span>
                                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                    Auto-verified by Smart Matching Protocol
                                </span>
                            </div>
                        </div>

                        {/* Modal Action Buttons */}
                        <div className="receipt-modal-actions">
                            <button
                                type="button"
                                className="btn-action-edit"
                                onClick={() => window.print()}
                            >
                                🖨 Print / Download Receipt
                            </button>
                            <button
                                type="button"
                                className="btn-donate-need"
                                onClick={() => {
                                    setCurrentReceipt(null);
                                    handleTabChange('pickups');
                                }}
                            >
                                View in Pickup Schedule →
                            </button>
                            <button
                                type="button"
                                className="btn-action-delete"
                                onClick={() => setCurrentReceipt(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── MODAL: SCHEDULE PICKUP (from Matching tab) ─── */}
            {activePickupModal && (
                <div className="modal-backdrop">
                    <div className="modal-card donate-fulfill-modal" style={{ maxWidth: '500px' }}>
                        <div className="modal-header-row">
                            <h3 className="modal-title">Schedule Pickup with {activePickupModal.ngo_name}</h3>
                            <button
                                type="button"
                                className="btn-close-modal"
                                onClick={() => setActivePickupModal(null)}
                            >
                                ✕
                            </button>
                        </div>
                        <p className="modal-desc-sub">
                            Logistics details for <strong>{activePickupModal.item_name}</strong> ({activePickupModal.quantity} units).
                        </p>
                        <form onSubmit={handleSchedulePickupSubmit}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                                <div>
                                    <label className="cell-label">Pickup Date *</label>
                                    <input
                                        type="date"
                                        className="cell-input"
                                        value={pickupForm.pickupDate}
                                        min={new Date().toISOString().split('T')[0]}
                                        onChange={e => setPickupForm(p => ({ ...p, pickupDate: e.target.value }))}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="cell-label">Preferred Time Window *</label>
                                    <select
                                        className="cell-select"
                                        value={pickupForm.pickupTime}
                                        onChange={e => setPickupForm(p => ({ ...p, pickupTime: e.target.value }))}
                                        required
                                    >
                                        <option value="Morning (9:00 AM - 12:00 PM)">Morning (9:00 AM - 12:00 PM)</option>
                                        <option value="Afternoon (12:00 PM - 4:00 PM)">Afternoon (12:00 PM - 4:00 PM)</option>
                                        <option value="Evening (4:00 PM - 7:00 PM)">Evening (4:00 PM - 7:00 PM)</option>
                                    </select>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                                <div>
                                    <label className="cell-label">City *</label>
                                    <input
                                        type="text"
                                        className="cell-input"
                                        placeholder="e.g. Bangalore"
                                        value={pickupForm.city}
                                        onChange={e => setPickupForm(p => ({ ...p, city: e.target.value }))}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="cell-label">State *</label>
                                    <input
                                        type="text"
                                        className="cell-input"
                                        placeholder="e.g. Karnataka"
                                        value={pickupForm.state}
                                        onChange={e => setPickupForm(p => ({ ...p, state: e.target.value }))}
                                        required
                                    />
                                </div>
                            </div>

                            <div style={{ marginBottom: '14px' }}>
                                <LocationPicker
                                    id="schedule-pickup-address"
                                    label="Pickup Street Address / Landmark"
                                    labelClassName="cell-label"
                                    inputClassName="cell-input"
                                    value={pickupForm.pickupAddress}
                                    onChange={pickupAddress => setPickupForm(p => ({ ...p, pickupAddress }))}
                                    onLocationSelect={({ city, state }) => setPickupForm(p => ({
                                        ...p,
                                        ...(city && { city }),
                                        ...(state && { state }),
                                    }))}
                                    required
                                />
                            </div>

                            <div style={{ marginBottom: '14px' }}>
                                <label className="cell-label">Contact Phone</label>
                                <input
                                    type="tel"
                                    className="cell-input"
                                    placeholder="+91 98765 43210"
                                    value={pickupForm.contactPhone}
                                    onChange={e => setPickupForm(p => ({ ...p, contactPhone: e.target.value }))}
                                />
                            </div>

                            <div style={{ marginBottom: '18px' }}>
                                <label className="cell-label">Logistics Instructions / Notes</label>
                                <textarea
                                    className="cell-input"
                                    rows={2}
                                    placeholder="Leave with gate security or call on arrival..."
                                    value={pickupForm.notes}
                                    onChange={e => setPickupForm(p => ({ ...p, notes: e.target.value }))}
                                />
                            </div>

                            <div className="modal-actions-footer">
                                <button
                                    type="button"
                                    className="btn-action-edit"
                                    onClick={() => setActivePickupModal(null)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-donate-need"
                                    disabled={submittingPickup}
                                >
                                    {submittingPickup ? 'Sending Pickup Request…' : 'Send Pickup Request to NGO'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ─── MODAL: CAMERA CAPTURE ─── */}
            {cameraOpen && (
                <div className="modal-backdrop" onClick={stopCamera}>
                    <div className="modal-card camera-modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header-row">
                            <h3 className="modal-title">Capture Donation Photo</h3>
                            <button
                                type="button"
                                className="btn-close-modal"
                                onClick={stopCamera}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="camera-preview-frame">
                            <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                className="camera-video"
                            />
                            {!cameraReady && !cameraError && (
                                <div className="camera-placeholder">
                                    <span className="ai-detect-spinner" />
                                    <span>Starting front camera…</span>
                                </div>
                            )}
                            {cameraError && (
                                <div className="camera-placeholder camera-error">
                                    <Icon name="alertCircle" size={22} />
                                    <span>{cameraError}</span>
                                </div>
                            )}
                        </div>

                        <div className="camera-modal-actions">
                            <button
                                type="button"
                                className="btn-modal-cancel"
                                onClick={stopCamera}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="btn-capture-photo"
                                onClick={handleCapturePhoto}
                                disabled={!cameraReady}
                            >
                                <Icon name="camera" size={16} />
                                <span>Take Photo</span>
                            </button>
                        </div>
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

            {/* ─── MODAL: EDIT DONATION ─── */}
            {editingDonation && (
                <div className="modal-backdrop">
                    <div className="modal-card donate-fulfill-modal">
                        <div className="modal-header-row">
                            <h3 className="modal-title">Edit Donation: {editingDonation.item_name}</h3>
                            <button
                                type="button"
                                className="btn-close-modal"
                                onClick={() => setEditingDonation(null)}
                            >
                                ✕
                            </button>
                        </div>
                        <form onSubmit={handleSaveEdit}>
                            <div style={{ marginBottom: '14px' }}>
                                <label className="cell-label">Available Quantity</label>
                                <input
                                    type="number"
                                    min="0"
                                    className="cell-input"
                                    value={editingDonation.available_qty}
                                    onChange={e => setEditingDonation({ ...editingDonation, available_qty: e.target.value })}
                                    required
                                />
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label className="cell-label">Status</label>
                                <select
                                    className="cell-select"
                                    value={editingDonation.status}
                                    onChange={e => setEditingDonation({ ...editingDonation, status: e.target.value })}
                                >
                                    <option value="Available">Available</option>
                                    <option value="Partially Matched">Partially Matched</option>
                                    <option value="Fully Matched">Fully Matched</option>
                                </select>
                            </div>
                            <div className="modal-actions-footer">
                                <button
                                    type="button"
                                    className="btn-action-edit"
                                    onClick={() => setEditingDonation(null)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-donate-need"
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
