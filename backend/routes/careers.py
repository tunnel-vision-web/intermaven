"""Careers positions, intelligent resume parsing, public application submission, and Admin hiring management."""
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
from typing import Optional, List
import re
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from config import db
from services.resume_parser import parse_resume_intelligently
from utils import get_admin_user, log_audit

router = APIRouter(tags=["careers"])

RESUME_DIR = Path(__file__).resolve().parent.parent / "uploads" / "resumes"
RESUME_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_RESUME_EXTS = {".pdf", ".doc", ".docx"}
MAX_RESUME_BYTES = 10 * 1024 * 1024  # 10 MB

DEFAULT_CAREER_POSITIONS = [
    {
        "id": "sr-frontend-react-ts",
        "title": "Senior Frontend Software Engineer (React / TypeScript)",
        "dept": "Engineering",
        "location": "Atlanta, GA / Remote (US)",
        "location_type": "Remote",
        "type": "Full-time",
        "level": "Senior (5+ yrs)",
        "comp": "$135k - $165k + Equity",
        "tags": ["React 18", "TypeScript", "Design Systems", "Web Performance", "REST/GraphQL"],
        "desc": "Lead the architecture and delivery of Intermaven's B2B creative and business operating system, building high-throughput dashboards, multi-step AI wizards, and responsive mobile-first interfaces.",
        "responsibilities": [
            "Architect modular React 18 / TypeScript UI components and shared design-system primitives across Intermaven and partner portals.",
            "Optimize bundle size, Core Web Vitals, and state synchronization for real-time CRM, POS, and AI studio workflows.",
            "Partner closely with Product Design and Backend Engineering to ship intuitive, accessible (WCAG AA) user experiences.",
            "Mentor mid-level engineers through code reviews, RFCs, and automated end-to-end testing."
        ],
        "requirements": [
            "5+ years of production experience building complex SPAs with React, modern JavaScript/TypeScript, and CSS architecture.",
            "Proven track record shipping B2B SaaS dashboards, data-dense tables, or multi-step workflow builders.",
            "Deep understanding of browser rendering, accessibility, client-side caching, and REST API integration.",
            "Experience with automated testing (Playwright/Cypress/Jest) and CI/CD pipelines."
        ],
        "is_active": True,
    },
    {
        "id": "staff-ai-ml-llm-engineer",
        "title": "Staff AI & Machine Learning Systems Engineer (LLM Orchestration)",
        "dept": "AI & Research",
        "location": "Nairobi, Kenya / Remote (East Africa & US)",
        "location_type": "Remote",
        "type": "Full-time",
        "level": "Staff (6+ yrs)",
        "comp": "$110k - $155k / KSh Competitive + Equity",
        "tags": ["Python", "LLM Routing", "RAG", "Structured Outputs", "Eval Pipelines"],
        "desc": "Design and scale Intermaven's multi-provider AI orchestration layer powering Brand Kit AI, Pitch Deck AI, Social AI Studio, and Maven AI across East Africa and US markets.",
        "responsibilities": [
            "Build resilient multi-model routing, fallback, token-metering, and latency optimization pipelines across leading LLM providers.",
            "Develop automated evaluation harnesses, prompt versioning, and structured JSON schema enforcement for business-critical outputs.",
            "Collaborate with Product to localize AI tone, Swahili/English bilingual generation, and regional market intelligence."
        ],
        "requirements": [
            "6+ years in software/ML engineering with 2+ years shipping production LLM applications.",
            "Strong Python (FastAPI, async I/O) and experience with vector search, structured extraction, and cost/latency observability.",
            "Hands-on experience building systematic LLM evals, guardrails, and credit-based metering."
        ],
        "is_active": True,
    },
    {
        "id": "sr-backend-fintech-python",
        "title": "Senior Backend & Payments Infrastructure Engineer (Python / FastAPI / FinTech)",
        "dept": "Engineering",
        "location": "Nairobi, Kenya / Hybrid",
        "location_type": "Hybrid",
        "type": "Full-time",
        "level": "Senior (4+ yrs)",
        "comp": "KSh 420k - 620k/mo + Equity",
        "tags": ["Python", "FastAPI", "MongoDB", "M-Pesa Daraja", "Stripe"],
        "desc": "Own the reliability, security, and ledger integrity of Intermaven's FastAPI microservices, M-Pesa STK Push integrations, US card rails, and OIDC/PKCE single sign-on.",
        "responsibilities": [
            "Design idempotent payment webhooks, double-entry credit ledgers, and multi-currency FX conversion pipelines (East Africa & USD).",
            "Maintain high-availability FastAPI services backed by MongoDB with clean modular routing and strict schema validation.",
            "Implement security hardening, audit logging, rate limiting, and automated pytest regression suites."
        ],
        "requirements": [
            "4+ years of backend engineering experience in Python (FastAPI/Django) and MongoDB or PostgreSQL.",
            "Direct experience integrating payment gateways such as Safaricom Daraja (M-Pesa STK Push), Pesapal, or Stripe.",
            "Strong grasp of distributed transactions, webhook idempotency, JWT/OAuth2/OIDC authentication, and API security."
        ],
        "is_active": True,
    },
    {
        "id": "product-designer-saas",
        "title": "Senior Product Designer — Design Systems & B2B SaaS",
        "dept": "Design",
        "location": "Remote (East Africa / US)",
        "location_type": "Remote",
        "type": "Full-time",
        "level": "Mid-Senior (3+ yrs)",
        "comp": "$85k - $120k / KSh Competitive + Equity",
        "tags": ["Figma", "Design Systems", "B2B SaaS", "Mobile-First", "User Research"],
        "desc": "Shape the end-to-end visual language and interaction patterns for Intermaven's AI tools, Smart CRM, and POS interfaces used by founders, merchants, and agencies.",
        "responsibilities": [
            "Own and evolve Intermaven's dark-mode-first component library, typography, and responsive mobile/desktop patterns.",
            "Conduct user interviews with East African SMEs, retail merchants, and US founders to simplify complex AI and CRM workflows.",
            "Deliver high-fidelity Figma prototypes and partner with Frontend Engineers through implementation QA."
        ],
        "requirements": [
            "3+ years designing shipped B2B SaaS, FinTech, or AI productivity products.",
            "Mastery of Figma, tokenized design systems, and responsive mobile-web ergonomics.",
            "Portfolio demonstrating clear problem framing, iteration, and measurable usability improvements."
        ],
        "is_active": True,
    },
    {
        "id": "devrel-solutions-architect",
        "title": "Developer Relations & Partner Solutions Architect",
        "dept": "Developer Relations",
        "location": "Nairobi, Kenya / Hybrid",
        "location_type": "Hybrid",
        "type": "Full-time",
        "level": "Mid-Senior (3+ yrs)",
        "comp": "KSh 320k - 480k/mo + Equity",
        "tags": ["API Docs", "OIDC/SSO", "SDKs", "Technical Writing", "Partner Onboarding"],
        "desc": "Serve as the technical bridge between Intermaven and B2B agencies, enterprise teams, and ecosystem partners integrating our APIs, SSO, and CRM webhooks.",
        "responsibilities": [
            "Author crisp API documentation, quickstart guides, sample apps, and integration playbooks for partner developers.",
            "Lead technical onboarding calls, hackathons, and developer workshops across Nairobi, Kampala, Kigali, and virtual US cohorts.",
            "Feed developer friction points directly back to Engineering and Product."
        ],
        "requirements": [
            "3+ years in Developer Relations, Solutions Architecture, or Full-Stack Engineering.",
            "Fluency in REST APIs, webhooks, OAuth2/OIDC, JavaScript, and Python.",
            "Exceptional technical writing, public speaking, and community-building track record."
        ],
        "is_active": True,
    },
    {
        "id": "ai-product-management-intern",
        "title": "AI Product Management Intern (Prompt Engineering & Growth)",
        "dept": "Product",
        "location": "Nairobi, Kenya / Remote (East Africa)",
        "location_type": "Remote",
        "type": "Internship (6 Months)",
        "level": "Entry / Intern",
        "comp": "KSh 65k - 90k/mo Stipend",
        "tags": ["Product Discovery", "Prompt Design", "SQL/Analytics", "User Testing"],
        "desc": "Work directly with Product and AI Engineering to research customer workflows, prototype prompt-engineering improvements, and measure funnel activation across Intermaven.",
        "responsibilities": [
            "Shadow customer discovery calls with founders, merchants, and agencies to identify high-impact workflow bottlenecks.",
            "Draft PRDs, test prompt variations for Brand Kit AI and Social AI, and track adoption metrics.",
            "Coordinate beta QA cycles and synthesize user feedback into actionable sprint tickets."
        ],
        "requirements": [
            "Final-year student or recent graduate in Computer Science, Business IT, Design, or a related field.",
            "Hands-on curiosity with AI tools, structured prompting, and SaaS product metrics.",
            "Strong written communication and analytical thinking."
        ],
        "is_active": True,
    },
]


def _ensure_positions_seeded() -> None:
    if db is None:
        return
    if db.career_positions.count_documents({}) == 0:
        now = datetime.now(timezone.utc)
        docs = [{**pos, "created_at": now, "updated_at": now} for pos in DEFAULT_CAREER_POSITIONS]
        db.career_positions.insert_many(docs)


def _serialize_doc(doc: dict) -> dict:
    out = dict(doc)
    out.pop("_id", None)
    for k in ("created_at", "updated_at"):
        if isinstance(out.get(k), datetime):
            out[k] = out[k].isoformat()
    return out


@router.get("/api/careers/positions")
async def list_public_positions(
    search: Optional[str] = None,
    department: Optional[str] = None,
    location_type: Optional[str] = None,
    employment_type: Optional[str] = None,
):
    """List active career positions with optional search and filtering."""
    if db is not None:
        _ensure_positions_seeded()
        positions = [_serialize_doc(p) for p in db.career_positions.find({"is_active": True})]
    else:
        positions = [dict(p) for p in DEFAULT_CAREER_POSITIONS if p.get("is_active", True)]

    if department and department.lower() != "all":
        positions = [p for p in positions if p.get("dept", "").lower() == department.lower()]
    if location_type and location_type.lower() != "all":
        positions = [p for p in positions if p.get("location_type", "").lower() == location_type.lower()]
    if employment_type and employment_type.lower() != "all":
        positions = [p for p in positions if employment_type.lower() in p.get("type", "").lower()]
    if search and search.strip():
        q = search.strip().lower()
        positions = [
            p for p in positions
            if q in p.get("title", "").lower()
            or q in p.get("dept", "").lower()
            or q in p.get("location", "").lower()
            or q in p.get("desc", "").lower()
            or any(q in t.lower() for t in p.get("tags", []))
            or any(q in r.lower() for r in p.get("requirements", []))
        ]

    return {"positions": positions, "total": len(positions)}


@router.get("/api/careers/positions/{position_id}")
async def get_public_position(position_id: str):
    """Get full details for a single open career position."""
    if db is not None:
        _ensure_positions_seeded()
        doc = db.career_positions.find_one({"id": position_id, "is_active": True})
        if doc:
            return {"position": _serialize_doc(doc)}
    for pos in DEFAULT_CAREER_POSITIONS:
        if pos["id"] == position_id and pos.get("is_active", True):
            return {"position": dict(pos)}
    raise HTTPException(status_code=404, detail="Position not found")


@router.post("/api/careers/parse-resume")
async def parse_resume_endpoint(resume: UploadFile = File(...)):
    """Intelligently parse an uploaded resume (.pdf, .doc, .docx) to auto-fill application fields & employment history."""
    orig_filename = Path(resume.filename or "resume.pdf").name
    ext = Path(orig_filename).suffix.lower()
    if ext not in ALLOWED_RESUME_EXTS:
        raise HTTPException(status_code=415, detail="Resume must be a PDF, DOC, or DOCX file")

    content = await resume.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded resume file is empty")
    if len(content) > MAX_RESUME_BYTES:
        raise HTTPException(status_code=413, detail="Resume file size must be 10 MB or less")

    parsed = await parse_resume_intelligently(content, orig_filename)
    return {"success": True, "filename": orig_filename, "size": len(content), "parsed": parsed}


@router.post("/api/careers/apply")
async def submit_career_application(
    position_id: str = Form(...),
    position_title: str = Form(...),
    full_name: str = Form(...),
    email: str = Form(...),
    phone: str = Form(""),
    location: str = Form(""),
    years_experience: str = Form(""),
    linkedin_url: str = Form(""),
    portfolio_url: str = Form(""),
    cover_letter: str = Form(""),
    education: str = Form(""),
    skills_json: str = Form("[]"),
    employment_history_json: str = Form("[]"),
    resume: UploadFile = File(...),
):
    """Submit a job application with an attached resume (.pdf, .doc, .docx up to 10MB) and parsed profile."""
    clean_name = full_name.strip()
    clean_email = email.strip().lower()
    if len(clean_name) < 2:
        raise HTTPException(status_code=400, detail="Full name is required")
    if not re.match(r"^\S+@\S+\.\S+$", clean_email):
        raise HTTPException(status_code=400, detail="A valid email address is required")

    orig_filename = Path(resume.filename or "resume.pdf").name
    ext = Path(orig_filename).suffix.lower()
    if ext not in ALLOWED_RESUME_EXTS:
        raise HTTPException(status_code=415, detail="Resume must be a PDF, DOC, or DOCX file")

    content = await resume.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded resume file is empty")
    if len(content) > MAX_RESUME_BYTES:
        raise HTTPException(status_code=413, detail="Resume file size must be 10 MB or less")

    try:
        skills = json.loads(skills_json) if skills_json else []
        if not isinstance(skills, list):
            skills = []
    except Exception:
        skills = []

    try:
        employment_history = json.loads(employment_history_json) if employment_history_json else []
        if not isinstance(employment_history, list):
            employment_history = []
    except Exception:
        employment_history = []

    app_id = f"APP-{uuid.uuid4().hex[:8].upper()}"
    safe_base = re.sub(r"[^a-zA-Z0-9._-]", "_", orig_filename)
    storage_name = f"{app_id}_{safe_base}"
    storage_path = RESUME_DIR / storage_name
    storage_path.write_bytes(content)

    now = datetime.now(timezone.utc)
    doc = {
        "id": app_id,
        "position_id": position_id.strip(),
        "position_title": position_title.strip(),
        "full_name": clean_name,
        "email": clean_email,
        "phone": phone.strip(),
        "location": location.strip(),
        "years_experience": years_experience.strip(),
        "linkedin_url": linkedin_url.strip(),
        "portfolio_url": portfolio_url.strip(),
        "cover_letter": cover_letter.strip(),
        "education": education.strip(),
        "skills": [str(s).strip() for s in skills[:20] if str(s).strip()],
        "employment_history": employment_history[:10],
        "resume_filename": orig_filename,
        "resume_storage_name": storage_name,
        "resume_content_type": resume.content_type or "application/octet-stream",
        "resume_size": len(content),
        "resume_sha256": hashlib.sha256(content).hexdigest(),
        "status": "new",
        "admin_notes": "",
        "created_at": now,
        "updated_at": now,
    }

    if db is not None:
        db.career_applications.insert_one(doc)

    return {
        "success": True,
        "application": _serialize_doc(doc),
        "message": f"Application {app_id} received! Our talent team will review your resume shortly.",
    }


@router.get("/api/careers/applications/{application_id}/status")
async def check_application_status(application_id: str, email: str):
    """Allow an applicant to check their own application status by Reference ID and email."""
    if db is None:
        raise HTTPException(status_code=503, detail="Database unavailable")
    doc = db.career_applications.find_one({"id": application_id.strip(), "email": email.strip().lower()})
    if not doc:
        raise HTTPException(status_code=404, detail="Application not found")
    return {
        "id": doc["id"],
        "position_title": doc.get("position_title"),
        "status": doc.get("status", "new"),
        "updated_at": doc["updated_at"].isoformat() if isinstance(doc.get("updated_at"), datetime) else str(doc.get("updated_at", "")),
    }


# ============== ADMIN CAREERS MANAGEMENT ==============

class AdminApplicationUpdate(BaseModel):
    status: Optional[str] = None
    admin_notes: Optional[str] = None


class AdminPositionCreate(BaseModel):
    title: str
    dept: str
    location: str
    location_type: str = "Remote"
    type: str = "Full-time"
    level: str = "Mid-Senior"
    comp: str = "Competitive + Equity"
    desc: str
    tags: List[str] = []
    responsibilities: List[str] = []
    requirements: List[str] = []


class AdminPositionPatch(BaseModel):
    is_active: Optional[bool] = None
    title: Optional[str] = None
    comp: Optional[str] = None


@router.get("/api/admin/careers/applications")
async def admin_list_applications(
    status: Optional[str] = None,
    position_id: Optional[str] = None,
    search: Optional[str] = None,
    admin_user: dict = Depends(get_admin_user),
):
    if db is None:
        return {"applications": [], "total": 0}
    query: dict = {}
    if status and status != "all":
        query["status"] = status
    if position_id and position_id != "all":
        query["position_id"] = position_id
    rows = [_serialize_doc(r) for r in db.career_applications.find(query).sort("created_at", -1).limit(300)]
    if search and search.strip():
        q = search.strip().lower()
        rows = [
            r for r in rows
            if q in r.get("full_name", "").lower()
            or q in r.get("email", "").lower()
            or q in r.get("position_title", "").lower()
            or q in r.get("id", "").lower()
        ]
    return {"applications": rows, "total": len(rows)}


@router.patch("/api/admin/careers/applications/{application_id}")
async def admin_update_application(
    application_id: str,
    payload: AdminApplicationUpdate,
    admin_user: dict = Depends(get_admin_user),
):
    if db is None:
        raise HTTPException(status_code=503, detail="Database unavailable")
    allowed_statuses = {"new", "reviewing", "shortlisted", "interview", "offered", "rejected"}
    updates: dict = {"updated_at": datetime.now(timezone.utc)}
    if payload.status is not None:
        if payload.status not in allowed_statuses:
            raise HTTPException(status_code=400, detail=f"Invalid status: {payload.status}")
        updates["status"] = payload.status
    if payload.admin_notes is not None:
        updates["admin_notes"] = payload.admin_notes.strip()

    res = db.career_applications.update_one({"id": application_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Application not found")
    log_audit(admin_user, "career_application.update", application_id, updates)
    doc = db.career_applications.find_one({"id": application_id})
    return {"success": True, "application": _serialize_doc(doc)}


@router.get("/api/admin/careers/applications/{application_id}/resume")
async def admin_download_resume(
    application_id: str,
    admin_user: dict = Depends(get_admin_user),
):
    if db is None:
        raise HTTPException(status_code=503, detail="Database unavailable")
    doc = db.career_applications.find_one({"id": application_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Application not found")
    storage_name = doc.get("resume_storage_name")
    if not storage_name:
        raise HTTPException(status_code=404, detail="No resume attached")
    file_path = RESUME_DIR / storage_name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Resume file not found on server")
    return FileResponse(
        path=str(file_path),
        media_type=doc.get("resume_content_type") or "application/octet-stream",
        filename=doc.get("resume_filename") or storage_name,
    )


@router.get("/api/admin/careers/positions")
async def admin_list_positions(admin_user: dict = Depends(get_admin_user)):
    if db is None:
        return {"positions": DEFAULT_CAREER_POSITIONS}
    _ensure_positions_seeded()
    rows = [_serialize_doc(p) for p in db.career_positions.find({}).sort("created_at", -1)]
    return {"positions": rows}


@router.post("/api/admin/careers/positions")
async def admin_create_position(
    payload: AdminPositionCreate,
    admin_user: dict = Depends(get_admin_user),
):
    if db is None:
        raise HTTPException(status_code=503, detail="Database unavailable")
    slug = re.sub(r"[^a-z0-9]+", "-", payload.title.lower()).strip("-")[:48]
    pos_id = f"{slug}-{uuid.uuid4().hex[:4]}"
    now = datetime.now(timezone.utc)
    doc = {
        "id": pos_id,
        **payload.model_dump(),
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }
    db.career_positions.insert_one(doc)
    log_audit(admin_user, "career_position.create", pos_id, {"title": payload.title})
    return {"success": True, "position": _serialize_doc(doc)}


@router.patch("/api/admin/careers/positions/{position_id}")
async def admin_patch_position(
    position_id: str,
    payload: AdminPositionPatch,
    admin_user: dict = Depends(get_admin_user),
):
    if db is None:
        raise HTTPException(status_code=503, detail="Database unavailable")
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.now(timezone.utc)
    res = db.career_positions.update_one({"id": position_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Position not found")
    log_audit(admin_user, "career_position.update", position_id, updates)
    doc = db.career_positions.find_one({"id": position_id})
    return {"success": True, "position": _serialize_doc(doc)}
