"""Intelligent resume text extraction and structured candidate profile parser."""
from __future__ import annotations

import io
import json
import logging
import os
import re
import xml.etree.ElementTree as ET
import zipfile
from typing import Any, Dict, List

logger = logging.getLogger("intermaven.resume_parser")

KNOWN_SKILLS = [
    "React", "React 18", "TypeScript", "JavaScript", "Next.js", "Node.js", "Python",
    "FastAPI", "Django", "Flask", "MongoDB", "PostgreSQL", "SQL", "Redis", "Docker",
    "Kubernetes", "AWS", "GCP", "Azure", "GraphQL", "REST", "Tailwind CSS", "CSS",
    "Figma", "Design Systems", "Product Management", "Prompt Engineering", "LLM",
    "RAG", "Machine Learning", "PyTorch", "TensorFlow", "Playwright", "Cypress",
    "Jest", "Pytest", "CI/CD", "Git", "M-Pesa", "Daraja", "Stripe", "OIDC", "OAuth2",
]

SECTION_HEADERS = (
    "experience", "work experience", "employment history", "professional experience",
    "career history", "education", "skills", "technical skills", "core competencies",
    "projects", "certifications", "summary", "profile", "about",
)


def extract_text_from_resume(content: bytes, filename: str) -> str:
    """Extract plain text from PDF, DOCX, DOC, or TXT resume bytes."""
    ext = (os.path.splitext(filename or "")[1] or "").lower()

    if ext == ".pdf":
        try:
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(content))
            pages = [page.extract_text() or "" for page in reader.pages]
            text = "\n".join(p.strip() for p in pages if p.strip())
            if text.strip():
                return text
        except Exception as exc:
            logger.warning("pypdf extraction failed for %s: %s", filename, exc)

    if ext == ".docx":
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as zf:
                paragraphs: List[str] = []
                for name in zf.namelist():
                    if name == "word/document.xml" or name.startswith("word/header"):
                        xml_bytes = zf.read(name)
                        root = ET.fromstring(xml_bytes)
                        ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
                        for p in root.findall(".//w:p", ns):
                            texts = [t.text for t in p.findall(".//w:t", ns) if t.text]
                            line = "".join(texts).strip()
                            if line:
                                paragraphs.append(line)
                if paragraphs:
                    return "\n".join(paragraphs)
        except Exception as exc:
            logger.warning("docx XML extraction failed for %s: %s", filename, exc)

    if ext in (".txt", ".md"):
        return content.decode("utf-8", errors="ignore")

    # Best-effort fallback for legacy .doc or unreadable PDFs
    decoded = content.decode("utf-8", errors="ignore")
    ascii_chunks = re.findall(r"[A-Za-z0-9@.,:;+\-/() \t]{4,}", decoded)
    return "\n".join(ascii_chunks[:400])


def _extract_section(lines: List[str], target_headers: tuple) -> List[str]:
    capturing = False
    out: List[str] = []
    for line in lines:
        clean = re.sub(r"[:\-–—_#*]+", "", line).strip().lower()
        if clean in target_headers:
            capturing = True
            continue
        if capturing and clean in SECTION_HEADERS:
            break
        if capturing:
            out.append(line)
    return out


def _deterministic_parse(text: str) -> Dict[str, Any]:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]

    email_match = re.search(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}", text)
    email = email_match.group(0) if email_match else ""

    phone_match = re.search(r"(?:\+?\d{1,3}[\s\-]?)?(?:\(?\d{2,4}\)?[\s\-]?)?\d{3,4}[\s\-]?\d{3,4}", text)
    phone = phone_match.group(0).strip() if phone_match and len(re.sub(r"\D", "", phone_match.group(0))) >= 9 else ""

    linkedin_match = re.search(r"(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9\-_%]+/?", text, re.I)
    github_match = re.search(r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9\-_]+/?", text, re.I)
    linkedin_url = ""
    if linkedin_match:
        raw = linkedin_match.group(0)
        linkedin_url = raw if raw.startswith("http") else f"https://{raw}"
    elif github_match:
        raw = github_match.group(0)
        linkedin_url = raw if raw.startswith("http") else f"https://{raw}"

    portfolio_url = ""
    for url_m in re.finditer(r"https?://[^\s,)>]+", text, re.I):
        u = url_m.group(0).rstrip(".")
        if "linkedin.com" not in u.lower() and "github.com" not in u.lower():
            portfolio_url = u
            break

    # Name: first clean line without email/phone/url/header words
    full_name = ""
    skip_words = {"resume", "curriculum vitae", "cv", "profile", "summary"}
    for ln in lines[:6]:
        low = ln.lower()
        if any(sw == low for sw in skip_words):
            continue
        if "@" in ln or "http" in low or len(re.sub(r"\D", "", ln)) >= 7:
            continue
        if 2 <= len(ln.split()) <= 4 and len(ln) <= 48:
            full_name = ln
            break

    # Location heuristic
    location = ""
    loc_match = re.search(
        r"\b(Nairobi,\s*Kenya|Kampala,\s*Uganda|Kigali,\s*Rwanda|Dar es Salaam,\s*Tanzania|"
        r"Addis Ababa,\s*Ethiopia|Atlanta,\s*GA|New York,\s*NY|San Francisco,\s*CA|Austin,\s*TX|"
        r"London,\s*UK|[A-Z][a-z]+,\s*(?:Kenya|Uganda|Tanzania|Rwanda|USA|US|GA|NY|CA|TX))\b",
        text,
    )
    if loc_match:
        location = loc_match.group(0)

    # Years of experience
    years_experience = ""
    yr_match = re.search(r"(\d{1,2}\+?\s*(?:years?|yrs?))(?:\s+of\s+experience)?", text, re.I)
    if yr_match:
        years_experience = yr_match.group(1)

    # Skills
    skills_found: List[str] = []
    lower_text = text.lower()
    for sk in KNOWN_SKILLS:
        if re.search(rf"(?<!\w){re.escape(sk.lower())}(?!\w)", lower_text):
            skills_found.append(sk)

    # Education
    edu_lines = _extract_section(lines, ("education", "academic background", "qualifications"))
    education = " | ".join(edu_lines[:4]) if edu_lines else ""

    # Employment history
    exp_lines = _extract_section(
        lines,
        ("experience", "work experience", "employment history", "professional experience", "career history"),
    )
    date_pat = re.compile(
        r"((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\s*[-–—to]+\s*(?:Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4})|\b\d{4}\s*[-–—to]+\s*(?:Present|Current|\d{4})\b)",
        re.I,
    )
    employment_history: List[Dict[str, str]] = []
    current_entry: Dict[str, Any] | None = None

    for ln in exp_lines:
        dm = date_pat.search(ln)
        if dm:
            if current_entry:
                employment_history.append({
                    "role": current_entry["role"],
                    "company": current_entry["company"],
                    "duration": current_entry["duration"],
                    "summary": " ".join(current_entry["bullets"])[:280],
                })
            duration = dm.group(0).strip()
            before = ln[:dm.start()].strip(" |-–—,")
            role = before
            company = ""
            for sep in (" at ", " @ ", " | ", " — ", " - "):
                if sep in before:
                    parts = before.split(sep, 1)
                    role, company = parts[0].strip(), parts[1].strip()
                    break
            if not role and employment_history is not None:
                role = "Role"
            current_entry = {"role": role, "company": company, "duration": duration, "bullets": []}
        elif current_entry:
            clean_bullet = ln.lstrip("•-* ").strip()
            if clean_bullet:
                if not current_entry["company"] and len(clean_bullet.split()) <= 5 and not clean_bullet.endswith("."):
                    current_entry["company"] = clean_bullet
                else:
                    current_entry["bullets"].append(clean_bullet)

    if current_entry:
        employment_history.append({
            "role": current_entry["role"],
            "company": current_entry["company"],
            "duration": current_entry["duration"],
            "summary": " ".join(current_entry["bullets"])[:280],
        })

    if not years_experience and employment_history:
        all_years = [int(y) for y in re.findall(r"\b(19\d{2}|20\d{2})\b", " ".join(e["duration"] for e in employment_history))]
        if len(all_years) >= 2:
            span = max(1, max(all_years) - min(all_years))
            years_experience = f"{span}+ years"

    return {
        "full_name": full_name,
        "email": email,
        "phone": phone,
        "location": location,
        "years_experience": years_experience,
        "linkedin_url": linkedin_url,
        "portfolio_url": portfolio_url,
        "skills": skills_found[:15],
        "education": education,
        "employment_history": employment_history[:8],
    }


async def parse_resume_intelligently(content: bytes, filename: str) -> Dict[str, Any]:
    """Extract text from resume and return structured candidate profile + employment history."""
    text = extract_text_from_resume(content, filename)
    parsed = _deterministic_parse(text)

    api_key = os.environ.get("OPENAI_API_KEY") or os.environ.get("EMERGENT_LLM_KEY")
    if api_key and len(text.strip()) >= 40:
        try:
            from emergentintegrations.llm.chat import LlmChat, UserMessage

            prompt = (
                "Extract structured candidate information from this resume as strict JSON only (no markdown fences). "
                "Keys: full_name (string), email (string), phone (string), location (string), "
                "years_experience (string, e.g. '5 years'), linkedin_url (string), portfolio_url (string), "
                "skills (array of strings, max 12), education (string), "
                "employment_history (array of objects with role, company, duration, summary).\n\n"
                f"RESUME TEXT:\n{text[:6000]}"
            )
            chat = LlmChat(
                api_key=api_key,
                session_id=f"resume-parse-{abs(hash(filename)) % 100000}",
                system_message="You are an expert technical recruiter and ATS resume parser. Return valid JSON only.",
            ).with_model("openai", "gpt-4o-mini")
            raw = await chat.send_message(UserMessage(text=prompt))
            cleaned = re.sub(r"^```(?:json)?|```$", "", str(raw).strip(), flags=re.M).strip()
            llm_data = json.loads(cleaned)
            if isinstance(llm_data, dict):
                for key in ("full_name", "email", "phone", "location", "years_experience", "linkedin_url", "portfolio_url", "education"):
                    if not parsed.get(key) and isinstance(llm_data.get(key), str) and llm_data[key].strip():
                        parsed[key] = llm_data[key].strip()
                if isinstance(llm_data.get("employment_history"), list) and llm_data["employment_history"]:
                    clean_hist = []
                    for item in llm_data["employment_history"][:8]:
                        if isinstance(item, dict) and (item.get("role") or item.get("company")):
                            clean_hist.append({
                                "role": str(item.get("role", "")).strip(),
                                "company": str(item.get("company", "")).strip(),
                                "duration": str(item.get("duration", "")).strip(),
                                "summary": str(item.get("summary", "")).strip()[:280],
                            })
                    if clean_hist:
                        parsed["employment_history"] = clean_hist
                if isinstance(llm_data.get("skills"), list) and llm_data["skills"]:
                    merged = list(dict.fromkeys([str(s).strip() for s in llm_data["skills"] if str(s).strip()] + parsed["skills"]))
                    parsed["skills"] = merged[:15]
                parsed["parser_mode"] = "ai+heuristic"
                return parsed
        except Exception as exc:
            logger.info("LLM resume parse fallback to deterministic parser: %s", exc)

    parsed["parser_mode"] = "heuristic"
    return parsed
