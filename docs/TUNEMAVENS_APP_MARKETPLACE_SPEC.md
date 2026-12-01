# TuneMavens App Marketplace & Persona AI Path — Technical Specification

**Purpose**: This specification enables the **TuneMavens (`tunemavens.com`)** engineering agent to implement the **TuneMavens App Marketplace** with the **exact same layout, search, selection, Maven AI Stack Recommender, and post-AI-assessment `Suggested for {Persona}` path badges/filters** as Intermaven, adapted for TuneMavens' **Music & Creator** categories, personas, and apps (including `Lyric & Hook AI`, `Tour Manager`, and `Royalty Calculator`).

**Reference Implementation (Intermaven)**:
- Backend Router: `backend/routes/marketplace.py`
- Frontend Panel: `frontend/src/components/AppMarketplacePanel.jsx`
- Styles: `frontend/src/App.css` (`.marketplace-*`, `.reachout-*`)
- Music Apps Migration Details: `docs/TUNEMAVENS_MUSIC_APPS_MIGRATION.md`

---

## 1. TuneMavens Marketplace Categories, Personas & Apps

### A. Categories
1. `Songwriting & AI Studio`
2. `Distribution & Rights`
3. `Live, Tours & Events`
4. `CRM, Fan Growth & Brand`
5. `Web & Productivity`

### B. TuneMavens Personas & Post-AI-Assessment Suggested Paths (`PERSONA_SUGGESTED_PATHS`)
| Persona Key | Label (`PERSONA_LABELS`) | Suggested App IDs (`PERSONA_SUGGESTED_PATHS`) |
| :--- | :--- | :--- |
| `creator` | Artists, Songwriters & Producers | `lyrichook`, `epk`, `distro`, `royalties`, `social`, `crm` |
| `podcaster` | Podcasters | `distro`, `epk`, `social`, `crm`, `brandkit` |
| `label` | Record Labels & Distributors | `distro`, `royalties`, `crm`, `epk`, `syncpitch`, `social` |
| `dj` | DJs & Curators | `tours`, `epk`, `social`, `crm`, `pos` |
| `supervisor` | Music Supervisors & Execs | `syncpitch`, `crm`, `distro`, `royalties` |
| `media_house` | Media Houses & Broadcasters | `crm`, `hosting`, `social`, `syncpitch`, `distro` |
| `consumer` | Audiophile Listeners & Fans | `epk`, `tours`, `pos` |

### C. Canonical TuneMavens App Catalog (`MARKETPLACE_APPS`)
| App ID (`panel_id`) | Name | Category | Credits | Key Personas |
| :--- | :--- | :--- | :---: | :--- |
| `lyrichook` | **Lyric & Hook AI** | Songwriting & AI Studio | `8` | `creator`, `label` |
| `musicbio` | **Music Bio & Press Kit** | Songwriting & AI Studio | `5` | `creator`, `dj`, `podcaster` |
| `brandkit` | **Brand Kit AI** | Songwriting & AI Studio | `10` | `creator`, `label`, `podcaster`, `dj` |
| `distro` | **Distribution Tracker** | Distribution & Rights | `0` | `creator`, `label`, `podcaster`, `supervisor` |
| `royalties` | **Royalty Calculator** | Distribution & Rights | `0` | `creator`, `label`, `supervisor` |
| `syncpitch` | **Sync Pitch AI** | Distribution & Rights | `6` | `creator`, `label`, `supervisor`, `media_house` |
| `epk` | **EPK Builder** | Live, Tours & Events | `0` | `creator`, `dj`, `label`, `podcaster` |
| `tours` | **Tour Manager** | Live, Tours & Events | `0` | `creator`, `dj`, `label` |
| `pos` | **TunePay & Live POS** | Live, Tours & Events | `0` | `creator`, `dj`, `consumer` |
| `crm` | **Smart CRM & Reachout** | CRM, Fan Growth & Brand | `0` | `creator`, `label`, `dj`, `supervisor`, `media_house`, `podcaster` |
| `social` | **Social AI Studio** | CRM, Fan Growth & Brand | `5` | `creator`, `label`, `dj`, `podcaster`, `media_house` |
| `channels` | **Connected Channels** | CRM, Fan Growth & Brand | `0` | `creator`, `label`, `dj`, `media_house` |
| `filemanager` | **File Manager** | Web & Productivity | `0` | All |
| `outputs` | **AI Output Library** | Web & Productivity | `0` | All |

---

## 2. Backend API Specification (`backend/routes/marketplace.py`)

### A. `GET /api/marketplace/apps`
- **Query Params**: `q`, `category`, `persona`, `selected_only` (`bool`), `suggested_only` (`bool`).
- **Assessment Context Resolution** (`_get_user_assessment_context`):
  - Resolves `active_persona` from `persona` param (when not `'all'`), else `current_user.persona`, else `'creator'`.
  - Reads `db.business_profiles` (or TuneMavens onboarding assessment collection) for `current_user["_id"]` to check `assessment_completed` and merge any AI-assessment `strategy.recommended_apps` into `suggested_ids`.
- **Response**:
  ```json
  {
    "apps": [
      {
        "id": "lyrichook",
        "panel_id": "lyrichook",
        "name": "Lyric & Hook AI",
        "tagline": "...",
        "description": "...",
        "category": "Songwriting & AI Studio",
        "badge": "AI Powered",
        "accent": "#f43f5e",
        "credits_per_use": 8,
        "personas": ["creator", "label"],
        "features": ["..."],
        "installed": true,
        "suggested_for_persona": true,
        "suggested_persona_label": "Artists, Songwriters & Producers"
      }
    ],
    "total": 14,
    "installed_ids": ["lyrichook", "epk", "crm"],
    "categories": ["Songwriting & AI Studio", "Distribution & Rights", "..."],
    "active_persona": "creator",
    "active_persona_label": "Artists, Songwriters & Producers",
    "assessment_completed": true,
    "suggested_ids": ["lyrichook", "epk", "distro", "royalties", "social", "crm"]
  }
  ```

### B. `POST /api/marketplace/apps/{app_id}/select`
- **Body**: `{ "selected": true | false }` (toggles if omitted).
- **Behavior**: Persists `installed_apps` array on `db.users` and returns `{ app_id, installed, installed_ids }`.

### C. `POST /api/marketplace/apps/select-suggested`
- **Query Param**: `persona` (optional).
- **Behavior**: Adds all `suggested_ids` for the user's post-AI-assessment persona path into `db.users.installed_apps` in 1 click.

### D. `POST /api/marketplace/ai-recommend`
- **Body**: `{ "goal": "Release my EP, plan a 5-city tour, and track royalties", "persona": "creator" }`.
- **Behavior**: Calls LLM (`gpt-4o-mini` via `OPENAI_API_KEY` / `EMERGENT_LLM_KEY`) with deterministic keyword+persona scoring fallback; returns `{ stack_summary, recommendations: [{ ...app, reason, first_step, installed }], source }`.

---

## 3. Frontend Layout & UX Parity (`AppMarketplacePanel.jsx`)

1. **Header + Maven AI Stack Recommender**:
   - Goal input + **Ask Maven AI** button (`POST /api/marketplace/ai-recommend`).
   - Displays `stack_summary` + recommended app cards with `reason`, `first_step`, **Select / Selected**, and **Open**.
2. **Search & Filter Bar**:
   - Search input (`q`, debounced 150ms).
   - Persona dropdown (TuneMavens personas).
   - **`Suggested for {activePersonaLabel} ({suggestedCount})`** toggle button (`suggested_only`).
   - **`Select All Suggested`** 1-click button (`POST /api/marketplace/apps/select-suggested`).
   - **`All Apps / Showing Selected`** toggle button (`selected_only`).
   - Category pill bar (`All Categories` + TuneMavens categories, wrapping cleanly with zero horizontal scroll).
3. **App Cards Grid & Detail Modal**:
   - Each card displays Name, Category, Credit/Badge pill, **`Suggested for {suggested_persona_label}`** badge (when `suggested_for_persona === true`), Tagline, 3 features, **Select App / Selected**, **Info** (opens Detail Modal), and **Open** (launches `onLaunchApp(app.panel_id)`).
4. **Design & Viewport Standards**:
   - Flat dark mode (`#060813`, `#080c18`, `#22d3ee`, `3px`–`4px` radius, zero `linear-gradient` on buttons/badges, zero lightning icons, `addToast` stabilized with `useRef` to prevent `useEffect` retry loops, `min-width: 0; max-width: 100%; overflow-x: hidden`).
