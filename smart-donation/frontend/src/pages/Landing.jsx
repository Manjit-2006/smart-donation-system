import { Link } from 'react-router-dom';
import { AuthBackground, Brand, Icon } from '../components/FormComponents';
import ThemeToggle from '../components/ThemeToggle';

const stats = [
    { n: '12,400+', l: 'Donors registered' },
    { n: '340+', l: 'Verified NGOs' },
    { n: '₹4.2 Cr', l: 'Donations processed' },
    { n: '98%', l: 'Impact verified' },
];

const features = [
    { icon: 'spark', title: 'AI matching', copy: 'Recommendations connect donors with causes that fit intent, location, and urgency — not just the loudest campaign.' },
    { icon: 'shield', title: 'Verified organisations', copy: 'NGOs are reviewed before they appear on the platform, so every rupee has a trusted destination.' },
    { icon: 'chart', title: 'Transparent impact', copy: 'Track where support goes and see outcomes clearly, instead of donating into a black box.' },
];



export default function Landing() {
    return (
        <>
            <AuthBackground />
            <div className="landing-page">
                <nav className="site-nav">
                    <Brand />
                    <div className="nav-links">
                        <a href="#portals">Portals</a>
                        <Link to="/donor/login">Sign in</Link>
                        <ThemeToggle />
                        <Link to="/admin/login" className="nav-admin">
                            <Icon name="shield" size={14} />
                            Admin
                        </Link>
                        <Link to="/donor/signup" className="nav-cta">
                            Get started <Icon name="arrow" size={14} />
                        </Link>
                    </div>
                </nav>

                <section className="hero">
                    <div>

                        <h1 className="landing-title">
                            Give with
                            <span>clarity and heart</span>
                        </h1>
                        <p className="landing-tagline">
                            Connecting compassionate donors with verified NGOs —
                            transparent, AI-matched, and designed so every contribution can be trusted.
                        </p>
                        <div className="hero-actions">
                            <Link to="/donor/signup" className="btn-hero primary">
                                Start giving <Icon name="arrow" size={16} />
                            </Link>
                            <Link to="/ngo/signup" className="btn-hero ghost">Register an NGO</Link>
                        </div>
                        <div className="stats-row">
                            {stats.map(s => (
                                <div className="stat-item" key={s.l}>
                                    <div className="stat-number">{s.n}</div>
                                    <div className="stat-label">{s.l}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="hero-panel">
                        <div className="hero-orb one" />
                        <div className="hero-orb two" />
                        <div className="hero-float">
                            <article className="float-card">
                                <p className="float-kicker">Live match</p>
                                <h3 className="float-title">Education kits · Pune</h3>
                                <p className="float-copy">A verified NGO needs 120 learning kits this week. AI ranked this cause 94% aligned with your giving history.</p>
                                <div className="progress"><span /></div>
                            </article>
                            <article className="float-card shift">
                                <p className="float-kicker">Verified</p>
                                <h3 className="float-title">Hope Shelter is live</h3>
                                <p className="float-copy">Registration reviewed. Donors can now discover this organisation with full transparency.</p>
                            </article>
                            <article className="float-card low">
                                <p className="float-kicker">Impact</p>
                                <h3 className="float-title">₹18,400 reached families</h3>
                                <p className="float-copy">Your last contribution covered meals for 46 people. Proof uploaded by the organisation.</p>
                            </article>
                        </div>
                    </div>
                </section>

                <section className="section" id="features">
                    <div className="section-head">
                        <p className="section-kicker">Why Smart Donation Platform</p>
                        <h2 className="section-title">Designed for trust, not just transactions.</h2>
                        <p className="section-copy">A quieter, more considered way to give — with intelligence in the matching and honesty in the reporting.</p>
                    </div>
                    <div className="feature-grid">
                        {features.map(f => (
                            <article className="feature-card" key={f.title}>
                                <div className="feature-icon"><Icon name={f.icon} size={20} /></div>
                                <h3>{f.title}</h3>
                                <p>{f.copy}</p>
                            </article>
                        ))}
                    </div>
                </section>


                <section className="section" id="portals">
                    <div className="section-head">
                        <p className="section-kicker">Choose a portal</p>
                        <h2 className="section-title">Everyone has a place in the network.</h2>
                    </div>
                    <div className="role-cards">
                        <div className="role-card donor">
                            <div className="role-card-icon"><Icon name="heart" size={24} /></div>
                            <h2 className="role-card-title">Donor</h2>
                            <p className="role-card-desc">
                                Make a difference, follow your contributions, and see real-world impact powered by AI recommendations.
                            </p>
                            <div className="role-card-actions">
                                <Link to="/donor/login" className="btn-small btn-small-outline donor">Sign in</Link>
                                <Link to="/donor/signup" className="btn-small btn-small-fill donor">Get started</Link>
                            </div>
                        </div>

                        <div className="role-card ngo">
                            <div className="role-card-icon"><Icon name="building" size={22} /></div>
                            <h2 className="role-card-title">NGO / Organisation</h2>
                            <p className="role-card-desc">
                                Register your cause, get verified, and receive transparent, AI-matched donations without the usual friction.
                            </p>
                            <div className="role-card-actions">
                                <Link to="/ngo/login" className="btn-small btn-small-outline ngo">Sign in</Link>
                                <Link to="/ngo/signup" className="btn-small btn-small-fill ngo">Register</Link>
                            </div>
                        </div>

                    </div>
                </section>

                <footer className="site-footer">
                    <span>© 2026 Smart Donation Platform</span>
                    <span>Built for a more transparent way to give.</span>
                </footer>
            </div>
        </>
    );
}