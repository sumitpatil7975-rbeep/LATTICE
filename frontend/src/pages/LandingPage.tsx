import { useMemo, useState } from 'react'
import type { Issue, Page, Role } from '../types'
import { Icon } from '../components/Icon'
import { MapView } from '../components/MapView'

interface LandingPageProps {
  issues: Issue[]
  onNavigate: (targetPage: Page, targetRole?: Role) => void
}

export function LandingPage({ issues, onNavigate }: LandingPageProps) {
  const [activeFilter, setActiveFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved'>('all')

  const filteredIssues = useMemo(() => {
    if (activeFilter === 'all') return issues
    return issues.filter((i) => i.status === activeFilter)
  }, [issues, activeFilter])

  const openCount = useMemo(() => issues.filter((i) => i.status === 'open').length, [issues])
  const inProgressCount = useMemo(() => issues.filter((i) => i.status === 'in_progress').length, [issues])
  const resolvedCount = useMemo(() => issues.filter((i) => i.status === 'resolved').length, [issues])

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="public-landing">
      {/* 1. Public Top Navigation Bar */}
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <a className="brand" href="#home" onClick={(e) => { e.preventDefault(); scrollToSection('home') }}>
            <span className="brand-mark">
              <span></span><span></span><span></span>
            </span>
            <span>
              LATTICE
              <small>COMMUNITY ROAD RESPONSE</small>
            </span>
          </a>

          <nav className="landing-menu" aria-label="Website sections">
            <button type="button" onClick={() => scrollToSection('home')}>Overview</button>
            <button type="button" onClick={() => scrollToSection('live-map')}>Live Map</button>
            <button type="button" onClick={() => scrollToSection('how-it-works')}>How It Works</button>
            <button type="button" onClick={() => scrollToSection('ai-detection')}>AI Vision</button>
            <button type="button" onClick={() => scrollToSection('stakeholders')}>Ecosystem</button>
            <button type="button" onClick={() => scrollToSection('impact')}>Societal Impact</button>
          </nav>

          <div className="landing-actions">
            <button
              type="button"
              className="text-button portal-link"
              onClick={() => onNavigate('overview', 'citizen')}
            >
              Enter Workspace →
            </button>
            <button
              type="button"
              className="primary-button cta-button"
              onClick={() => onNavigate('report', 'citizen')}
            >
              <Icon name="plus" size={15} />
              Report Hazard
            </button>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section id="home" className="landing-hero">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <span className="sparkle">✳</span>
            <span>AI-ASSISTED CIVIC ROAD INFRASTRUCTURE PLATFORM</span>
          </div>
          <h1 className="hero-title">
            Safer streets start with <span className="highlight-text">seeing</span> and acting together.
          </h1>
          <p className="hero-description">
            LATTICE bridges citizens, municipal authorities, and community NGOs through transparent,
            AI-validated road damage reporting. Report potholes in seconds, track repairs with
            photographic proof, and hold civic infrastructure accountable.
          </p>

          <div className="hero-cta-group">
            <button
              type="button"
              className="primary-button hero-cta"
              onClick={() => onNavigate('report', 'citizen')}
            >
              <Icon name="plus" size={17} />
              Report a Road Hazard
            </button>
            <button
              type="button"
              className="secondary-button hero-secondary"
              onClick={() => scrollToSection('live-map')}
            >
              <Icon name="pin" size={16} />
              Explore Live Hazard Map
            </button>
          </div>

          {/* Quick Pillar Badges */}
          <div className="hero-pillars">
            <div className="pillar-item">
              <span className="pillar-val">50m</span>
              <span className="pillar-lbl">Spatial PostGIS duplicate clustering</span>
            </div>
            <div className="pillar-item">
              <span className="pillar-val">YOLOv8</span>
              <span className="pillar-lbl">Advisory computer vision triage</span>
            </div>
            <div className="pillar-item">
              <span className="pillar-val">100%</span>
              <span className="pillar-lbl">Before/after repair verification</span>
            </div>
            <div className="pillar-item">
              <span className="pillar-val">NGO</span>
              <span className="pillar-lbl">Societal action & escalation desk</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Live Public Road Hazard Map */}
      <section id="live-map" className="landing-section map-section">
        <div className="section-header">
          <span className="eyebrow muted">REAL-TIME CIVIC TRANSPARENCY</span>
          <h2>Live Community Road Hazard Map</h2>
          <p>
            Explore verified road hazards reported by citizens across your locality. Every pin represents a
            geotagged civic issue undergoing moderation, municipal repair, or volunteer community assistance.
          </p>
        </div>

        <div className="live-map-controls">
          <div className="map-filter-buttons">
            <button
              type="button"
              className={activeFilter === 'all' ? 'active' : ''}
              onClick={() => setActiveFilter('all')}
            >
              All Hazards ({issues.length})
            </button>
            <button
              type="button"
              className={activeFilter === 'open' ? 'active' : ''}
              onClick={() => setActiveFilter('open')}
            >
              <span className="dot open"></span> Open ({openCount})
            </button>
            <button
              type="button"
              className={activeFilter === 'in_progress' ? 'active' : ''}
              onClick={() => setActiveFilter('in_progress')}
            >
              <span className="dot in_progress"></span> In Progress ({inProgressCount})
            </button>
            <button
              type="button"
              className={activeFilter === 'resolved' ? 'active' : ''}
              onClick={() => setActiveFilter('resolved')}
            >
              <span className="dot resolved"></span> Resolved ({resolvedCount})
            </button>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => onNavigate('report', 'citizen')}
          >
            Submit a hazard at your location →
          </button>
        </div>

        <div className="landing-map-wrapper">
          <MapView issues={filteredIssues} className="landing-map-canvas" regionLabel="Live City Grid" />
        </div>
      </section>

      {/* 4. How It Works: 4-Step Closed Loop */}
      <section id="how-it-works" className="landing-section steps-section">
        <div className="section-header">
          <span className="eyebrow muted">SEAMLESS CIVIC WORKFLOW</span>
          <h2>How LATTICE Resolves Street Damage</h2>
          <p>A closed-loop civic governance platform engineered for speed, accuracy, and mutual accountability.</p>
        </div>

        <div className="steps-grid">
          <div className="step-card">
            <div className="step-badge">01</div>
            <h3>Spot & Report</h3>
            <p>
              Citizens take a photo of a pothole, manhole, or broken pavement. GPS coordinates are automatically
              read, and category is selected in under 30 seconds.
            </p>
          </div>

          <div className="step-card">
            <div className="step-badge">02</div>
            <h3>AI Vision Audit</h3>
            <p>
              YOLOv8 deep learning model parses the photo, classifies the damage severity, and suggests priority to
              assist reviewers with advisory confidence scores.
            </p>
          </div>

          <div className="step-card">
            <div className="step-badge">03</div>
            <h3>Spatial De-duplication</h3>
            <p>
              PostGIS spatial indexing detects if an issue was already reported within 50 meters, clustering multiple
              citizen voices into a single high-priority civic issue.
            </p>
          </div>

          <div className="step-card">
            <div className="step-badge">04</div>
            <h3>Verified Resolution</h3>
            <p>
              Authorities update work orders with mandatory before/after repair photographic proof. Community NGOs can
              claim neglected issues and escalate directly.
            </p>
          </div>
        </div>
      </section>

      {/* 5. AI Computer Vision Section */}
      <section id="ai-detection" className="landing-section ai-section">
        <div className="ai-split-layout">
          <div className="ai-text-column">
            <span className="eyebrow muted">INTELLIGENT HAZARD TRIAGE</span>
            <h2>Advisory AI Computer Vision (YOLOv8 ONNX)</h2>
            <p>
              Instead of placing an impossible burden on human reviewers, LATTICE utilizes an embedded edge-optimized
              ONNX model trained on road damage datasets.
            </p>
            <ul className="ai-feature-list">
              <li>
                <strong>Multi-Class Road Damage Detection:</strong> Recognizes potholes, longitudinal cracks,
                alligator cracking, transverse fractures, and road cavities.
              </li>
              <li>
                <strong>Automated Severity Estimator:</strong> Estimates risk level based on damage depth and carriageway
                hazard risk.
              </li>
              <li>
                <strong>Reviewer Advisory Guard:</strong> AI suggestions are purely advisory, ensuring human
                accountability while accelerating triage by over 70%.
              </li>
            </ul>
          </div>
          <div className="ai-demo-column">
            <div className="ai-demo-card">
              <div className="ai-demo-tag">AI INFERENCE AUDIT PREVIEW</div>
              <div className="ai-metric-row">
                <div>
                  <span className="lbl">Model Architecture</span>
                  <strong>YOLOv8 ONNX Quantized</strong>
                </div>
                <div>
                  <span className="lbl">Mean Confidence</span>
                  <strong>92.4% Detection</strong>
                </div>
              </div>
              <div className="ai-detection-box">
                <span className="box-label">pothole: 94% [severe]</span>
              </div>
              <p className="ai-demo-note">
                Detected road cavity with high puncture risk for two-wheelers. Prioritized for municipal asphalt patching.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Multi-Stakeholder Ecosystem */}
      <section id="stakeholders" className="landing-section ecosystem-section">
        <div className="section-header">
          <span className="eyebrow muted">MULTI-STAKEHOLDER GOVERNANCE</span>
          <h2>Tailored Desks for Every Civic Role</h2>
          <p>
            LATTICE provides dedicated interfaces for each stakeholder group. Click any desk to open it directly:
          </p>
        </div>

        <div className="stakeholder-grid">
          <div className="role-card">
            <div className="role-icon-wrap citizen">
              <Icon name="plus" size={24} />
            </div>
            <h3>Citizens</h3>
            <p>
              Report hazards on the go with zero red tape. Track every stage of your report and get notified when your
              pothole is fixed with photo evidence.
            </p>
            <button
              type="button"
              className="text-button"
              onClick={() => onNavigate('report', 'citizen')}
            >
              Open Citizen Desk →
            </button>
          </div>

          <div className="role-card">
            <div className="role-icon-wrap reviewer">
              <Icon name="check" size={24} />
            </div>
            <h3>Reviewers</h3>
            <p>
              Moderate incoming submissions with AI-suggested categories and instant 50m spatial duplicate matching to
              keep city maps clean and accurate.
            </p>
            <button
              type="button"
              className="text-button"
              onClick={() => onNavigate('review', 'reviewer')}
            >
              Open Reviewer Queue →
            </button>
          </div>

          <div className="role-card">
            <div className="role-icon-wrap authority">
              <Icon name="pin" size={24} />
            </div>
            <h3>Municipal Authorities</h3>
            <p>
              Manage public works queues, update status workflows (Open → In Progress → Resolved), and upload mandatory
              before/after repair verification photos.
            </p>
            <button
              type="button"
              className="text-button"
              onClick={() => onNavigate('authority-desk', 'authority')}
            >
              Open Authority Desk →
            </button>
          </div>

          <div className="role-card">
            <div className="role-icon-wrap ngo">
              <Icon name="grid" size={24} />
            </div>
            <h3>NGOs & Volunteers</h3>
            <p>
              Claim unattended road hazards, organize community road-safety interventions, log societal activities, and
              escalate persistent hazards to authorities.
            </p>
            <button
              type="button"
              className="text-button"
              onClick={() => onNavigate('volunteer', 'ngo')}
            >
              Open Volunteer Desk →
            </button>
          </div>
        </div>
      </section>

      {/* 7. Societal Impact Statement */}
      <section id="impact" className="landing-section impact-section">
        <div className="impact-box">
          <span className="eyebrow muted">SOCIETAL PROJECT MISSION</span>
          <h2>Turning Civic Invisibility Into Community Action</h2>
          <p>
            Over 30% of urban traffic accidents and two-wheeler fatalities in developing regions are directly linked to
            unrepaired potholes and unmapped road fractures. LATTICE is built on the premise that when communities have
            an accessible tool to document hazards and authorities are held accountable with public before/after photo
            proof, safer journeys become a shared reality.
          </p>
          <div className="impact-cta">
            <button
              type="button"
              className="primary-button cta-large"
              onClick={() => onNavigate('overview', 'citizen')}
            >
              Enter LATTICE Platform →
            </button>
          </div>
        </div>
      </section>

      {/* 8. Footer */}
      <footer className="landing-footer">
        <div className="footer-inner">
          <div className="footer-col-main">
            <div className="brand footer-brand">
              <span className="brand-mark">
                <span></span><span></span><span></span>
              </span>
              <span>
                LATTICE
                <small>COMMUNITY ROAD INFRASTRUCTURE</small>
              </span>
            </div>
            <p className="footer-desc">
              AI-Assisted Road Damage Reporting and Societal Response Platform. Built with React, FastAPI, Supabase
              PostGIS, and YOLOv8 computer vision.
            </p>
          </div>

          <div className="footer-col">
            <h4>Quick Desks</h4>
            <ul>
              <li><button type="button" onClick={() => onNavigate('report', 'citizen')}>Report a Hazard</button></li>
              <li><button type="button" onClick={() => onNavigate('review', 'reviewer')}>Reviewer Queue</button></li>
              <li><button type="button" onClick={() => onNavigate('authority-desk', 'authority')}>Authority Desk</button></li>
              <li><button type="button" onClick={() => onNavigate('volunteer', 'ngo')}>NGO Desk</button></li>
              <li><button type="button" onClick={() => onNavigate('users', 'admin')}>Admin Console</button></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Technologies</h4>
            <ul>
              <li>React 19 & TypeScript</li>
              <li>Leaflet Interactive Mapping</li>
              <li>Supabase PostGIS 3.3.7</li>
              <li>YOLOv8 Deep Learning</li>
              <li>FastAPI Async Engine</li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 LATTICE Community Infrastructure. Open Academic & Societal Project.</span>
          <span>Every street has a story. Make it safer.</span>
        </div>
      </footer>
    </div>
  )
}
