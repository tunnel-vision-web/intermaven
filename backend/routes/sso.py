import base64
import datetime
from datetime import timedelta, timezone
import hashlib
import logging
import uuid
from fastapi import APIRouter, Depends, HTTPException, Request, Response, Form
from fastapi.responses import RedirectResponse
from jose import jwt
from pydantic import BaseModel
from bson import ObjectId

from config import db, JWT_SECRET, JWT_ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES
from utils import (
    get_current_user,
    create_access_token,
    serialize_user,
    normalize_role,
    deduplicate,
    compute_is_admin,
    VALID_CANONICAL_ROLES,
    CREATIVE_PERSONAS,
    SYSTEM_ADMIN_ROLES,
)

router = APIRouter(prefix="/api/auth/sso", tags=["sso"])
sso_api_router = APIRouter(prefix="/api/sso", tags=["sso"])
logger = logging.getLogger("intermaven.sso")

# Pre-configured list of allowed partner clients (first-party/partner domains)
ALLOWED_CLIENTS = {
    "intermaven": {
        "client_secret": "intermaven_parent_secret_2026",
        "redirect_uris": [
            "http://localhost:3005/callback",
            "http://127.0.0.1:3005/callback",
            "https://intermaven.io/callback",
            "https://www.intermaven.io/callback",
        ]
    },
    "tunemavens": {
        "client_secret": "tunemavens_secret_2026",
        "redirect_uris": [
            "http://localhost:3000/callback",
            "http://127.0.0.1:3000/callback",
            "https://tunemavens.com/callback",
            "https://www.tunemavens.com/callback",
        ]
    },
    "tunestream": {
        "client_secret": "tunestream_secret_2026",
        "redirect_uris": [
            "http://localhost:3001/callback",
            "http://127.0.0.1:3001/callback",
            "https://tunestream.co/callback",
            "https://www.tunestream.co/callback",
        ]
    },
    "syncmavens": {
        "client_secret": "syncmavens_secret_2026",
        "redirect_uris": [
            "http://localhost:3002/callback",
            "http://127.0.0.1:3002/callback",
            "https://syncmavens.com/callback",
            "https://www.syncmavens.com/callback",
        ]
    },
    "atltvmount": {
        "client_secret": "atltvmount_secret_secure_2026",
        "redirect_uris": [
            "http://localhost:3000/auth/callback",
            "http://localhost:5000/auth/callback",
            "http://localhost:5173/auth/callback",
            "http://127.0.0.1:8090/api/oauth2-callback/intermaven",
            "https://atltvmountpro.com/api/oauth2-callback/intermaven"
        ]
    },
    "intermaven_agency": {
        "client_secret": "agency_super_secret_2026",
        "redirect_uris": [
            "http://localhost:8080/api/auth/sso/callback",
            "http://127.0.0.1:8080/api/auth/sso/callback"
        ]
    }
}

class AuthorizeRequest(BaseModel):
    client_id: str
    redirect_uri: str
    state: str | None = None
    code_challenge: str | None = None
    code_challenge_method: str | None = None  # "S256" or "plain"

class AuthorizeResponse(BaseModel):
    redirect_url: str

def verify_pkce(verifier: str, challenge: str, method: str) -> bool:
    if not challenge:
        return True
    if method == "plain" or not method:
        return verifier == challenge
    if method == "S256":
        # SHA256 hashing of verifier code
        sha = hashlib.sha256(verifier.encode('ascii')).digest()
        # base64url encoding without padding
        calculated = base64.urlsafe_b64encode(sha).decode('ascii').rstrip('=')
        return calculated == challenge
    return False

@router.post("/authorize", response_model=AuthorizeResponse)
async def sso_authorize(req: AuthorizeRequest, current_user: dict = Depends(get_current_user)):
    """
    Called by the frontend authorization screen once the user approves (or auto-approved).
    Generates a short-lived authorization code and returns the redirect URL.
    """
    if db is None:
        raise HTTPException(status_code=503, detail="Database unavailable")

    client = ALLOWED_CLIENTS.get(req.client_id)
    if not client:
        raise HTTPException(status_code=400, detail="Invalid client_id")

    if req.redirect_uri not in client["redirect_uris"]:
        raise HTTPException(status_code=400, detail="Invalid redirect_uri")

    # Generate a secure short-lived authorization code
    auth_code = f"ac_{uuid.uuid4().hex}"
    expires_at = datetime.datetime.now(timezone.utc) + timedelta(minutes=5)

    # Store authorization code state in MongoDB
    db.oauth_codes.insert_one({
        "code": auth_code,
        "client_id": req.client_id,
        "user_id": current_user["_id"],
        "redirect_uri": req.redirect_uri,
        "code_challenge": req.code_challenge,
        "code_challenge_method": req.code_challenge_method,
        "expires_at": expires_at
    })

    # Build standard OAuth2 redirect callback URL
    query_params = f"code={auth_code}"
    if req.state:
        query_params += f"&state={req.state}"
        
    redirect_url = f"{req.redirect_uri}?{query_params}" if "?" not in req.redirect_uri else f"{req.redirect_uri}&{query_params}"

    return AuthorizeResponse(redirect_url=redirect_url)

@router.post("/token")
async def sso_token(
    request: Request,
    grant_type: str = Form(...),
    code: str = Form(...),
    redirect_uri: str = Form(...),
    client_id: str = Form(...),
    code_verifier: str | None = Form(None),
    client_secret: str | None = Form(None)
):
    """
    Token exchange endpoint (Form urlencoded). Validates auth code & PKCE verifiers,
    returning standard access_token + OpenID Connect id_token.
    """
    if db is None:
        raise HTTPException(status_code=503, detail="Database unavailable")

    if grant_type != "authorization_code":
        raise HTTPException(status_code=400, detail="Unsupported grant_type")

    client = ALLOWED_CLIENTS.get(client_id)
    if not client:
        raise HTTPException(status_code=400, detail="Invalid client_id")

    # Validate client credentials if secret is provided (PocketBase often passes it)
    if client_secret and client_secret != client["client_secret"]:
        raise HTTPException(status_code=401, detail="Invalid client_secret")

    # Find the authorization code
    code_record = db.oauth_codes.find_one({"code": code, "client_id": client_id})
    if not code_record:
        raise HTTPException(status_code=400, detail="Invalid or expired authorization code")

    # Ensure code hasn't expired
    if code_record["expires_at"].replace(tzinfo=timezone.utc) < datetime.datetime.now(timezone.utc):
        db.oauth_codes.delete_one({"_id": code_record["_id"]})
        raise HTTPException(status_code=400, detail="Authorization code expired")

    # Verify redirect_uri matches authorization request
    if redirect_uri != code_record["redirect_uri"]:
        raise HTTPException(status_code=400, detail="redirect_uri mismatch")

    # Verify PKCE if a challenge was stored
    stored_challenge = code_record.get("code_challenge")
    if stored_challenge:
        if not code_verifier:
            raise HTTPException(status_code=400, detail="code_verifier required for PKCE")
        method = code_record.get("code_challenge_method") or "S256"
        if not verify_pkce(code_verifier, stored_challenge, method):
            raise HTTPException(status_code=400, detail="Invalid code_verifier")

    # Auth code can only be used once, delete it immediately
    db.oauth_codes.delete_one({"_id": code_record["_id"]})

    # Fetch target user profile
    user = db.users.find_one({"_id": ObjectId(code_record["user_id"])})
    if not user:
        raise HTTPException(status_code=400, detail="User not found")
    if user.get("logged_out_at"):
        raise HTTPException(status_code=401, detail="User session was logged out")

    # Issue standard JWT access token
    access_token = create_access_token(data={"sub": str(user["_id"])})

    # Build OIDC id_token containing profile claims
    base_url = str(request.base_url).rstrip("/")
    now = datetime.datetime.now(timezone.utc)
    id_token_payload = {
        "iss": base_url,
        "sub": str(user["_id"]),
        "aud": client_id,
        "exp": now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        "iat": now,
        "auth_time": int(now.timestamp()),
        "email": user.get("email", ""),
        "email_verified": True,
        "name": f"{user.get('first_name', '')} {user.get('last_name', '')}".strip() or user.get("email"),
        "given_name": user.get("first_name", ""),
        "family_name": user.get("last_name", "")
    }
    id_token = jwt.encode(id_token_payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

    return {
        "access_token": access_token,
        "id_token": id_token,
        "token_type": "Bearer",
        "expires_in": ACCESS_TOKEN_EXPIRE_MINUTES * 60
    }

@sso_api_router.get("/userinfo")
@router.get("/userinfo")
async def sso_userinfo(current_user: dict = Depends(get_current_user)):
    """
    Standard OIDC UserInfo endpoint. Returns verified profile details including role/roles/is_admin.
    """
    public = serialize_user(current_user)
    return {
        "sub": str(current_user["_id"]),
        "email": public["email"],
        "email_verified": True,
        "name": f"{public['first_name']} {public['last_name']}".strip() or public["email"],
        "given_name": public["first_name"],
        "family_name": public["last_name"],
        "portal": public["portal"],
        "plan": public["plan"],
        "role": public["role"],
        "roles": public["roles"],
        "is_admin": public["is_admin"],
        "admin_role": public["admin_role"],
    }


class SwitchRoleRequest(BaseModel):
    role: str


@sso_api_router.post("/switch-role")
@router.post("/switch-role")
def switch_active_role(payload: SwitchRoleRequest, current_user: dict = Depends(get_current_user)):
    """Strict role switching: admins may switch to any canonical role; non-admins only to onboarded roles."""
    raw_role = (payload.role or "").lower().strip()
    target_role = "admin" if raw_role in SYSTEM_ADMIN_ROLES else normalize_role(raw_role)

    # 1. Validate against Intermaven's canonical persona set
    if target_role not in VALID_CANONICAL_ROLES:
        raise HTTPException(status_code=400, detail=f"Invalid persona role '{payload.role}'")

    # 2. Compute verified admin status from DB user (never from request payload)
    raw_roles = list(current_user.get("roles") or [current_user.get("role") or current_user.get("persona") or "creator"])
    is_admin = compute_is_admin(current_user)
    allowed_roles = deduplicate([
        "admin" if str(r).lower().strip() in SYSTEM_ADMIN_ROLES else normalize_role(str(r))
        for r in raw_roles
        if str(r).strip()
    ])

    # 3. Enforce Rule 1 & Rule 2
    if is_admin:
        if "admin" not in allowed_roles:
            allowed_roles.append("admin")
        update_fields: dict = {"role": target_role, "roles": allowed_roles, "is_admin": True}
    else:
        if target_role == "admin":
            raise HTTPException(status_code=403, detail="Only administrators can switch to the admin role.")
        if target_role not in allowed_roles:
            raise HTTPException(status_code=403, detail=f"You have not onboarded for the '{target_role}' role.")
        update_fields = {"role": target_role, "roles": allowed_roles}

    if target_role != "admin":
        update_fields["persona"] = target_role
        if target_role in CREATIVE_PERSONAS:
            update_fields["portal"] = "music"
        elif target_role != "affiliate":
            update_fields["portal"] = "business"

    if db is not None:
        db.users.update_one({"_id": current_user["_id"]}, {"$set": update_fields})

    refreshed_token = create_access_token(data={"sub": str(current_user["_id"])})
    return {
        "ok": True,
        "active_role": target_role,
        "roles": allowed_roles,
        "is_admin": is_admin,
        "access_token": refreshed_token,
    }


@router.get("/session")
async def sso_session(current_user: dict = Depends(get_current_user)):
    """Check whether the unified SSO session is currently active."""
    return {
        "active": True,
        "sub": str(current_user["_id"]),
        "email": current_user.get("email", ""),
    }


@router.get("/logout")
@router.post("/logout")
async def sso_logout(
    request: Request,
    response: Response,
    post_logout_redirect_uri: str | None = None,
):
    """OIDC RP-Initiated Logout: revokes unified session in DB and clears SSO cookies."""
    from routes.auth import logout as auth_logout
    await auth_logout(request, response)
    if post_logout_redirect_uri:
        allowed_prefixes = tuple(
            uri.split("/callback")[0].split("/auth/callback")[0].split("/api/oauth2-callback")[0]
            for c in ALLOWED_CLIENTS.values()
            for uri in c["redirect_uris"]
        )
        if post_logout_redirect_uri.startswith(allowed_prefixes):
            return RedirectResponse(url=post_logout_redirect_uri, status_code=302)
    return {"success": True, "message": "Unified SSO session logged out"}
