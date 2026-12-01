import os
from datetime import datetime, timezone
from typing import Optional, List

import httpx
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel, EmailStr

from config import db
from utils import get_current_user, get_optional_user
from services.crm_ingest import sync_lead_to_smart_crm

try:
    from routes.sso import ALLOWED_CLIENTS
except ModuleNotFoundError:
    try:
        from backend.routes.sso import ALLOWED_CLIENTS
    except ModuleNotFoundError:
        from .sso import ALLOWED_CLIENTS

router = APIRouter(tags=["crm"])


# ============== CRM WAITLIST ==============

class WaitlistSignup(BaseModel):
    list_type: str  # 'general', 'epk', 'pos', 'lead_gen', 'partner', 'enterprise'
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    name: Optional[str] = None
    company: Optional[str] = None
    preferred_channel: str = "email"
    source: Optional[str] = None
    notes: Optional[str] = None


@router.post("/api/crm/waitlist")
async def add_to_waitlist(data: WaitlistSignup):
    if data.preferred_channel == 'email' and not data.email:
        raise HTTPException(status_code=400, detail="Email required for email notifications")
    if data.preferred_channel in ['whatsapp', 'sms'] and not data.phone:
        raise HTTPException(status_code=400, detail="Phone required for WhatsApp/SMS notifications")

    query = {"list_type": data.list_type}
    if data.email:
        query["email"] = data.email.lower()
    elif data.phone:
        query["phone"] = data.phone

    existing = db.crm_waitlist.find_one(query)
    if existing:
        return {"success": True, "message": "Already on this waitlist", "already_exists": True}

    waitlist_entry = {
        "list_type": data.list_type,
        "email": data.email.lower() if data.email else None,
        "phone": data.phone,
        "name": data.name,
        "company": data.company,
        "preferred_channel": data.preferred_channel,
        "source": data.source,
        "notes": data.notes,
        "status": "active",
        "created_at": datetime.now(timezone.utc),
        "contacted": False,
        "converted": False
    }

    db.crm_waitlist.insert_one(waitlist_entry)

    sync_lead_to_smart_crm(
        email=data.email,
        name=data.name,
        phone=data.phone,
        company=data.company,
        source=data.source or f"Waitlist ({data.list_type})",
        system_key="inbound_app_waitlist",
        group_name="App Waitlist Signups",
        group_description="Leads captured from app and beta waitlist forms.",
        list_type=data.list_type,
        notes=data.notes,
    )

    return {"success": True, "message": f"Added to {data.list_type} waitlist"}


@router.get("/api/crm/waitlist/{list_type}")
async def get_waitlist(list_type: str):
    entries = list(db.crm_waitlist.find(
        {"list_type": list_type, "status": "active"},
        {"_id": 0}
    ).sort("created_at", -1))

    for entry in entries:
        if isinstance(entry.get("created_at"), datetime):
            entry["created_at"] = entry["created_at"].isoformat()

    return {"waitlist": entries, "count": len(entries)}


# ============== CRM — CONTACTS ==============

class ContactCreate(BaseModel):
    first_name: Optional[str] = ""
    last_name: Optional[str] = ""
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = ""
    job_title: Optional[str] = ""
    tags: Optional[List[str]] = []
    source: Optional[str] = "manual"
    notes_text: Optional[str] = None


DEFAULT_SEEDED_CONTACTS = [
    {
        "first_name": "Alex",
        "last_name": "Morgan",
        "email": "alex@ventureco.com",
        "phone": "+1 (404) 555-0141",
        "company": "VentureCo Global",
        "job_title": "CEO & Founder",
        "tags": ["vip", "partner", "booker"],
        "source": "Lead Booking (VentureCo Global)",
        "notes": [{"text": "Interested in complete wordmark, brand system, and AI agency portal.", "created_at": datetime.now(timezone.utc)}],
        "engagement": {"emails_sent": 4, "emails_opened": 3, "emails_clicked": 2, "whatsapp_messages": 5, "sms_messages": 1},
        "status": "active"
    },
    {
        "first_name": "Sophia",
        "last_name": "Chen",
        "email": "sophia@fintechplus.io",
        "phone": "+1 (404) 555-0182",
        "company": "Fintech Plus Inc",
        "job_title": "VP of Product",
        "tags": ["industry", "sponsor"],
        "source": "AI Workflow Automation",
        "notes": [{"text": "Automated lead distribution and customer support AI agent requirement.", "created_at": datetime.now(timezone.utc)}],
        "engagement": {"emails_sent": 2, "emails_opened": 2, "emails_clicked": 1, "whatsapp_messages": 2, "sms_messages": 0},
        "status": "active"
    },
    {
        "first_name": "Marcus",
        "last_name": "Brody",
        "email": "brody@brodylaw.com",
        "phone": "+1 (404) 555-0199",
        "company": "Brody Law Group",
        "job_title": "Managing Partner",
        "tags": ["partner", "vip"],
        "source": "Custom Ecosystem Build",
        "notes": [{"text": "Client portal with custom document generation and automated invoicing.", "created_at": datetime.now(timezone.utc)}],
        "engagement": {"emails_sent": 3, "emails_opened": 3, "emails_clicked": 2, "whatsapp_messages": 4, "sms_messages": 2},
        "status": "active"
    },
    {
        "first_name": "David",
        "last_name": "Vance",
        "email": "vance@juacapital.org",
        "phone": "+1 (404) 555-0123",
        "company": "Jua Capital",
        "job_title": "Managing Director",
        "tags": ["fan", "press"],
        "source": "Interactive & Web Design",
        "notes": [{"text": "Vite/React interactive portal refresh.", "created_at": datetime.now(timezone.utc)}],
        "engagement": {"emails_sent": 1, "emails_opened": 1, "emails_clicked": 0, "whatsapp_messages": 1, "sms_messages": 0},
        "status": "active"
    },
    {
        "first_name": "Julian",
        "last_name": "Vance",
        "email": "founder@juacapital.org",
        "phone": "+1 (404) 555-0100",
        "company": "Jua Capital",
        "job_title": "Founder",
        "tags": ["fan", "vip"],
        "source": "Landing Page Updates",
        "notes": [{"text": "Double opt-in subscribed lead via agency portal.", "created_at": datetime.now(timezone.utc)}],
        "engagement": {"emails_sent": 2, "emails_opened": 2, "emails_clicked": 1, "whatsapp_messages": 0, "sms_messages": 0},
        "status": "active"
    },
    {
        "first_name": "Sarah",
        "last_name": "Kalu",
        "email": "techlead@afyaplus.com",
        "phone": "+254 712 345678",
        "company": "AfyaPlus Health",
        "job_title": "CTO & Co-Founder",
        "tags": ["media", "industry"],
        "source": "Newsletter Modal",
        "notes": [{"text": "WhatsApp channel opt-in for agency tech insights.", "created_at": datetime.now(timezone.utc)}],
        "engagement": {"emails_sent": 1, "emails_opened": 1, "emails_clicked": 1, "whatsapp_messages": 8, "sms_messages": 0},
        "status": "active"
    },
    {
        "first_name": "David",
        "last_name": "Mwanga",
        "email": "mwangalaw@legal.com",
        "phone": "+254 722 987654",
        "company": "Mwanga Legal Advocates",
        "job_title": "Senior Advocate",
        "tags": ["industry", "partner"],
        "source": "Footer Signup",
        "notes": [{"text": "Legal tech automation and brand identity consultation.", "created_at": datetime.now(timezone.utc)}],
        "engagement": {"emails_sent": 2, "emails_opened": 1, "emails_clicked": 0, "whatsapp_messages": 3, "sms_messages": 0},
        "status": "active"
    }
]


@router.get("/api/crm/contacts")
async def crm_list_contacts(
    page: int = 1, per_page: int = 25,
    search: Optional[str] = None,
    tag: Optional[str] = None,
    creator_username: Optional[str] = None,
    current_user: Optional[dict] = Depends(get_optional_user)
):
    """List CRM leads/contacts from db.crm_leads (and db.contacts for authenticated owners)."""
    if creator_username or not current_user:
        lead_query = {}
        if creator_username:
            lead_query["creator_username"] = creator_username
        if search:
            lead_query["$or"] = [
                {"first_name": {"$regex": search, "$options": "i"}},
                {"last_name": {"$regex": search, "$options": "i"}},
                {"name": {"$regex": search, "$options": "i"}},
                {"email": {"$regex": search, "$options": "i"}},
                {"phone": {"$regex": search, "$options": "i"}},
            ]
        if tag:
            lead_query["tags"] = tag
        total = db.crm_leads.count_documents(lead_query)
        skip = (page - 1) * per_page
        leads_cursor = db.crm_leads.find(lead_query).sort("created_at", -1).skip(skip).limit(per_page)
        leads = []
        for c in leads_cursor:
            c["id"] = str(c.pop("_id"))
            if isinstance(c.get("created_at"), datetime):
                c["created_at"] = c["created_at"].isoformat()
            if isinstance(c.get("updated_at"), datetime):
                c["updated_at"] = c["updated_at"].isoformat()
            leads.append(c)
        return {"contacts": leads, "leads": leads, "total": total}

    query = {"owner_id": current_user["_id"], "deleted": {"$ne": True}}

    # Auto-seed agency leads if contacts database is empty
    if db is not None and db.contacts.count_documents(query) == 0:
        for seed_item in DEFAULT_SEEDED_CONTACTS:
            item = dict(seed_item)
            item["owner_id"] = current_user["_id"]
            item["created_at"] = datetime.now(timezone.utc)
            item["updated_at"] = datetime.now(timezone.utc)
            db.contacts.insert_one(item)

    if search:
        query["$or"] = [
            {"first_name": {"$regex": search, "$options": "i"}},
            {"last_name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
        ]
    if tag:
        query["tags"] = tag

    total = db.contacts.count_documents(query)
    skip = (page - 1) * per_page
    contacts_cursor = db.contacts.find(query).sort("created_at", -1).skip(skip).limit(per_page)
    contacts = []
    for c in contacts_cursor:
        c["id"] = str(c.pop("_id"))
        c.pop("owner_id", None)
        if isinstance(c.get("created_at"), datetime):
            c["created_at"] = c["created_at"].isoformat()
        if isinstance(c.get("updated_at"), datetime):
            c["updated_at"] = c["updated_at"].isoformat()
        contacts.append(c)

    # Also include creator's crm_leads if any
    username = current_user.get("username") or current_user.get("email")
    if username:
        lead_docs = list(db.crm_leads.find({"creator_username": username}).sort("created_at", -1).limit(50))
        existing_emails = {c.get("email") for c in contacts if c.get("email")}
        for ld in lead_docs:
            if ld.get("email") and ld.get("email") in existing_emails:
                continue
            ld["id"] = str(ld.pop("_id"))
            if isinstance(ld.get("created_at"), datetime):
                ld["created_at"] = ld["created_at"].isoformat()
            contacts.append(ld)

    return {"contacts": contacts, "total": total}


@router.post("/api/crm/contacts")
async def crm_create_contact(data: dict, current_user: Optional[dict] = Depends(get_optional_user)):
    email = (data.get("email") or "").strip().lower() or None
    phone = (data.get("phone") or "").strip() or None
    if not email and not phone:
        raise HTTPException(400, "Email or phone required")

    first_name = (data.get("first_name") or "").strip()
    last_name = (data.get("last_name") or "").strip()
    full_name = (data.get("name") or f"{first_name} {last_name}".strip() or "Lead").strip()
    if not first_name and full_name:
        parts = full_name.split(" ", 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ""

    now = datetime.now(timezone.utc)
    lead_doc = {
        "creator_username": data.get("creator_username") or (current_user.get("username") if current_user else None) or "admin",
        "first_name": first_name,
        "last_name": last_name,
        "name": full_name,
        "email": email,
        "phone": phone,
        "preferred_comm_method": data.get("preferred_comm_method") or "email",
        "message": data.get("message") or data.get("notes_text") or "",
        "source": data.get("source") or "smart_crm",
        "status": data.get("status") or "new",
        "tags": data.get("tags") or [],
        "created_at": now,
    }
    lead_res = db.crm_leads.insert_one(lead_doc)

    if current_user:
        contact = {
            "owner_id": current_user["_id"],
            "first_name": first_name,
            "last_name": last_name,
            "email": email,
            "phone": phone,
            "company": data.get("company"),
            "job_title": data.get("job_title"),
            "tags": data.get("tags") or [],
            "source": data.get("source") or "smart_crm",
            "notes": [{"text": data.get("notes_text") or data.get("message"), "created_at": now}] if (data.get("notes_text") or data.get("message")) else [],
            "engagement": {"emails_sent": 0, "emails_opened": 0, "emails_clicked": 0, "whatsapp_messages": 0, "sms_messages": 0},
            "status": "active",
            "created_at": now,
            "updated_at": now,
        }
        db.contacts.insert_one(contact)

    lead_doc["id"] = str(lead_res.inserted_id)
    lead_doc.pop("_id", None)
    lead_doc["created_at"] = now.isoformat()
    return {"id": lead_doc["id"], "success": True, "contact": lead_doc}


@router.put("/api/crm/contacts/{contact_id}")
async def crm_update_contact(contact_id: str, data: ContactCreate, current_user: dict = Depends(get_current_user)):
    c = db.contacts.find_one({"_id": ObjectId(contact_id), "owner_id": current_user["_id"]})
    if not c:
        raise HTTPException(404, "Contact not found")
    update = {k: v for k, v in data.model_dump(exclude={"notes_text"}).items() if v is not None}
    update["updated_at"] = datetime.now(timezone.utc)
    db.contacts.update_one({"_id": ObjectId(contact_id)}, {"$set": update})
    return {"success": True}


@router.delete("/api/crm/contacts/{contact_id}")
async def crm_delete_contact(contact_id: str, current_user: dict = Depends(get_current_user)):
    db.contacts.update_one({"_id": ObjectId(contact_id), "owner_id": current_user["_id"]}, {"$set": {"deleted": True}})
    return {"success": True}


@router.post("/api/crm/contacts/import")
async def crm_import_contacts(file: bytes = None, current_user: dict = Depends(get_current_user)):
    # Handled via multipart — simplified endpoint
    return {"imported": 0, "message": "Import endpoint ready — connect file upload"}


@router.post("/api/crm/contacts/export")
async def crm_export_contacts(body: dict = {}, current_user: dict = Depends(get_current_user)):
    from fastapi.responses import StreamingResponse
    import csv
    import io
    query = {"owner_id": current_user["_id"], "deleted": {"$ne": True}}
    if body.get("contact_ids"):
        query["_id"] = {"$in": [ObjectId(x) for x in body["contact_ids"]]}
    contacts = list(db.contacts.find(query))
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["first_name", "last_name", "email", "phone", "company", "job_title", "tags", "source"])
    for c in contacts:
        writer.writerow([c.get("first_name", ""), c.get("last_name", ""), c.get("email", ""), c.get("phone", ""), c.get("company", ""), c.get("job_title", ""), ",".join(c.get("tags", [])), c.get("source", "")])
    output.seek(0)
    return StreamingResponse(io.BytesIO(output.getvalue().encode()), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=contacts.csv"})


@router.get("/api/crm/contacts/{contact_id}/messages")
async def crm_contact_messages(contact_id: str, current_user: dict = Depends(get_current_user)):
    msgs = list(db.crm_messages.find({"contact_id": ObjectId(contact_id), "owner_id": current_user["_id"]}).sort("created_at", -1).limit(100))
    for m in msgs:
        m["id"] = str(m.pop("_id"))
        m.pop("owner_id", None)
        m.pop("contact_id", None)
        if isinstance(m.get("created_at"), datetime):
            m["created_at"] = m["created_at"].isoformat()
    return {"messages": list(reversed(msgs))}


# Legacy /api/crm/campaigns routes removed here — handled by backend/routes/crm_smart.py


# ============== CRM — MESSAGING ==============

class DirectMessage(BaseModel):
    contact_id: Optional[str] = None
    channel: str  # whatsapp, sms, email
    body: str
    subject: Optional[str] = None


class DirectMessageDirect(BaseModel):
    channel: str
    to: str  # phone or email
    body: str
    subject: Optional[str] = None


async def dispatch_crm_channel_message(to: str, body: str, channel: str, subject: Optional[str] = None):
    """Dispatch CRM message using TuneMavens providers: Resend (email) or Meta/wa.me (whatsapp)."""
    ch = (channel or "").strip().lower()
    if ch == "email":
        try:
            from account_setup import send_email
            status_val = send_email(
                to=to,
                subject=subject or "Intermaven Message",
                html=f"<p>{body}</p>",
                text=body,
                event_type="crm_direct_message",
            )
            return {"success": status_val == "sent", "status": status_val, "provider": "resend"}
        except Exception as e:
            return {"success": False, "error": str(e)}
    if ch == "whatsapp":
        try:
            from services.whatsapp_service import send_whatsapp
            wa_res = send_whatsapp(phone=to, message=body, event_type="crm_direct_message")
            return {
                "success": wa_res.get("status") in ("sent", "staged"),
                "status": wa_res.get("status"),
                "provider": wa_res.get("provider"),
                "direct_url": wa_res.get("direct_url"),
                "provider_id": wa_res.get("provider_msg_id") or wa_res.get("comm_id"),
            }
        except Exception as e:
            return {"success": False, "error": str(e)}
    return {"success": False, "error": "SMS is disabled; only Email (Resend) and WhatsApp (Meta / wa.me) are supported."}


@router.post("/api/crm/messages/send")
async def crm_send_message(data: DirectMessage, current_user: dict = Depends(get_current_user)):
    contact = db.contacts.find_one({"_id": ObjectId(data.contact_id), "owner_id": current_user["_id"]})
    if not contact:
        raise HTTPException(404, "Contact not found")

    to = contact.get("phone") if data.channel == "whatsapp" else contact.get("email")
    if not to:
        raise HTTPException(400, f"Contact has no {data.channel} address")

    result = await dispatch_crm_channel_message(to, data.body, data.channel, subject=data.subject)

    msg_record = {
        "owner_id": current_user["_id"],
        "contact_id": ObjectId(data.contact_id),
        "channel": data.channel,
        "direction": "outbound",
        "to": to,
        "body": data.body,
        "status": result.get("status") or ("sent" if result.get("success") else "failed"),
        "provider": result.get("provider"),
        "provider_id": result.get("provider_id"),
        "direct_url": result.get("direct_url"),
        "created_at": datetime.now(timezone.utc)
    }
    db.crm_messages.insert_one(msg_record)

    if result.get("success"):
        inc_field = "engagement.whatsapp_messages" if data.channel == "whatsapp" else "engagement.emails_sent"
        db.contacts.update_one({"_id": ObjectId(data.contact_id)}, {"$inc": {inc_field: 1}})

    return {"success": result.get("success"), "error": result.get("error"), "direct_url": result.get("direct_url")}


@router.post("/api/crm/messages/send-direct")
async def crm_send_direct(data: DirectMessageDirect, current_user: dict = Depends(get_current_user)):
    result = await dispatch_crm_channel_message(data.to, data.body, data.channel, subject=data.subject)

    db.crm_messages.insert_one({
        "owner_id": current_user["_id"],
        "contact_id": None,
        "channel": data.channel,
        "direction": "outbound",
        "to": data.to,
        "body": data.body,
        "status": result.get("status") or ("sent" if result.get("success") else "failed"),
        "provider": result.get("provider"),
        "provider_id": result.get("provider_id"),
        "direct_url": result.get("direct_url"),
        "created_at": datetime.now(timezone.utc)
    })
    return {"success": result.get("success"), "error": result.get("error"), "direct_url": result.get("direct_url")}


@router.get("/api/crm/messages/recent")
async def crm_recent_messages(current_user: dict = Depends(get_current_user)):
    msgs = list(db.crm_messages.find({"owner_id": current_user["_id"]}).sort("created_at", -1).limit(20))
    for m in msgs:
        m["id"] = str(m.pop("_id"))
        m.pop("owner_id", None)
        if m.get("contact_id"):
            m["contact_id"] = str(m["contact_id"])
        if isinstance(m.get("created_at"), datetime):
            m["created_at"] = m["created_at"].isoformat()
    return {"messages": msgs}


@router.post("/api/crm/whatsapp/webhook")
async def whatsapp_inbound_webhook(request_data: dict):
    """Receives inbound WhatsApp replies (Meta Cloud API webhook)."""
    from_number = (request_data.get("from") or request_data.get("From") or "").replace("whatsapp:", "")
    body = request_data.get("body") or request_data.get("Body") or ""
    channel = "whatsapp"

    contact = db.contacts.find_one({"phone": from_number}) if from_number else None

    msg_record = {
        "channel": channel,
        "direction": "inbound",
        "from": from_number,
        "body": body,
        "contact_id": contact["_id"] if contact else None,
        "owner_id": contact.get("owner_id") if contact else None,
        "created_at": datetime.now(timezone.utc)
    }
    db.crm_messages.insert_one(msg_record)

    if contact:
        db.contacts.update_one({"_id": contact["_id"]}, {"$inc": {"engagement.whatsapp_messages": 1}})

    return {"success": True}


# ============== CRM — PARTNER WEBHOOK INGESTION ==============

class IngestPayload(BaseModel):
    partner_id: str
    event_type: str
    client_email: str
    client_name: Optional[str] = None
    client_phone: Optional[str] = None
    payload: dict


@router.post("/api/crm/ingest")
async def crm_partner_ingest(
    data: IngestPayload,
    x_partner_client_id: Optional[str] = Header(None, alias="X-Partner-Client-ID"),
    x_partner_client_secret: Optional[str] = Header(None, alias="X-Partner-Client-Secret")
):
    if db is None:
        raise HTTPException(status_code=503, detail="Database unavailable")

    # 1. Authenticate partner headers
    if not x_partner_client_id or not x_partner_client_secret:
        raise HTTPException(status_code=401, detail="Authentication credentials missing")

    client = ALLOWED_CLIENTS.get(x_partner_client_id)
    if not client or client.get("client_secret") != x_partner_client_secret:
        raise HTTPException(status_code=401, detail="Invalid partner credentials")

    if data.partner_id != x_partner_client_id:
        raise HTTPException(status_code=400, detail="Partner ID mismatch")

    # 2. Resolve default owner_id (admin or first user)
    admin_user = db.users.find_one({"$or": [{"role": "admin"}, {"is_admin": True}]})
    if not admin_user:
        admin_user = db.users.find_one({})  # fallback
    owner_id = admin_user["_id"] if admin_user else None

    # 3. Handle client matching & contact resolution
    email_lower = data.client_email.lower()
    contact = db.contacts.find_one({"email": email_lower})

    if contact:
        contact_id = contact["_id"]
        # Update missing fields
        update_fields = {}
        if not contact.get("phone") and data.client_phone:
            update_fields["phone"] = data.client_phone
        
        # Merge names if name is empty in DB
        if not contact.get("first_name") and data.client_name:
            parts = data.client_name.strip().split(" ", 1)
            update_fields["first_name"] = parts[0]
            if len(parts) > 1 and not contact.get("last_name"):
                update_fields["last_name"] = parts[1]

        # Update tags to include partner sync reference
        tags = contact.get("tags") or []
        sync_tag = f"partner_{data.partner_id}"
        if "partner_sync" not in tags:
            tags.append("partner_sync")
        if sync_tag not in tags:
            tags.append(sync_tag)
        update_fields["tags"] = tags
        update_fields["updated_at"] = datetime.now(timezone.utc)

        db.contacts.update_one({"_id": contact_id}, {"$set": update_fields})
    else:
        # Create a new contact
        first_name = ""
        last_name = ""
        if data.client_name:
            parts = data.client_name.strip().split(" ", 1)
            first_name = parts[0]
            if len(parts) > 1:
                last_name = parts[1]

        new_contact = {
            "owner_id": owner_id,
            "first_name": first_name,
            "last_name": last_name,
            "email": email_lower,
            "phone": data.client_phone,
            "company": "",
            "job_title": "",
            "tags": ["partner_sync", f"partner_{data.partner_id}"],
            "source": "partner_site",
            "notes": [],
            "engagement": {
                "emails_sent": 0, "emails_opened": 0, "emails_clicked": 0,
                "whatsapp_messages": 0, "sms_messages": 0
            },
            "status": "active",
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc),
        }
        res = db.contacts.insert_one(new_contact)
        contact_id = res.inserted_id

    # 4. Insert dynamic lead event in crm_leads collection
    lead_record = {
        "contact_id": contact_id,
        "partner_id": data.partner_id,
        "event_type": data.event_type,
        "payload": data.payload,
        "status": "new",
        "created_at": datetime.now(timezone.utc)
    }
    db.crm_leads.insert_one(lead_record)

    return {
        "success": True,
        "contact_id": str(contact_id),
        "message": f"Successfully ingested event '{data.event_type}' for {email_lower}"
    }
