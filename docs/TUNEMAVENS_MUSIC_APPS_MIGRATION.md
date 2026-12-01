# TuneMavens Music Apps Migration & Consolidation Specification

**Purpose**: This technical specification enables the **TuneMavens (`tunemavens.com`)** engineering agent to implement **Lyric & Hook AI**, **Tour Manager**, and **Royalty Calculator** (and consolidate all music-only apps/copy) on TuneMavens, while keeping **Intermaven (`intermaven.io`)** focused strictly on Business, Agency, Merchant, Corporate, and Investor workflows.

**Shared Infrastructure**:
- Both platforms share MongoDB (`DB_NAME=intermaven`), `JWT_SECRET`, and SSO user accounts.
- All music-specific terminology, DSP catalogs, EPK/tour/lyric/royalty tooling live exclusively on **TuneMavens**.

---

## 1. App 1: Lyric & Hook AI (`LyricHookAI.jsx`)

### A. Purpose & Capabilities
AI-assisted songwriting studio generating genre-specific hooks, verse structures, rhyme schemes, and vocal cadence notes, with automatic saving to the user's AI Output Library (`db.ai_outputs`).

### B. Backend Endpoint & Prompt Spec
- **Endpoint**: `POST /api/ai/generate` (existing AI router or `backend/routes/ai.py`)
- **Request Payload**:
  ```json
  {
    "tool_id": "lyrichook",
    "inputs": {
      "title": "Nairobi Nights",
      "genre": "Afrobeats",
      "mood": "Uplifting / Anthem",
      "bpm": "105 BPM",
      "language_mix": "English / Swahili",
      "theme": "Late-night city energy, ambition, celebration"
    }
  }
  ```
- **Credit Cost**: `8` credits per generation (`TOOL_CREDITS["lyrichook"] = 8`).
- **System / Prompt Template**:
  - Role: Hit songwriter and vocal arranger for African & global contemporary music.
  - Output sections:
    1. **3 Hook / Chorus Options** (catchy, rhythmic, with syllable/cadence cues)
    2. **Verse 1 & Verse 2** (8–16 bars each, matching requested BPM & language/slang mix)
    3. **Bridge / Pre-Chorus**
    4. **Vocal Delivery & Ad-Lib Notes**
- **Persistence**: Save generated output in `db.ai_outputs` with `tool_id: "lyrichook"`, `user_id`, `title`, `content`, `created_at`.

### C. Frontend UI Specification
- **Genres**: `['Afrobeats', 'Amapiano', 'Gengetone / Arbantone', 'Bongo Flava', 'Hip-Hop / Trap', 'R&B / Soul', 'Gospel', 'Afro-Pop']`
- **Moods**: `['Uplifting / Anthem', 'Club / High-Energy', 'Romantic / Smooth', 'Reflective / Storytelling', 'Street / Confident']`
- **2-Column Layout**:
  - **Left Form**: Song Title / Working Concept (`*`), Genre `<select>`, Mood `<select>`, Tempo/BPM input (`default: "105 BPM"`), Language / Slang Mix input (`default: "English / Swahili"`), Story / Key Themes `<textarea>`, and Submit button (`Generate Lyrics & Hooks`).
  - **Right Output ("Songwriting Sheet")**: Editable `<textarea rows={20}>` (monospace), **Copy** button (clipboard), and **Download `.txt`** button (`lyrics-<slug>.txt`).
- **Design Tokens**: Flat dark-mode (`#1e293b` card, `#0f172a` inputs, `#e11d48` primary CTA, `3px` radius, no gradients, no lightning icons).

---

## 2. App 2: Tour Manager (`TourManager.jsx`)

### A. Purpose & Capabilities
Full tour routing, venue/hotel logistics, VIP guest list management, and public/private event publishing synced directly with the **TuneMavens Events Network** (`db.events`), **Smart CRM** event reachout campaigns, and **EPK Builder**.

### B. Backend Endpoints & MongoDB Schema (`db.events`)
- **Router**: `GET/POST/PUT/DELETE /api/events` (`backend/routes/events_router.py`)
- **Document Schema (`db.events`)**:
  ```json
  {
    "id": "ev_<uuid>",
    "user_id": "<owner_id>",
    "title": "Nairobi Album Tour Stop",
    "category": "Tour Stop",
    "date": "2026-12-12",
    "time": "20:00",
    "city": "Nairobi",
    "country": "KE",
    "venue": "Alchemist Bar, Westlands",
    "hotel": "Radisson Blu Upper Hill",
    "routing_notes": "Soundcheck 4pm, doors 7pm",
    "ticket_url": "https://...",
    "payment_mode": "paid_ticket",
    "ticket_price": 1500,
    "currency": "KES",
    "capacity": 0,
    "status": "confirmed",
    "is_public": true,
    "sync_to_epk": true,
    "guest_list": [{ "id": "gst_...", "name": "VIP Guest", "email": "vip@example.com", "plus_ones": 0 }],
    "source": "tour_manager",
    "created_at": "ISO-8601"
  }
  ```
- **Endpoints**:
  1. `GET /api/events?mine=true|false&city=...`: Lists public network events or owner-only events, enriched with `rsvp_count` from `db.event_rsvps`.
  2. `POST /api/events`: Creates a tour stop (`TourEventCreate` Pydantic model).
  3. `PUT /api/events/{event_id}`: Owner-only update.
  4. `DELETE /api/events/{event_id}`: Owner-only delete.
  5. `POST /api/events/{event_id}/guests`: Owner-only VIP guest list append (`name`, `email`, `plus_ones`).
  6. `DELETE /api/events/{event_id}/guests/{guest_id}`: Owner-only guest removal.
- **Smart CRM Integration**: `get_or_seed_events()` and `_enrich_event_with_rsvp()` are consumed by `crm_smart.py` when dispatching `promotion_type="event"` reachout campaigns (`payment_mode: "free_rsvp"` hides the `Buy Ticket Now` CTA).

### C. Frontend UI Specification
- **Header**: Title (`Tour Manager · TuneMavens Events Network`) + filter toggle (`All Network Shows` vs `My Tour Stops`).
- **Create Tour Stop Form**: Title (`*`), Date (`*`), Time (`20:00`), City (`*`), Country (`KE`), Venue (`*`), Hotel, Routing Notes, Ticket URL, Payment Mode (`paid_ticket` | `free_rsvp`), Ticket Price, Currency (`KES` / `USD` / `NGN` / `ZAR` / `GBP`), `is_public` & `sync_to_epk` checkboxes.
- **Show List + Selected Show Detail Drawer**:
  - Displays date, venue, city/country, hotel, routing notes, RSVP count, and Delete button.
  - Inline **VIP Guest List** form (`name`, `email`) calling `POST /api/events/{id}/guests`.

---

## 3. App 3: Royalty Calculator (`RoyaltyCalculator.jsx`)

### A. Purpose & Capabilities
Interactive streaming payout projector across global & African DSPs with dual-currency (`USD` & `KES`) modeling, audience region weighting, Artist/Producer/Label split cascade preview, and CSV export.

### B. Calculation Model (Client-Side Deterministic Engine)
- **FX Constant**: `KES_PER_USD = 129.0` (or live `fx` endpoint if connected).
- **DSP Platform Rates**:
  | Platform | Base `rateUsd` / stream | `africaMultiplier` |
  | :--- | :---: | :---: |
  | Spotify | `0.0038` | `0.55` |
  | Apple Music | `0.0076` | `0.65` |
  | YouTube Music / Content ID | `0.0018` | `0.60` |
  | Boomplay | `0.0014` | `1.00` |
  | Audiomack | `0.0016` | `1.00` |
  | TikTok (Creations / Views) | `0.0007` | `0.70` |
- **Region Multiplier**:
  - `global` (Tier-1 Global US/UK/EU): `1.0`
  - `africa` (Africa-First Audience): `platform.africaMultiplier`
  - `mixed` (Mixed Global + Africa): `(1.0 + platform.africaMultiplier) / 2`
- **Formula**: `usd = streams * rateUsd * regionMultiplier`, `kes = usd * KES_PER_USD`.

### C. Frontend UI Specification
- **Summary KPIs**: Total Streams, Projected Gross (USD), Projected Gross (KES).
- **Left Panel (Streams by Platform)**: Region `<select>` + per-platform numeric inputs (defaulting to `spotify: 50000`, `apple: 20000`, `youtube: 80000`, `boomplay: 40000`, `audiomack: 25000`, `tiktok: 100000`) showing live USD & KES per platform.
- **Right Panel (Split Cascade Preview)**: Editable % inputs for **Artist / Songwriter** (60%), **Producer / Beatmaker** (20%), **Label / Distributor** (20%) with live balance validation (`splitTotal === 100 ? '✓ Balanced' : '(Adjust to equal 100%)'`) and per-role USD/KES share.
- **Actions**: **Reset** (zeroes all stream inputs) and **Export CSV** (`royalty-projection.csv` containing platform breakdown + split cascade rows).

---

## 4. Portal Separation & Redundancy Consolidation Checklist
1. **All Music Apps & Copy Live on TuneMavens**:
   - `Lyric & Hook AI`, `Tour Manager`, `Royalty Calculator`, `EPK Builder`, `Distribution Tracker`, `Music Bio & Press Kit`, and `Sync Pitch AI` are consolidated on **TuneMavens**.
   - Intermaven retains Business/Agency/Merchant/Corporate/Investor apps (`Brand Kit AI`, `Social AI`, `Smart CRM & Reachout`, `Contract Builder`, `Press Release AI`, `Invoicing & Billing`, `Grant Finder`, `Content Calendar`, `Intermaven POS`, `Hosting Manager`, `File Manager`, `AI Output Library`).
2. **Cross-Portal SSO**:
   - TuneMavens users can launch directly into TuneMavens' own native routes for `/lyrichook`, `/tours`, `/royalties`, `/epk`, `/distro`, and `/syncpitch` without bouncing back to Intermaven.
3. **Shared `db.events` & `db.ai_outputs`**:
   - Since both portals share MongoDB (`DB_NAME=intermaven`), any `db.events` tour stops or `db.ai_outputs` lyric sheets created by users remain 100% accessible on TuneMavens.
