import { useState, useEffect, useRef } from 'react';

import { Link } from 'react-router-dom';

import ThemeToggle from './ThemeToggle';

import { useTheme } from '../context/ThemeContext';



export function Icon({ name, size = 18 }) {

    const common = {

        width: size,

        height: size,

        viewBox: '0 0 24 24',

        fill: 'none',

        stroke: 'currentColor',

        strokeWidth: 1.8,

        strokeLinecap: 'round',

        strokeLinejoin: 'round',

        'aria-hidden': true,

    };



    const paths = {

        heart: <path d="M19.5 12.6 12 20l-7.5-7.4A4.5 4.5 0 1 1 12 6.1a4.5 4.5 0 1 1 7.5 6.5Z" />,

        spark: (

            <>

                <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />

                <path d="M6.2 6.2l2.1 2.1M15.7 15.7l2.1 2.1M17.8 6.2l-2.1 2.1M8.3 15.7l-2.1 2.1" />

            </>

        ),

        arrow: <path d="M5 12h14M13 6l6 6-6 6" />,

        home: <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5Z" />,

        mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,

        lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,

        user: <><circle cx="12" cy="8" r="3.2" /><path d="M5 19.2a7 7 0 0 1 14 0" /></>,

        phone: <path d="M7 3.5h3.2l1.2 3-2 1.4a12 12 0 0 0 6.7 6.7l1.4-2 3 1.2V17a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 5.5 8.6 1.5 1.5 0 0 1 7 3.5Z" />,

        pin: <><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.2" /></>,

        city: <path d="M4 20V8l6-3 6 3v12M10 20v-6h4v6M16 20V10h4v10H4" />,

        map: <path d="m9 4 6 2 5-2v16l-5 2-6-2-5 2V6l5-2Z" />,

        post: <path d="M4 7h16v12H4zM8 7V5h8v2M12 11v5M9.5 13.5h5" />,

        building: <path d="M4 20h16M6 20V6h8v14M14 10h4v10M9 9h2M9 13h2M9 17h2" />,

        file: <><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /></>,

        globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></>,

        shield: <path d="M12 3 5 6v6c0 5 3.2 7.6 7 9 3.8-1.4 7-4 7-9V6l-7-3Z" />,

        key: <><circle cx="8" cy="15" r="4" /><path d="M11.5 13.5 20 5l2 2-3 1-1 3-3-1" /></>,

        eye: <><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="2.6" /></>,

        eyeOff: <><path d="m4 4 16 16M10 10a3 3 0 0 0 4.2 4.2M9.9 5.2A11 11 0 0 1 12 5c6.2 0 10 7 10 7a18 18 0 0 1-4.2 5.1M6.1 6.7C3.6 8.5 2 12 2 12s3.8 7 10 7c1.4 0 2.7-.3 3.8-.8" /></>,

        check: <path d="M5 12.5 9.5 17 19 7.5" />,

        logout: <><path d="M10 17H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4" /><path d="m15 16 4-4-4-4M19 12H10" /></>,

        leaf: <path d="M5 19C14 19 19 12 19 5 12 5 5 10 5 19Z" />,

        bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />,

        users: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.4" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14 19a4.4 4.4 0 0 1 6.5-3.8" /></>,

        chart: <path d="M4 19V5M4 19h16M8 16v-4M12 16V8M16 16v-7" />,

        gift: <><rect x="3" y="10" width="18" height="10" rx="1.5" /><path d="M12 6v14M3 10h18M12 6c0-2 1.5-3.5 3.5-3.5S19 4 19 6h-7Zm0 0c0-2-1.5-3.5-3.5-3.5S5 4 5 6h7Z" /></>,

        warn: <path d="M12 3 2.5 20h19L12 3Zm0 6v5M12 17.5h.01" />,



        camera: <><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></>,



        trash: <><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" /></>,



        mic: <><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></>,



        plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,



        bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>,



        link: <><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></>,

        grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></>,

        calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,

        clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,

        search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,

        filter: <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />,

        moon: <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />,

        plusCircle: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></>,

        checkCircle: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></>,

        alertCircle: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></>,

        box: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></>,

        package: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></>,

        handshake: <path d="m11 17 2 2a1 1 0 0 0 1.4 0l4.3-4.3a1 1 0 0 0 0-1.4l-2-2M18 10l3.5-3.5a1.5 1.5 0 0 0-2.1-2.1L15.9 7.9M7 13l-4 4a2 2 0 0 0 2.8 2.8L9.5 16M2.5 11.5l3.5-3.5a1.5 1.5 0 0 1 2.1 0l7.8 7.8" />,

    };



    return <svg {...common}>{paths[name]}</svg>;

}



export function LogoMark({ size = 36 }) {

    return (

        <span className="brand-icon" style={{ width: size, height: size }}>

            <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none" aria-hidden>

                <path

                    d="M19.4 12.5 12 20l-7.4-7.5A4.6 4.6 0 1 1 12 6a4.6 4.6 0 1 1 7.4 6.5Z"

                    fill="white"

                />

            </svg>

        </span>

    );

}



export function Brand({ to = '/', compact = false }) {

    return (

        <Link to={to} className="brand">

            <LogoMark />

            {!compact && <span className="brand-name">Smart Donation Platform</span>}

        </Link>

    );

}



/* ─── Reactive Ambient SaaS Background ─── */

export function AuthBackground({ subtle = false }) {

    const canvasRef = useRef(null);

    const { theme } = useTheme();



    useEffect(() => {

        const canvas = canvasRef.current;

        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        let animId;

        let W, H;

        const isLight = theme === 'light';

        const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;



        const PARTICLE_COUNT = subtle ? 0 : 28;

        const particles = [];



        function resize() {

            W = canvas.width = window.innerWidth;

            H = canvas.height = window.innerHeight;

            buildParticles();

        }



        function rand(a, b) { return Math.random() * (b - a) + a; }



        function buildParticles() {

            particles.length = 0;

            for (let i = 0; i < PARTICLE_COUNT; i++) {

                const layer = Math.floor(rand(0, 3));

                particles.push({

                    x: rand(0, W),

                    y: rand(0, H),

                    r: rand(0.6, 1.5) * (1 + layer * 0.35),

                    vx: rand(-0.06, 0.06),

                    vy: rand(-0.05, 0.05),

                    alpha: isLight ? rand(0.06, 0.16) : rand(0.12, 0.38),

                    pulse: rand(0, Math.PI * 2),

                    pulseSpeed: rand(0.004, 0.01),

                    layer,

                    hue: (() => { const r = Math.random(); return r > 0.65 ? 236 : r > 0.12 ? 158 : 42; })(),

                    sat: rand(48, 72),

                });

            }

        }



        let t = 0;



        function drawAurora() {

            const scaleFactor = subtle ? 0.55 : 1;

            if (isLight) {

                const blobs = [

                    { cx: W * 0.12, cy: H * 0.10, rx: W * 0.46, ry: H * 0.34, hue: 156, a: 0.16 * scaleFactor },

                    { cx: W * 0.88, cy: H * 0.84, rx: W * 0.44, ry: H * 0.34, hue: 224, a: 0.12 * scaleFactor },

                    { cx: W * 0.80, cy: H * 0.14, rx: W * 0.28, ry: H * 0.22, hue: 174, a: 0.10 * scaleFactor },

                ];

                blobs.forEach((b, i) => {

                    const dx = prefersReduced ? 0 : Math.sin(t * 0.0005 + i * 1.4) * W * 0.025;

                    const dy = prefersReduced ? 0 : Math.cos(t * 0.0004 + i * 0.9) * H * 0.02;

                    const grad = ctx.createRadialGradient(

                        b.cx + dx, b.cy + dy, 0,

                        b.cx + dx, b.cy + dy, Math.max(b.rx, b.ry)

                    );

                    grad.addColorStop(0, `hsla(${b.hue},65%,76%,${b.a})`);

                    grad.addColorStop(0.55, `hsla(${b.hue},55%,84%,${b.a * 0.35})`);

                    grad.addColorStop(1, `hsla(${b.hue},45%,94%,0)`);

                    ctx.save();

                    ctx.scale(1, b.ry / b.rx);

                    ctx.beginPath();

                    ctx.arc(b.cx + dx, (b.cy + dy) * (b.rx / b.ry), b.rx, 0, Math.PI * 2);

                    ctx.fillStyle = grad;

                    ctx.fill();

                    ctx.restore();

                });

            } else {

                const blobs = [

                    { cx: W * 0.14, cy: H * 0.12, rx: W * 0.46, ry: H * 0.34, hue: 158, a: 0.14 * scaleFactor },

                    { cx: W * 0.86, cy: H * 0.82, rx: W * 0.44, ry: H * 0.34, hue: 236, a: 0.12 * scaleFactor },

                    { cx: W * 0.78, cy: H * 0.14, rx: W * 0.26, ry: H * 0.20, hue: 192, a: 0.07 * scaleFactor },

                ];

                blobs.forEach((b, i) => {

                    const dx = prefersReduced ? 0 : Math.sin(t * 0.0005 + i * 1.4) * W * 0.03;

                    const dy = prefersReduced ? 0 : Math.cos(t * 0.0004 + i * 0.9) * H * 0.025;

                    const grad = ctx.createRadialGradient(

                        b.cx + dx, b.cy + dy, 0,

                        b.cx + dx, b.cy + dy, Math.max(b.rx, b.ry)

                    );

                    grad.addColorStop(0, `hsla(${b.hue},68%,48%,${b.a})`);

                    grad.addColorStop(0.55, `hsla(${b.hue},58%,36%,${b.a * 0.38})`);

                    grad.addColorStop(1, `hsla(${b.hue},50%,24%,0)`);

                    ctx.save();

                    ctx.scale(1, b.ry / b.rx);

                    ctx.beginPath();

                    ctx.arc(b.cx + dx, (b.cy + dy) * (b.rx / b.ry), b.rx, 0, Math.PI * 2);

                    ctx.fillStyle = grad;

                    ctx.fill();

                    ctx.restore();

                });

            }

        }



        function drawGrid() {

            const step = 52;

            ctx.strokeStyle = isLight

                ? 'rgba(15, 23, 42, 0.028)'

                : 'rgba(148, 163, 184, 0.028)';

            ctx.lineWidth = 0.75;

            ctx.beginPath();

            for (let x = 0; x < W; x += step) {

                ctx.moveTo(x, 0); ctx.lineTo(x, H);

            }

            for (let y = 0; y < H; y += step) {

                ctx.moveTo(0, y); ctx.lineTo(W, y);

            }

            ctx.stroke();

        }



        function drawParticles() {

            particles.forEach(p => {

                p.pulse += p.pulseSpeed;

                const pulsedAlpha = p.alpha * (0.7 + 0.3 * Math.sin(p.pulse));

                const pulsedR = p.r * (0.9 + 0.12 * Math.sin(p.pulse * 0.7));

                if (!prefersReduced) {

                    p.x += p.vx;

                    p.y += p.vy;

                    if (p.x < 0) p.x += W;

                    if (p.x > W) p.x -= W;

                    if (p.y < 0) p.y += H;

                    if (p.y > H) p.y -= H;

                }

                ctx.beginPath();

                ctx.arc(p.x, p.y, pulsedR, 0, Math.PI * 2);

                const lum = isLight ? 52 : 78;

                ctx.fillStyle = `hsla(${p.hue},${p.sat}%,${lum}%,${pulsedAlpha})`;

                ctx.fill();

            });

        }



        function draw(ts) {

            t = ts;

            ctx.clearRect(0, 0, W, H);

            if (isLight) {

                const base = ctx.createLinearGradient(0, 0, W, H);

                base.addColorStop(0, '#f4faf7');

                base.addColorStop(0.55, '#f6f8fc');

                base.addColorStop(1, '#f8fafc');

                ctx.fillStyle = base;

            } else {

                const deep = ctx.createLinearGradient(0, 0, W, H);

                deep.addColorStop(0, '#070b14');

                deep.addColorStop(0.5, '#09101d');

                deep.addColorStop(1, '#0b0f1c');

                ctx.fillStyle = deep;

            }

            ctx.fillRect(0, 0, W, H);

            drawGrid();

            drawAurora();

            if (PARTICLE_COUNT > 0) drawParticles();

            if (!subtle && !prefersReduced) {

                animId = requestAnimationFrame(draw);

            }

        }



        resize();

        const handleResize = () => {

            resize();

            if (subtle || prefersReduced) draw(0);

        };

        window.addEventListener('resize', handleResize);

        if (subtle || prefersReduced) {

            draw(0);

        } else {

            animId = requestAnimationFrame(draw);

        }



        return () => {

            if (animId) cancelAnimationFrame(animId);

            window.removeEventListener('resize', handleResize);

        };

    }, [theme, subtle]);



    return <canvas ref={canvasRef} className="bg-canvas" />;

}



export function InputField({

    label, id, type = 'text', icon, placeholder,

    value, onChange, error, required = false, className = '',

    as: Tag = 'input', rows,

}) {

    const [showPw, setShowPw] = useState(false);

    const isPassword = type === 'password';

    const inputType = isPassword ? (showPw ? 'text' : 'password') : type;



    return (

        <div className={`form-group ${className}`}>

            {label && <label className="field-label" htmlFor={id}>{label}</label>}

            <div className="input-wrap">

                {icon && <span className="input-icon"><Icon name={icon} size={16} /></span>}

                {Tag === 'textarea' ? (

                    <textarea id={id} className={`field-input${icon ? '' : ' no-icon'}`}

                        placeholder={placeholder} value={value} onChange={onChange}

                        required={required} rows={rows || 3} />

                ) : (

                    <input id={id} type={inputType}

                        className={`field-input${icon ? '' : ' no-icon'}`}

                        placeholder={placeholder} value={value} onChange={onChange}

                        required={required} />

                )}

                {isPassword && (

                    <button type="button" className="pw-toggle"

                        onClick={() => setShowPw(v => !v)} aria-label="Toggle password">

                        <Icon name={showPw ? 'eyeOff' : 'eye'} size={16} />

                    </button>

                )}

            </div>

            {error && <p className="field-error">{error}</p>}

        </div>

    );

}



export function Alert({ children, tone = 'error' }) {

    if (!children) return null;

    return (

        <div className={`alert alert-${tone}`} role="alert">

            <Icon name={tone === 'warn' ? 'warn' : 'shield'} size={16} />

            <span>{children}</span>

        </div>

    );

}



const PW_RULES = [

    { key: 'length', label: 'At least 8 characters', test: p => p.length >= 8 },

    { key: 'upper', label: 'One uppercase letter (A–Z)', test: p => /[A-Z]/.test(p) },

    { key: 'lower', label: 'One lowercase letter (a–z)', test: p => /[a-z]/.test(p) },

    { key: 'digit', label: 'One number (0–9)', test: p => /[0-9]/.test(p) },

    { key: 'symbol', label: 'One symbol (!@#$…)', test: p => /[^A-Za-z0-9]/.test(p) },

];



export function checkPassword(password) {

    return PW_RULES.every(r => r.test(password));

}



export function PasswordStrengthMeter({ password }) {

    if (!password) return null;

    const passed = PW_RULES.filter(r => r.test(password)).length;

    const pct = (passed / PW_RULES.length) * 100;

    const color = passed <= 1 ? '#ef4444' : passed <= 2 ? '#f97316' : passed <= 3 ? '#eab308' : passed === 4 ? '#84cc16' : '#22c55e';

    const label = passed <= 1 ? 'Weak' : passed <= 2 ? 'Fair' : passed <= 3 ? 'Okay' : passed === 4 ? 'Good' : 'Strong';



    return (

        <div className="pw-strength" style={{ marginTop: 8 }}>

            <div className="pw-strength-bar-track">

                <div className="pw-strength-bar-fill" style={{ width: `${pct}%`, background: color }} />

            </div>

            <p className="pw-strength-label" style={{ color }}>{label}</p>

            <ul className="pw-rules-list">

                {PW_RULES.map(r => {

                    const ok = r.test(password);

                    return (

                        <li key={r.key} className={`pw-rule ${ok ? 'pw-rule-ok' : 'pw-rule-fail'}`}>

                            <span className="pw-rule-dot">{ok ? '✓' : '✗'}</span>

                            {r.label}

                        </li>

                    );

                })}

            </ul>

        </div>

    );

}



const VISUALS = {

    donor: {

        kicker: 'For donors',

        title: 'Give with confidence, not guesswork.',

        body: 'AI matches your intent to verified causes, then shows the impact your contribution actually created.',

        points: ['Verified NGOs only', 'Live impact tracking', 'Transparent fund flow'],

    },

    ngo: {

        kicker: 'For organisations',

        title: 'Reach people who care about your cause.',

        body: 'Get discovered by matched donors, share proof of work, and receive support without the usual noise.',

        points: ['AI-matched donor reach', 'Simple verification', 'Clear reporting tools'],

    },

    admin: {

        kicker: 'Platform control',

        title: 'Keep every donation trustworthy.',

        body: 'Review organisations, monitor activity, and protect the integrity of the Smart Donation Platform network.',

        points: ['Registration review', 'Activity oversight', 'Secure access only'],

    },

};



export function AuthLayout({

    role = 'donor',

    wide = false,

    badge,

    title,

    subtitle,

    children,

    footer,

    notice,

}) {

    const visual = VISUALS[role] ?? VISUALS.donor;



    return (

        <>

            <AuthBackground />

            <div className="auth-wrapper">

                <div className={`auth-shell theme-${role}${wide ? ' is-wide' : ''}`}>

                    <aside className="auth-visual">

                        <Brand />

                        <div className="auth-visual-copy">

                            <p className="auth-kicker">{visual.kicker}</p>

                            <h2>{visual.title}</h2>

                            <p>{visual.body}</p>

                            <ul className="auth-points">

                                {visual.points.map(item => (

                                    <li key={item}>

                                        <span className="auth-check"><Icon name="check" size={13} /></span>

                                        {item}

                                    </li>

                                ))}

                            </ul>

                        </div>

                        <p className="auth-visual-foot">Trusted, verified, AI-assisted giving.</p>

                    </aside>



                    <section className="auth-card">

                        <div className="auth-card-top">

                            <Brand />

                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>

                                <ThemeToggle />

                                <Link to="/" className="back-link">

                                    <Icon name="home" size={14} /> Home

                                </Link>

                            </div>

                        </div>

                        <div className="auth-card-body">

                            <Link to="/" className="back-link back-link-inline">

                                <Icon name="home" size={14} /> Back to home

                            </Link>

                            <div className={`role-badge ${role}`}>{badge}</div>

                            <h1 className="auth-title">{title}</h1>

                            <p className="auth-subtitle">{subtitle}</p>

                            {notice}

                            {children}

                            {footer}

                        </div>

                    </section>

                </div>

            </div>

        </>

    );

}



export function AuthCard({ children, wide = false, topRight }) {

    return (

        <div className={`auth-card${wide ? ' auth-card-wide' : ''}`}>

            <div className="auth-card-top">

                <Brand />

                {topRight}

            </div>

            <div className="auth-card-body">{children}</div>

        </div>

    );

}

