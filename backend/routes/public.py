from datetime import datetime, timezone
from typing import Optional, List
import uuid
from bson import ObjectId

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr

from config import db
from services.crm_ingest import sync_lead_to_smart_crm
from utils import get_current_user

router = APIRouter(tags=["public"])


# ============== NEWSLETTER ==============

class NewsletterSubscribe(BaseModel):
    email: EmailStr


@router.post("/api/newsletter/subscribe")
async def subscribe_newsletter(data: NewsletterSubscribe):
    existing = db.newsletter_subscribers.find_one({"email": data.email.lower()})
    if existing:
        return {"success": True, "message": "Already subscribed"}

    db.newsletter_subscribers.insert_one({
        "email": data.email.lower(),
        "subscribed_at": datetime.now(timezone.utc),
        "status": "active"
    })

    sync_lead_to_smart_crm(
        email=data.email,
        source="Stay in the Loop (Newsletter)",
        system_key="inbound_newsletter",
        group_name="Stay in the Loop (Newsletter)",
        group_description="Subscribers from the Intermaven 'Stay in the loop' newsletter form.",
        list_type="newsletter",
    )

    return {"success": True, "message": "Successfully subscribed"}


# ============== CONTACT INQUIRIES ==============

class ContactInquiry(BaseModel):
    name: str
    email: EmailStr
    message: str


@router.post("/api/public/contact")
async def submit_contact_inquiry(data: ContactInquiry):
    clean_name = data.name.strip()
    clean_message = data.message.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Full name is required")
    if not clean_message:
        raise HTTPException(status_code=400, detail="Message is required")

    now = datetime.now(timezone.utc)
    if db is not None:
        db.contact_messages.insert_one({
            "name": clean_name,
            "email": data.email.lower(),
            "message": clean_message,
            "source": "About Page Contact Form",
            "status": "new",
            "created_at": now,
        })

    sync_lead_to_smart_crm(
        email=data.email,
        name=clean_name,
        source="About Page Contact Form",
        system_key="inbound_contact_inquiries",
        group_name="Contact Form Inquiries",
        group_description="Inbound messages submitted via the Intermaven About page contact form.",
        list_type="contact_inquiry",
        notes=clean_message,
    )

    return {"success": True, "message": "Message received! We'll get back to you shortly."}


# ============== BETA SIGNUPS ==============

class BetaSignup(BaseModel):
    app_id: str  # 'epk', 'lead_gen', 'pos'
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    preferred_channel: str  # 'email', 'whatsapp', 'sms'
    portal: Optional[str] = "music"


@router.post("/api/beta/signup")
async def signup_beta(data: BetaSignup):
    if data.preferred_channel == 'email' and not data.email:
        raise HTTPException(status_code=400, detail="Email required for email notifications")
    if data.preferred_channel in ['whatsapp', 'sms'] and not data.phone:
        raise HTTPException(status_code=400, detail="Phone required for WhatsApp/SMS notifications")

    query = {"app_id": data.app_id}
    if data.email:
        query["email"] = data.email.lower()
    elif data.phone:
        query["phone"] = data.phone

    existing = db.beta_signups.find_one(query)
    if existing:
        return {"success": True, "message": "Already on waitlist"}

    signup_data = {
        "app_id": data.app_id,
        "email": data.email.lower() if data.email else None,
        "phone": data.phone,
        "preferred_channel": data.preferred_channel,
        "portal": data.portal,
        "status": "waiting",
        "created_at": datetime.now(timezone.utc)
    }

    db.beta_signups.insert_one(signup_data)

    sync_lead_to_smart_crm(
        email=data.email,
        phone=data.phone,
        source=f"Beta Signup ({data.app_id})",
        system_key="inbound_beta_waitlist",
        group_name="Beta Waitlist Signups",
        group_description="Users who signed up for beta app access.",
        list_type=f"beta_{data.app_id}",
    )

    return {"success": True, "message": "Successfully joined waitlist"}


@router.get("/api/beta/status/{app_id}")
async def get_beta_status(app_id: str, email: Optional[str] = None, phone: Optional[str] = None):
    query = {"app_id": app_id}
    if email:
        query["email"] = email.lower()
    elif phone:
        query["phone"] = phone
    else:
        raise HTTPException(status_code=400, detail="Email or phone required")

    signup = db.beta_signups.find_one(query)
    if not signup:
        return {"signed_up": False}

    return {
        "signed_up": True,
        "status": signup.get("status", "waiting"),
        "created_at": signup.get("created_at").isoformat() if isinstance(signup.get("created_at"), datetime) else None
    }


# ============== SUPPORT TICKETS ==============

class SupportTicketCreate(BaseModel):
    subject: str
    message: str
    category: str = "general"  # general, billing, technical, ai-tools
    preferred_channel: str = "email"  # email, whatsapp, sms
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    user_id: Optional[str] = None
    client_name: Optional[str] = None
    attachments: Optional[List[str]] = None


class TicketMessage(BaseModel):
    ticket_id: str
    message: str
    sender: str = "user"  # user, ai, admin


def generate_ai_ticket_response(subject: str, message: str, category: str) -> str:
    """Generate automated AI response based on ticket content"""
    message_lower = message.lower()

    if category == "billing" or any(word in message_lower for word in ['credit', 'payment', 'mpesa', 'refund', 'charge']):
        return """Thank you for reaching out about billing. I'm reviewing your account now.

**Common solutions:**
- Credits are added instantly after payment confirmation
- Check your transaction history in Dashboard â†’ Settings â†’ Billing
- If payment failed, try again or use a different payment method

I'll investigate your specific case and respond within 24 hours via your preferred channel. If this is urgent, please reply with "URGENT" and I'll escalate immediately.

â€” Maven, AI Support"""

    if category == "technical" or any(word in message_lower for word in ['error', 'bug', 'broken', 'not working', "doesn't work", 'issue']):
        return """I see you're experiencing a technical issue. Let me help troubleshoot.

**Quick fixes to try:**
1. Clear your browser cache and cookies
2. Try a different browser (Chrome recommended)
3. Log out and log back in
4. Check if the issue persists on mobile

Please share:
- Which browser/device you're using
- Any error messages you see
- Steps to reproduce the issue

I'm analyzing the system logs now and will follow up shortly.

â€” Maven, AI Support"""

    if category == "ai-tools" or any(word in message_lower for word in ['brand kit', 'music bio', 'social ai', 'sync pitch', 'generate']):
        return """Thanks for your question about our AI tools!

**Quick tips:**
- Each tool has specific input requirements for best results
- More detailed inputs = better outputs
- You can regenerate if the first result isn't perfect

**Credit costs:**
- Brand Kit: 10 credits
- Music Bio: 15 credits
- Social AI: Free
- Sync Pitch: 20 credits
- Pitch Deck: 18 credits

Let me know which specific tool you need help with, and I'll provide detailed guidance.

â€” Maven, AI Support"""

    return """Thank you for contacting Intermaven support. I've received your message and am reviewing it now.

I'll analyze your request and provide a detailed response within 24 hours via your preferred communication channel.

If this is urgent, please reply with "URGENT" to escalate.

In the meantime, you might find answers in:
- Our Help Center: /help
- Community Forum: /forum

â€” Maven, AI Support"""


@router.post("/api/support/tickets")
async def create_support_ticket(data: SupportTicketCreate):
    if data.preferred_channel == 'email' and not data.email:
        raise HTTPException(status_code=400, detail="Email required for email communication")
    if data.preferred_channel in ['whatsapp', 'sms'] and not data.phone:
        raise HTTPException(status_code=400, detail="Phone required for WhatsApp/SMS communication")

    ticket_count = db.support_tickets.count_documents({}) + 1
    ticket_id = f"TKT-{ticket_count:06d}"

    ticket_data = {
        "ticket_id": ticket_id,
        "subject": data.subject,
        "category": data.category,
        "status": "open",
        "priority": "normal",
        "preferred_channel": data.preferred_channel,
        "email": data.email.lower() if data.email else None,
        "phone": data.phone,
        "user_id": data.user_id,
        "client_name": data.client_name,
        "attachments": data.attachments or [],
        "messages": [
            {
                "sender": "user",
                "message": data.message,
                "timestamp": datetime.now(timezone.utc)
            }
        ],
        "ai_handled": True,
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }

    db.support_tickets.insert_one(ticket_data)

    sync_lead_to_smart_crm(
        email=data.email,
        name=data.client_name,
        phone=data.phone,
        source=f"Support Ticket ({data.category})",
        system_key="inbound_support_leads",
        group_name="Support & Help Inquiries",
        group_description="Users who submitted support or help inquiries.",
        list_type="support",
        notes=data.subject,
    )

    ai_response = generate_ai_ticket_response(data.subject, data.message, data.category)

    db.support_tickets.update_one(
        {"ticket_id": ticket_id},
        {
            "$push": {
                "messages": {
                    "sender": "ai",
                    "message": ai_response,
                    "timestamp": datetime.now(timezone.utc)
                }
            },
            "$set": {"status": "in_progress", "updated_at": datetime.now(timezone.utc)}
        }
    )

    # CRM Synchronization (Contact & Lead Ingestion)
    if data.email:
        try:
            email_lower = data.email.lower()
            contact = db.contacts.find_one({"email": email_lower})
            
            # Resolve owner (admin or first user)
            admin_user = db.users.find_one({"$or": [{"role": "admin"}, {"is_admin": True}]})
            if not admin_user:
                admin_user = db.users.find_one({})
            owner_id = admin_user["_id"] if admin_user else None
            
            contact_id = None
            if contact:
                contact_id = contact["_id"]
                update_fields = {}
                if not contact.get("phone") and data.phone:
                    update_fields["phone"] = data.phone
                
                # Merge name if empty
                if not contact.get("first_name") and data.client_name:
                    parts = data.client_name.strip().split(" ", 1)
                    update_fields["first_name"] = parts[0]
                    if len(parts) > 1 and not contact.get("last_name"):
                        update_fields["last_name"] = parts[1]
                        
                tags = contact.get("tags") or []
                if "support_ticket" not in tags:
                    tags.append("support_ticket")
                    update_fields["tags"] = tags
                    
                if update_fields:
                    update_fields["updated_at"] = datetime.now(timezone.utc)
                    db.contacts.update_one({"_id": contact_id}, {"$set": update_fields})
            else:
                first_name = "Support"
                last_name = "User"
                if data.client_name:
                    parts = data.client_name.strip().split(" ", 1)
                    first_name = parts[0]
                    if len(parts) > 1:
                        last_name = parts[1]
                elif data.user_id:
                    try:
                        user_record = db.users.find_one({"_id": ObjectId(data.user_id)})
                        if user_record:
                            first_name = user_record.get("first_name", "")
                            last_name = user_record.get("last_name", "")
                    except Exception:
                        pass
                
                new_contact = {
                    "owner_id": owner_id,
                    "first_name": first_name,
                    "last_name": last_name,
                    "email": email_lower,
                    "phone": data.phone,
                    "company": "",
                    "job_title": "",
                    "tags": ["support_ticket"],
                    "source": "support_portal",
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

            # Insert a lead event in crm_leads
            lead_record = {
                "contact_id": contact_id,
                "partner_id": "intermaven_support",
                "event_type": "ticket_created",
                "payload": {
                    "ticket_id": ticket_id,
                    "subject": data.subject,
                    "category": data.category,
                    "description": data.message,
                    "status": "in_progress",
                    "has_attachments": bool(data.attachments)
                },
                "status": "new",
                "created_at": datetime.now(timezone.utc)
            }
            db.crm_leads.insert_one(lead_record)
        except Exception as crm_err:
            # Prevent CRM sync failures from blocking support ticket logging
            print(f"CRM sync error in create_support_ticket: {crm_err}")

    return {
        "success": True,
        "ticket_id": ticket_id,
        "message": "Support ticket created. Our AI assistant is reviewing your request.",
        "ai_response": ai_response
    }


@router.get("/api/support/tickets/{ticket_id}")
async def get_ticket(ticket_id: str):
    ticket = db.support_tickets.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    if isinstance(ticket.get("created_at"), datetime):
        ticket["created_at"] = ticket["created_at"].isoformat()
    if isinstance(ticket.get("updated_at"), datetime):
        ticket["updated_at"] = ticket["updated_at"].isoformat()
    for msg in ticket.get("messages", []):
        if isinstance(msg.get("timestamp"), datetime):
            msg["timestamp"] = msg["timestamp"].isoformat()

    return ticket


@router.post("/api/support/tickets/{ticket_id}/reply")
async def reply_to_ticket(ticket_id: str, data: TicketMessage):
    ticket = db.support_tickets.find_one({"ticket_id": ticket_id})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    db.support_tickets.update_one(
        {"ticket_id": ticket_id},
        {
            "$push": {
                "messages": {
                    "sender": data.sender,
                    "message": data.message,
                    "timestamp": datetime.now(timezone.utc)
                }
            },
            "$set": {"updated_at": datetime.now(timezone.utc)}
        }
    )

    return {"success": True, "message": "Reply added"}


@router.post("/api/support/tickets/{ticket_id}/resolve")
async def resolve_ticket(ticket_id: str):
    ticket = db.support_tickets.find_one({"ticket_id": ticket_id})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    db.support_tickets.update_one(
        {"ticket_id": ticket_id},
        {
            "$set": {
                "status": "resolved",
                "resolved_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc)
            }
        }
    )

    forum_post = {
        "title": f"Resolved: {ticket['subject']}",
        "category": ticket["category"],
        "content": ticket["messages"],
        "source": "support_ticket",
        "ticket_id": ticket_id,
        "author": "Intermaven Support",
        "author_role": "Admin",
        "status": "published",
        "created_at": datetime.now(timezone.utc)
    }
    db.forum_posts.insert_one(forum_post)

    return {"success": True, "message": "Ticket resolved and posted to forum"}


@router.get("/api/support/tickets")
async def list_user_tickets(email: Optional[str] = None, phone: Optional[str] = None):
    query = {}
    if email:
        query["email"] = email.lower()
    elif phone:
        query["phone"] = phone
    else:
        raise HTTPException(status_code=400, detail="Email or phone required")

    tickets = list(db.support_tickets.find(query, {"_id": 0}).sort("created_at", -1).limit(50))

    for ticket in tickets:
        if isinstance(ticket.get("created_at"), datetime):
            ticket["created_at"] = ticket["created_at"].isoformat()
        if isinstance(ticket.get("updated_at"), datetime):
            ticket["updated_at"] = ticket["updated_at"].isoformat()

    return {"tickets": tickets}


@router.get("/api/forum/posts")
async def list_forum_posts(category: Optional[str] = None):
    query = {"status": "published"}
    if category:
        query["category"] = category
    posts = list(db.forum_posts.find(query).sort("created_at", -1).limit(50))
    for post in posts:
        post["_id"] = str(post["_id"])
        if isinstance(post.get("created_at"), datetime):
            post["created_at"] = post["created_at"].isoformat()
        if "slug" not in post:
            post["slug"] = f"ticket-{post.get('ticket_id')}"
    return {"posts": posts}


@router.get("/api/forum/posts/{slug}")
async def get_forum_post(slug: str):
    query = {"slug": slug, "status": "published"}
    if slug.startswith("ticket-"):
        ticket_id = slug.replace("ticket-", "")
        query = {"ticket_id": ticket_id, "status": "published"}
    
    post = db.forum_posts.find_one(query)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    post["_id"] = str(post["_id"])
    if isinstance(post.get("created_at"), datetime):
        post["created_at"] = post["created_at"].isoformat()
    return post


# ============== ARTICLE & BLOG COMMENTS ==============

class ArticleCommentCreate(BaseModel):
    target_type: str = "article"  # "article" or "blog"
    slug: str
    text: str


@router.get("/api/comments")
async def list_comments(slug: str, target_type: str = "article"):
    """List persisted comments for a help/forum article or blog post."""
    t_type = target_type if target_type in ("article", "blog") else "article"
    rows = list(
        db.article_comments.find({"target_type": t_type, "slug": slug})
        .sort("created_at", 1)
        .limit(200)
    )
    comments = []
    for row in rows:
        created = row.get("created_at")
        comments.append({
            "id": row.get("id") or str(row.get("_id")),
            "target_type": row.get("target_type", t_type),
            "slug": row.get("slug", slug),
            "author": row.get("author", "Member"),
            "author_role": row.get("author_role", "Member"),
            "text": row.get("text", ""),
            "created_at": created.isoformat() if isinstance(created, datetime) else str(created or ""),
        })
    return {"comments": comments}


@router.post("/api/comments")
async def create_comment(payload: ArticleCommentCreate, current_user: dict = Depends(get_current_user)):
    """Create a comment on an article or blog post (registered users only)."""
    t_type = payload.target_type.strip().lower()
    if t_type not in ("article", "blog"):
        raise HTTPException(status_code=400, detail="target_type must be 'article' or 'blog'")
    slug = payload.slug.strip()
    text = payload.text.strip()
    if not slug:
        raise HTTPException(status_code=400, detail="slug is required")
    if not text:
        raise HTTPException(status_code=400, detail="Comment text cannot be empty")
    if len(text) > 2000:
        raise HTTPException(status_code=400, detail="Comment text cannot exceed 2000 characters")

    full_name = f"{current_user.get('first_name', '')} {current_user.get('last_name', '')}".strip()
    author = full_name or current_user.get("name") or current_user.get("email", "Member").split("@")[0]
    now = datetime.now(timezone.utc)
    doc = {
        "id": str(uuid.uuid4()),
        "target_type": t_type,
        "slug": slug,
        "user_id": current_user.get("user_id") or str(current_user.get("_id", "")),
        "author": author,
        "author_role": current_user.get("persona") or current_user.get("role") or "Member",
        "text": text,
        "created_at": now,
    }
    db.article_comments.insert_one(doc)
    return {
        "success": True,
        "comment": {
            "id": doc["id"],
            "target_type": doc["target_type"],
            "slug": doc["slug"],
            "author": doc["author"],
            "author_role": doc["author_role"],
            "text": doc["text"],
            "created_at": now.isoformat(),
        },
    }

