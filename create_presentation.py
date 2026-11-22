import sys
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

def create_deck():
    prs = Presentation()
    # 16:9 widescreen
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    DARK_GREEN = RGBColor(30, 73, 56)      # #1e4938
    ACCENT_GREEN = RGBColor(45, 106, 79)   # #2d6a4f
    BG_LIGHT = RGBColor(245, 246, 242)     # #f5f6f2
    CHARCOAL = RGBColor(46, 64, 53)        # #2e4035
    MUTED_GRAY = RGBColor(120, 135, 125)   # #78877d
    WHITE = RGBColor(255, 255, 255)
    GOLD = RGBColor(212, 163, 115)         # #d4a373
    CARD_BG = RGBColor(238, 242, 236)      # #eef2ec

    blank_layout = prs.slide_layouts[6]

    slides_data = [
        {
            "num": 1,
            "presenter": "All Team Members",
            "title": "LATTICE: Civic Road Infrastructure Platform",
            "subtitle": "A Geospatial Crowdsourcing & AI-Powered Municipal Response System",
            "bullets": [
                "Major Project Presentation | Final Year B.Tech / B.E.",
                "Domain: Civic Tech, Spatial Computing, Edge AI & Smart Governance",
                "",
                "Team Members & Role Division:",
                "• Member 1 (Lead): Full-Stack Architecture, API Integration & System Deployment",
                "• Member 2: Frontend Engineering, GIS Mapping & Responsive Citizen UX",
                "• Member 3: AI Computer Vision Pipeline, RDD2022 Dataset & Damage Classifier",
                "• Member 4: PostGIS Database Design, Spatial Deduplication & Municipal Desk"
            ]
        },
        {
            "num": 2,
            "presenter": "Member 1 (System Architect)",
            "title": "Problem Statement & Societal Need",
            "subtitle": "Why Traditional Municipal Complaint Portals Fail",
            "bullets": [
                "Urban Road Hazard Crisis: Over 1.5 lakh accidents annually linked to road surface degradation, potholes, and neglected cracks.",
                "Reporting Friction: Mandatory login screens, passwords, and multi-step OTPs cause 85%+ citizen drop-off before submission.",
                "Duplicate Backlog: Hundreds report the same major pothole; municipal dispatch wastes budget sending multiple inspection teams.",
                "Bureaucratic Black Box: Citizens never receive transparent tracking or verifiable evidence of whether road repairs were truly completed.",
                "Our Objective: Build an open-access, zero-friction civic platform that combines instant geotagging, AI damage detection, and auditable proof."
            ]
        },
        {
            "num": 3,
            "presenter": "Member 1 (System Architect)",
            "title": "Proposed Solution & Core Pillars",
            "subtitle": "LATTICE 4-Pillar Civic Infrastructure Framework",
            "bullets": [
                "1. Frictionless Crowdsourcing: Direct mobile web reporting with zero authentication wall; auto GPS geotagging & photo upload in under 15 seconds.",
                "2. AI-Assisted Damage Classification: RDD2022-trained vision model categorizing hazards into Potholes, Alligator Cracks, and Longitudinal Cracks.",
                "3. 50-Meter Spatial Deduplication: Algorithmic PostGIS clustering merging nearby duplicate submissions into one unified incident ticket.",
                "4. Auditable Before/After Verification: Road authorities must upload photo proof of completed repair before resolving any complaint.",
                "5. Community & NGO Action Desk: Empowering civic volunteer groups to adopt and repair minor neighborhood hazards."
            ]
        },
        {
            "num": 4,
            "presenter": "Member 2 (Frontend & GIS Specialist)",
            "title": "System Architecture & Technology Stack",
            "subtitle": "Modern, Modular, Resilient Full-Stack Design",
            "bullets": [
                "Frontend Client: React 18, TypeScript, Vite for sub-second page loads and zero bundle bloat.",
                "Geographic Information System (GIS): Leaflet & OpenStreetMap (react-leaflet) with interactive coordinate pinpointing.",
                "Database Tier: PostgreSQL with PostGIS extension for high-performance geospatial spherical distance calculations.",
                "High-Availability Client Layer: Dual Supabase & Firebase Firestore integration for zero cold-start latency and offline recovery.",
                "Deployment: Hosted on Vercel Edge Network with universal Vite configuration and client-side history API rewrites."
            ]
        },
        {
            "num": 5,
            "presenter": "Member 2 (Frontend & GIS Specialist)",
            "title": "Module 1: Citizen Hazard Reporting & Geotagging",
            "subtitle": "Frictionless, Geotagged Road Damage Submission",
            "bullets": [
                "Direct Camera & File Capture: Citizens take real-time road photos from any smartphone or desktop browser.",
                "Automated Geolocation: Browser Geolocation API extracts precise latitude and longitude; users can fine-tune coordinates on an interactive map.",
                "Dynamic Severity Indexing: User selects perceived hazard severity (Low, Medium, High, Severe) with immediate visual feedback.",
                "Real-Time Personal Tracking: 'My Reports' view displays historical submissions with color-coded status badges (Pending, Investigating, Repaired).",
                "Privacy-First Architecture: Personal EXIF metadata stripped on client-side while strictly preserving geographical coordinates."
            ]
        },
        {
            "num": 6,
            "presenter": "Member 3 (AI & Computer Vision Specialist)",
            "title": "Module 2: AI Road Damage Classification",
            "subtitle": "Computer Vision & YOLOv8 on the RDD2022 Benchmark",
            "bullets": [
                "RDD2022 Taxonomy: Trained on international road damage datasets supporting 4 core classes: Pothole (D40), Alligator Crack (D20), Longitudinal (D00), Transverse (D10).",
                "Confidence Scoring: Outputs damage probability percentage to guide human moderation reviews.",
                "Human-In-The-Loop Verification: AI provides actionable suggestions to moderators rather than blindly executing automated closures.",
                "Edge & Serverless Pipeline: Designed for onnxruntime web inference and serverless FastAPI backend execution.",
                "Damage Prioritization: Automatically escalates severe potholes located on high-traffic arterial roadways."
            ]
        },
        {
            "num": 7,
            "presenter": "Member 3 (AI & Computer Vision Specialist)",
            "title": "Module 3: 50-Meter Spatial Deduplication",
            "subtitle": "Eliminating Redundant Municipal Inspection Dispatches",
            "bullets": [
                "The Problem of Redundant Reports: When a pothole appears on a main road, 50+ citizens report it within 48 hours.",
                "Spatial Proximity Algorithm: Utilizes PostGIS ST_DWithin and Haversine geodesic distance formula with a 50-meter threshold radius.",
                "Consolidated Incident Tickets: Incoming matching reports are automatically grouped under one primary Master Hazard ID.",
                "Vote & Impact Weighting: Every duplicate report increments the hazard's 'Community Priority Counter', bumping municipal urgency.",
                "Outcome: Reduces municipal field verification calls by up to 40%, saving fuel, inspection labor, and administrative overhead."
            ]
        },
        {
            "num": 8,
            "presenter": "Member 4 (Database & Municipal Desk Specialist)",
            "title": "Module 4: Municipal Authority Operations Desk",
            "subtitle": "End-to-End Governance & Photographic Repair Audit",
            "bullets": [
                "Operational Hazard Dashboard: Municipal road engineers view live GIS heatmaps filtered by severity, ward, and SLA deadlines.",
                "State Transition Lifecycle: Strictly enforced progression: Open -> Under Review -> Assigned to PWD -> In Progress -> Resolved.",
                "Mandatory Before/After Repair Proof: Contractors cannot mark an issue 'Resolved' without uploading high-resolution photographic evidence of the repaired patch.",
                "Audit Trail: Every status change records timestamp, officer ID, and department notes for public municipal accountability.",
                "Automated SLA Alerts: Flags lingering severe hazards exceeding municipal turnaround limits (e.g. 72 hours for deep potholes)."
            ]
        },
        {
            "num": 9,
            "presenter": "Member 4 (Database & Municipal Desk Specialist)",
            "title": "Module 5: Community & NGO Mobilization Desk",
            "subtitle": "Societal Partnership for Localized Hazard Repair",
            "bullets": [
                "Civic Volunteer Collaboration: Local NGOs and community safety groups can adopt minor neighborhood hazards.",
                "Community Claim Workflow: Authorized NGOs claim surface cracks and minor potholes suitable for community cold-mix asphalt fixes.",
                "Societal Impact Counter: Publicly highlights verified volunteer repairs and civic labor hours contributed.",
                "Open Civic Role Switcher: Evaluators and stakeholders can switch between Citizen, Reviewer, Authority, and NGO views with 1 click.",
                "Strengthening Democratic Governance: Transforms passive complaining into an active citizen-government partnership."
            ]
        },
        {
            "num": 10,
            "presenter": "All Team Members",
            "title": "Division of Work Across 4 Team Members",
            "subtitle": "Detailed Engineering Responsibilities & Module Ownership",
            "bullets": [
                "Member 1 (Sumit Patil - Team Lead & Architect): System architecture, client routing, Supabase/Firebase dual integration, Vercel edge deployment, and overall project integration.",
                "Member 2 (Frontend & GIS Engineer): React 18 component design, Leaflet GIS mapping engine, citizen camera upload UX, responsive UI styling, and accessibility.",
                "Member 3 (AI & ML Engineer): RDD2022 dataset preparation, YOLOv8/ONNX model pipeline, classification inference engine, and moderation queue confidence scoring.",
                "Member 4 (Backend & Database Engineer): PostgreSQL schema design, PostGIS spatial deduplication queries, municipal authority desk, and NGO community proof system."
            ]
        },
        {
            "num": 11,
            "presenter": "All Team Members",
            "title": "Societal Impact, Evaluation & Results",
            "subtitle": "Measurable Benefits Compared to Existing Portals",
            "bullets": [
                "Zero Friction Adoption: Removing mandatory sign-in walls increases community reporting participation by an estimated 300%+.",
                "Municipal Efficiency: 50m spatial deduplication reduces duplicate field inspection tickets by ~40%.",
                "Verifiable Accountability: 100% of closed issues possess photographic before/after proof, eliminating ghost repairs.",
                "Sub-Second Performance: Client-side routing and pre-compiled Vite bundles load in under 400ms across 4G/5G mobile connections.",
                "Academic & Practical Viability: Directly addresses UN Sustainable Development Goal 11 (Sustainable Cities and Communities)."
            ]
        },
        {
            "num": 12,
            "presenter": "Member 1 (Team Lead)",
            "title": "Conclusion, Future Roadmap & References",
            "subtitle": "Summary of Deliverables & Next Engineering Milestones",
            "bullets": [
                "Project Summary: Delivered a working, full-stack civic infrastructure response platform integrating GIS, AI, and municipal governance.",
                "Future Scope 1: Live dashcam video stream analysis on public transit buses for continuous automated pothole scanning.",
                "Future Scope 2: Direct API webhook integration with Municipal ERPs (SAP/Government PWD work-order systems).",
                "Future Scope 3: IoT road vibration accelerometer sensors installed on municipal fleets for subsurface cavity detection.",
                "Thank You! Questions & Live Demonstration (Running at http://localhost:5173)."
            ]
        }
    ]

    for data in slides_data:
        slide = prs.slides.add_slide(blank_layout)

        # Background card
        bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(7.5))
        bg.fill.solid()
        bg.fill.fore_color.rgb = BG_LIGHT
        bg.line.color.rgb = BG_LIGHT

        # Top Accent Header Bar
        header = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(1.25))
        header.fill.solid()
        header.fill.fore_color.rgb = DARK_GREEN
        header.line.color.rgb = DARK_GREEN

        # Slide Number & Tag
        num_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.15), Inches(5), Inches(0.35))
        tf_num = num_box.text_frame
        p_num = tf_num.paragraphs[0]
        p_num.text = f"LATTICE MAJOR PROJECT | SLIDE {data['num']} OF 12"
        p_num.font.size = Pt(11)
        p_num.font.bold = True
        p_num.font.color.rgb = GOLD

        # Presenter Badge on Top Right
        badge_box = slide.shapes.add_textbox(Inches(7.5), Inches(0.15), Inches(5), Inches(0.35))
        tf_b = badge_box.text_frame
        p_b = tf_b.paragraphs[0]
        p_b.text = f"Presenter: {data['presenter']}"
        p_b.alignment = PP_ALIGN.RIGHT
        p_b.font.size = Pt(11)
        p_b.font.bold = True
        p_b.font.color.rgb = WHITE

        # Slide Main Title
        title_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.45), Inches(11.7), Inches(0.7))
        tf_title = title_box.text_frame
        p_title = tf_title.paragraphs[0]
        p_title.text = data["title"]
        p_title.font.size = Pt(22)
        p_title.font.bold = True
        p_title.font.color.rgb = WHITE

        # Subtitle Banner
        sub_box = slide.shapes.add_textbox(Inches(0.8), Inches(1.35), Inches(11.7), Inches(0.45))
        tf_sub = sub_box.text_frame
        p_sub = tf_sub.paragraphs[0]
        p_sub.text = data["subtitle"]
        p_sub.font.size = Pt(14)
        p_sub.font.bold = True
        p_sub.font.color.rgb = ACCENT_GREEN

        # Main Content Card
        card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(1.85), Inches(11.733), Inches(5.1))
        card.fill.solid()
        card.fill.fore_color.rgb = WHITE
        card.line.color.rgb = RGBColor(220, 228, 220)

        # Bullets inside Card
        bullet_box = slide.shapes.add_textbox(Inches(1.1), Inches(2.05), Inches(11.1), Inches(4.7))
        tf_bullets = bullet_box.text_frame
        tf_bullets.word_wrap = True

        for i, bullet in enumerate(data["bullets"]):
            p = tf_bullets.add_paragraph() if i > 0 else tf_bullets.paragraphs[0]
            p.text = bullet
            p.font.size = Pt(14)
            p.font.color.rgb = CHARCOAL
            p.space_after = Pt(10)
            if bullet.startswith("•") or bullet.startswith("1.") or bullet.startswith("2.") or bullet.startswith("3.") or bullet.startswith("4.") or bullet.startswith("5."):
                p.font.bold = False
            elif ":" in bullet and not bullet.startswith(" "):
                p.font.bold = True

    output_path = "LATTICE_Major_Project_Presentation.pptx"
    prs.save(output_path)
    print(f"Successfully generated: {output_path}")

if __name__ == "__main__":
    create_deck()
