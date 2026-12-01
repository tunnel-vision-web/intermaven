"""App Marketplace & AI Stack Recommender Router for Intermaven."""
import json
import logging
import os
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from config import db
from utils import get_current_user, get_optional_user

logger = logging.getLogger(__name__)

router = APIRouter(tags=["marketplace"])

MARKETPLACE_APPS: List[Dict[str, Any]] = [
    {
        "id": "brandkit",
        "panel_id": "brandkit",
        "name": "Brand Kit AI",
        "tagline": "Logo direction, color palettes, typography & brand voice in minutes.",
        "description": "Generate a cohesive business brand identity, visual guidelines, and messaging pillars powered by Maven AI.",
        "category": "AI Growth & Brand",
        "badge": "AI Powered",
        "accent": "#10b981",
        "credits_per_use": 10,
        "personas": ["founder", "merchant", "agency", "corporate"],
        "features": ["AI color palette & typography pairing", "Brand voice & positioning guide", "Exportable to AI Output Library"],
        "default_installed": True,
    },
    {
        "id": "social",
        "panel_id": "social",
        "name": "Social AI Studio",
        "tagline": "Multi-channel social posts, hooks & campaign calendars.",
        "description": "Draft scroll-stopping LinkedIn, Instagram, X, and TikTok campaigns tailored to your brand voice and product launches.",
        "category": "AI Growth & Brand",
        "badge": "AI Powered",
        "accent": "#f43f5e",
        "credits_per_use": 5,
        "personas": ["founder", "merchant", "agency", "corporate"],
        "features": ["Platform-specific copy & hooks", "Multi-brand agency support", "Direct scheduling with Connected Channels"],
        "default_installed": True,
    },
    {
        "id": "pressrelease",
        "panel_id": "pressrelease",
        "name": "Press Release AI",
        "tagline": "Journalist-ready PR announcements for launches & milestones.",
        "description": "Turn product launches, funding rounds, and partnerships into structured, media-ready press releases.",
        "category": "AI Growth & Brand",
        "badge": "AI Powered",
        "accent": "#38bdf8",
        "credits_per_use": 8,
        "personas": ["founder", "agency", "corporate", "investor"],
        "features": ["AP-style press release structure", "Executive quote generator", "One-click copy & export"],
        "default_installed": True,
    },
    {
        "id": "merchbrief",
        "panel_id": "merchbrief",
        "name": "Merch Designer Brief",
        "tagline": "Structured apparel & branded merchandise design briefs.",
        "description": "Create production-ready merch briefs with colorway specs, print placement, and vendor notes.",
        "category": "AI Growth & Brand",
        "badge": "AI Powered",
        "accent": "#10b981",
        "credits_per_use": 6,
        "personas": ["founder", "merchant", "agency", "corporate"],
        "features": ["Garment & print spec templates", "Colorway & sizing breakdown", "Vendor-ready export"],
        "default_installed": True,
    },
    {
        "id": "crm",
        "panel_id": "crm",
        "name": "Smart CRM & Reachout",
        "tagline": "5-step Email Reachout Wizard, Target Groups & 90-day attribution.",
        "description": "Manage fan/customer leads, import email-only target groups, launch Resend reachout campaigns, and track conversions.",
        "category": "CRM & Outreach",
        "badge": "Core",
        "accent": "#22d3ee",
        "credits_per_use": 0,
        "personas": ["founder", "merchant", "agency", "corporate", "investor"],
        "features": ["Email-only Target Groups & CSV/JSON import", "5-step Reachout Wizard + 1-click Retry", "Warm unconverted lead segmentation"],
        "default_installed": True,
    },
    {
        "id": "channels",
        "panel_id": "channels",
        "name": "Connected Channels",
        "tagline": "Link Email (Resend), WhatsApp (Meta / wa.me) & social accounts.",
        "description": "Centralize your outbound email, WhatsApp Business, and social publishing integrations.",
        "category": "CRM & Outreach",
        "badge": "Integrations",
        "accent": "#22d3ee",
        "credits_per_use": 0,
        "personas": ["founder", "merchant", "agency", "corporate"],
        "features": ["Resend verified email status", "Meta WhatsApp Cloud / wa.me setup", "Social account connection hub"],
        "default_installed": True,
    },
    {
        "id": "pos",
        "panel_id": "pos",
        "name": "Intermaven POS",
        "tagline": "In-person & online checkout, inventory & mobile money settlement.",
        "description": "Process card and M-Pesa/PesaPal sales, track SKU inventory, and sync customer receipts into Smart CRM.",
        "category": "Commerce & Finance",
        "badge": "Commerce",
        "accent": "#0ea5e9",
        "credits_per_use": 0,
        "personas": ["merchant", "founder", "corporate"],
        "features": ["Mobile money & card checkout", "Live inventory & receipt ledger", "Auto-sync buyers to Smart CRM"],
        "default_installed": True,
    },
    {
        "id": "invoices",
        "panel_id": "invoices",
        "name": "Invoices & Payments",
        "tagline": "Branded client invoices, payment tracking & automated reminders.",
        "description": "Create, send, and reconcile professional invoices for agency retainers, consulting, and B2B orders.",
        "category": "Commerce & Finance",
        "badge": "Finance",
        "accent": "#10b981",
        "credits_per_use": 0,
        "personas": ["founder", "merchant", "agency", "corporate"],
        "features": ["Multi-currency invoice builder", "Paid/pending status tracking", "Client payment links"],
        "default_installed": True,
    },
    {
        "id": "grants",
        "panel_id": "grants",
        "name": "Grant & Capital Finder",
        "tagline": "Curated SME grants, accelerators & follow-up outreach.",
        "description": "Discover vetted business grants and capital programs, track submissions, and send follow-ups via Email or WhatsApp.",
        "category": "Commerce & Finance",
        "badge": "Capital",
        "accent": "#34d399",
        "credits_per_use": 0,
        "personas": ["founder", "merchant", "investor"],
        "features": ["Sector & region grant matching", "Submission stage tracker", "Email & WhatsApp follow-up logs"],
        "default_installed": True,
    },
    {
        "id": "contracts",
        "panel_id": "contracts",
        "name": "Contract Builder",
        "tagline": "AI-assisted NDAs, service agreements & client scopes.",
        "description": "Draft clear, customizable business contracts, agency retainers, and vendor agreements in seconds.",
        "category": "Legal & Operations",
        "badge": "AI Powered",
        "accent": "#a78bfa",
        "credits_per_use": 6,
        "personas": ["founder", "agency", "corporate", "investor"],
        "features": ["NDAs, MSAs & retainer templates", "Custom clause generation", "Exportable agreement drafts"],
        "default_installed": True,
    },
    {
        "id": "hosting",
        "panel_id": "hosting",
        "name": "Hosting Manager",
        "tagline": "Managed domains, SSL certificates & web deployments.",
        "description": "Provision and monitor custom domains, SSL status, and business web hosting from one dashboard.",
        "category": "Web & Productivity",
        "badge": "Infrastructure",
        "accent": "#10b981",
        "credits_per_use": 0,
        "personas": ["founder", "agency", "corporate"],
        "features": ["Custom domain & DNS status", "SSL certificate monitoring", "Deployment health overview"],
        "default_installed": True,
    },
    {
        "id": "calendar",
        "panel_id": "calendar",
        "name": "Content Calendar",
        "tagline": "Plan quarterly campaigns, launches & team milestones.",
        "description": "Coordinate email reachout, social posts, and launch dates in a unified visual calendar.",
        "category": "Web & Productivity",
        "badge": "Productivity",
        "accent": "#f43f5e",
        "credits_per_use": 0,
        "personas": ["founder", "merchant", "agency", "corporate"],
        "features": ["Monthly & weekly campaign grid", "Cross-channel launch planning", "Team deadline tracking"],
        "default_installed": True,
    },
    {
        "id": "filemanager",
        "panel_id": "filemanager",
        "name": "File Manager",
        "tagline": "Centralized cloud asset vault for decks, logos & docs.",
        "description": "Upload, organize, and share brand assets, pitch decks, and campaign media securely.",
        "category": "Web & Productivity",
        "badge": "Storage",
        "accent": "#22d3ee",
        "credits_per_use": 0,
        "personas": ["founder", "merchant", "agency", "corporate", "investor"],
        "features": ["Folder organization & search", "Direct asset URLs for CRM", "Secure team access"],
        "default_installed": True,
    },
    {
        "id": "outputs",
        "panel_id": "outputs",
        "name": "AI Output Library",
        "tagline": "Browse, search & reuse every AI-generated asset.",
        "description": "Every Brand Kit, Social post, Press Release, and Contract draft is archived here for instant reuse.",
        "category": "Web & Productivity",
        "badge": "AI Archive",
        "accent": "#10b981",
        "credits_per_use": 0,
        "personas": ["founder", "merchant", "agency", "corporate", "investor"],
        "features": ["Filter by AI tool & date", "One-click copy & reuse", "Automatic generation history"],
        "default_installed": True,
    },
]

APPS_BY_ID = {a["id"]: a for a in MARKETPLACE_APPS}
DEFAULT_INSTALLED_IDS = [a["id"] for a in MARKETPLACE_APPS if a.get("default_installed", True)]

PERSONA_LABELS: Dict[str, str] = {
    "founder": "Founders & SMEs",
    "merchant": "Retailers & Merchants",
    "agency": "Agencies & Managers",
    "corporate": "Corporate & Brands",
    "investor": "Investors & VCs",
}

PERSONA_SUGGESTED_PATHS: Dict[str, List[str]] = {
    "founder": ["brandkit", "crm", "social", "contracts", "grants", "pos"],
    "merchant": ["pos", "crm", "invoices", "brandkit", "social"],
    "agency": ["crm", "social", "brandkit", "contracts", "invoices", "hosting", "calendar"],
    "corporate": ["crm", "social", "pressrelease", "contracts", "hosting"],
    "investor": ["grants", "crm", "contracts", "pressrelease", "outputs"],
}


def _get_user_installed_ids(user: Optional[dict]) -> List[str]:
    if not user or db is None:
        return list(DEFAULT_INSTALLED_IDS)
    u = db.users.find_one({"_id": user["_id"]}, {"installed_apps": 1})
    if u and isinstance(u.get("installed_apps"), list):
        return [x for x in u["installed_apps"] if x in APPS_BY_ID]
    return list(DEFAULT_INSTALLED_IDS)


def _get_user_assessment_context(user: Optional[dict], persona_override: Optional[str] = None) -> Dict[str, Any]:
    raw_persona = (
        persona_override
        if (persona_override and persona_override.strip().lower() != "all")
        else ((user.get("persona") if user else None) or "founder")
    ).strip().lower()
    active_persona = raw_persona if raw_persona in PERSONA_SUGGESTED_PATHS else "founder"
    suggested_ids = list(PERSONA_SUGGESTED_PATHS[active_persona])
    assessment_completed = False

    if user and db is not None:
        prof = db.business_profiles.find_one({"user_id": user["_id"]})
        if prof:
            assessment_completed = bool(prof.get("completed"))
            strat = prof.get("strategy") or {}
            extra_apps = strat.get("recommended_apps") or strat.get("apps") or []
            if isinstance(extra_apps, list):
                for aid in extra_apps:
                    if isinstance(aid, str) and aid in APPS_BY_ID and aid not in suggested_ids:
                        suggested_ids.append(aid)

    return {
        "active_persona": active_persona,
        "active_persona_label": PERSONA_LABELS.get(active_persona, "Founders & SMEs"),
        "assessment_completed": assessment_completed,
        "suggested_ids": suggested_ids,
    }


@router.get("/api/marketplace/apps")
def list_marketplace_apps(
    q: Optional[str] = Query(None, description="Search query"),
    category: Optional[str] = Query(None, description="Category filter"),
    persona: Optional[str] = Query(None, description="Persona filter"),
    selected_only: bool = Query(False),
    suggested_only: bool = Query(False),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """List and search Intermaven Business App Marketplace with per-user selection & AI path suggestions."""
    installed_ids = set(_get_user_installed_ids(current_user))
    ctx = _get_user_assessment_context(current_user, persona_override=persona)
    suggested_set = set(ctx["suggested_ids"])

    q_l = (q or "").strip().lower()
    cat_l = (category or "").strip().lower()
    per_l = (persona or "").strip().lower()

    results = []
    for app in MARKETPLACE_APPS:
        is_installed = app["id"] in installed_ids
        is_suggested = app["id"] in suggested_set
        if selected_only and not is_installed:
            continue
        if suggested_only and not is_suggested:
            continue
        if cat_l and cat_l != "all" and app["category"].lower() != cat_l:
            continue
        if per_l and per_l != "all" and per_l not in app["personas"]:
            continue
        if q_l:
            haystack = " ".join([
                app["name"],
                app["tagline"],
                app["description"],
                app["category"],
                " ".join(app["features"]),
            ]).lower()
            if q_l not in haystack:
                continue
        results.append({
            **app,
            "installed": is_installed,
            "suggested_for_persona": is_suggested,
            "suggested_persona_label": ctx["active_persona_label"] if is_suggested else None,
        })

    categories = sorted(list({a["category"] for a in MARKETPLACE_APPS}))
    return {
        "apps": results,
        "total": len(results),
        "installed_ids": sorted(list(installed_ids)),
        "categories": categories,
        "active_persona": ctx["active_persona"],
        "active_persona_label": ctx["active_persona_label"],
        "assessment_completed": ctx["assessment_completed"],
        "suggested_ids": ctx["suggested_ids"],
    }


@router.post("/api/marketplace/apps/select-suggested")
def select_all_suggested_apps(
    persona: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    """Add all apps suggested for the user's persona path post-AI assessment to their workspace."""
    ctx = _get_user_assessment_context(current_user, persona_override=persona)
    current_ids = _get_user_installed_ids(current_user)
    for aid in ctx["suggested_ids"]:
        if aid not in current_ids and aid in APPS_BY_ID:
            current_ids.append(aid)
    if db is not None:
        db.users.update_one({"_id": current_user["_id"]}, {"$set": {"installed_apps": current_ids}})
    return {
        "installed_ids": current_ids,
        "added_suggested_ids": ctx["suggested_ids"],
        "active_persona_label": ctx["active_persona_label"],
    }


class AppSelectRequest(BaseModel):
    selected: Optional[bool] = None


@router.post("/api/marketplace/apps/{app_id}/select")
def select_marketplace_app(
    app_id: str,
    payload: Optional[AppSelectRequest] = None,
    current_user: dict = Depends(get_current_user),
):
    """Install/select or remove an app in the user's active Intermaven workspace."""
    if app_id not in APPS_BY_ID:
        raise HTTPException(status_code=404, detail=f"App '{app_id}' not found in marketplace")

    current_ids = _get_user_installed_ids(current_user)
    currently_selected = app_id in current_ids
    target_state = (not currently_selected) if (payload is None or payload.selected is None) else bool(payload.selected)

    if target_state and app_id not in current_ids:
        current_ids.append(app_id)
    elif not target_state and app_id in current_ids:
        current_ids = [x for x in current_ids if x != app_id]

    if db is not None:
        db.users.update_one({"_id": current_user["_id"]}, {"$set": {"installed_apps": current_ids}})

    return {
        "app_id": app_id,
        "installed": target_state,
        "installed_ids": current_ids,
    }


class MarketplaceAiRecommendRequest(BaseModel):
    goal: str
    persona: Optional[str] = None


@router.post("/api/marketplace/ai-recommend")
def recommend_marketplace_apps(
    payload: MarketplaceAiRecommendRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Use Maven AI (with deterministic fallback) to recommend the best Intermaven app stack for a goal."""
    goal = (payload.goal or "").strip()
    if not goal:
        raise HTTPException(status_code=400, detail="Describe your goal to get AI app recommendations.")

    persona = (payload.persona or (current_user.get("persona") if current_user else None) or "founder").strip().lower()
    installed_ids = set(_get_user_installed_ids(current_user))

    # Deterministic keyword + persona scoring as baseline / fallback
    goal_words = set(goal.lower().replace(",", " ").replace(".", " ").split())
    scored = []
    for app in MARKETPLACE_APPS:
        score = 2 if persona in app["personas"] else 0
        text = f"{app['name']} {app['tagline']} {app['description']} {app['category']} {' '.join(app['features'])}".lower()
        for w in goal_words:
            if len(w) >= 3 and w in text:
                score += 3
        scored.append((score, app))
    scored.sort(key=lambda x: x[0], reverse=True)
    fallback_top = [x[1] for x in scored[:4]]

    ai_result = None
    try:
        api_key = os.environ.get("OPENAI_API_KEY") or os.environ.get("EMERGENT_LLM_KEY")
        if api_key:
            from openai import OpenAI
            client = OpenAI(api_key=api_key)
            catalog_summary = "\n".join([
                f"- {a['id']}: {a['name']} ({a['category']}) — {a['tagline']}"
                for a in MARKETPLACE_APPS
            ])
            prompt = (
                f"User persona: {persona}\n"
                f"User goal: {goal}\n\n"
                f"Available Intermaven apps:\n{catalog_summary}\n\n"
                "Return strict JSON with keys: "
                "\"stack_summary\" (1-2 sentence overview) and "
                "\"recommendations\" (array of 3-4 objects with keys \"app_id\", \"reason\", \"first_step\")."
            )
            resp = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "You are Maven, Intermaven's AI workspace architect. Recommend only valid app_ids from the provided catalog in strict JSON."},
                    {"role": "user", "content": prompt},
                ],
                max_tokens=450,
                temperature=0.3,
                response_format={"type": "json_object"},
            )
            parsed = json.loads(resp.choices[0].message.content)
            valid_recs = []
            for rec in (parsed.get("recommendations") or []):
                aid = rec.get("app_id")
                if aid in APPS_BY_ID:
                    valid_recs.append({
                        **APPS_BY_ID[aid],
                        "installed": aid in installed_ids,
                        "reason": rec.get("reason") or APPS_BY_ID[aid]["tagline"],
                        "first_step": rec.get("first_step") or f"Open {APPS_BY_ID[aid]['name']} to get started.",
                    })
            if valid_recs:
                ai_result = {
                    "stack_summary": parsed.get("stack_summary") or f"Recommended Intermaven stack for your {persona} goal.",
                    "recommendations": valid_recs,
                    "source": "maven_ai",
                }
    except Exception as exc:
        logger.warning("Marketplace AI recommend fallback used: %s", exc)

    if not ai_result:
        ai_result = {
            "stack_summary": f"Here is the highest-impact Intermaven app stack for your {persona} objective: \"{goal}\".",
            "recommendations": [
                {
                    **app,
                    "installed": app["id"] in installed_ids,
                    "reason": f"Matches your {persona} workflow in {app['category']}: {app['tagline']}",
                    "first_step": f"Launch {app['name']} and complete your first guided setup.",
                }
                for app in fallback_top
            ],
            "source": "smart_matcher",
        }

    return ai_result
