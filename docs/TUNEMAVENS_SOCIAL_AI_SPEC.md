# TuneMavens Social AI Studio — Comprehensive Technical Specification

**Purpose**: This document provides exact backend, database, AI pipeline, and frontend UI/UX directions for the **TuneMavens (`tunemavens.com`)** engineering agent to make **Social AI Studio** on TuneMavens function identically to **Intermaven (`intermaven.io`)**.

**Reference Implementation (Intermaven)**:
- Backend Router: `backend/routes/social_ai.py` (`prefix="/api/social-ai"`)
- AI Copy Generation Endpoint: `backend/routes/ai.py` (`POST /api/ai/generate` with `tool_id: "social"`)
- Frontend Component: `frontend/src/components/SocialAI.js`
- Wizard Wrapper & Context: `frontend/src/components/wizard/WizardShell.js` & `WizardContext.js`
- How-To & Help Integration: `HOW_TO_GUIDES.social` + `<AppHelpAiControls appId="social" />`

---

## 1. Core Architecture & Capabilities

Social AI Studio is a **5-tab studio** wrapped inside `<WizardShell appId="social" appName="Social AI" color="#f43f5e" ...>`:
1. **Tab 1 — Guided 3-Step Campaign Wizard** (`wizard`):
   - **Step 1**: Select from **7 Platforms & 23 Formats** with 1-click **Presets** (`Meta Suite`, `Short-Form Video`, `Persona-Matched`).
   - **Step 2**: Choose **Content Goal** (10 goals), **Tones** (6 tones), **Caption Length**, **Variations**, **Hashtags/Timing/Hooks toggles**, **Topic**, **Context**, and **Links**.
   - **Step 3**: Generate multi-platform copy via `POST /api/ai/generate` (`tool_id: "social"`), display per-platform/format output cards (`SocialOutputBlock`) with **Copy** and **1-Click Schedule** to Content Calendar.
2. **Tab 2 — AI Visuals Studio** (`visuals`):
   - Generate Retina-ready artwork (`POST /api/social-ai/generate-art`) across aspect ratios (`1:1`, `16:9`, `4:5`, `9:16`, `3:1`).
3. **Tab 3 — Content Calendar** (`calendar`):
   - Create, list, update, and delete scheduled social posts (`GET/POST/PATCH/DELETE /api/social-ai/scheduled`).
4. **Tab 4 — Assets & Brand Styles** (`assets`):
   - Manage generated visual assets (`db.assets`) and reusable AI prompt style presets (`GET/POST/PUT/DELETE /api/social-ai/styles`).
5. **Tab 5 — AI Recommendations** (`insights`):
   - Fetch persona- and platform-tailored posting strategy recommendations (`POST /api/social-ai/recommendations`).

---

## 2. MongoDB Collections & Schemas

| Collection | Key Fields | Purpose |
| :--- | :--- | :--- |
| `assets` | `user_id`, `media_type` (`"image"` \| `"video"`), `media_url`, `prompt`, `aspect_ratio`, `duration_seconds`, `subdomain`, `title`, `filename`, `content_type`, `is_ai: true`, `dpi: 96`, `created_at` | Generated AI visuals & video teasers |
| `social_ai_styles` | `name`, `prompt_suffix`, `created_by`, `created_at`, `updated_at` | Reusable AI art/brand style presets |
| `scheduled_posts` | `user_id`, `platform`, `format`, `title`, `caption`, `scheduled_for`, `persona`, `status` (`"scheduled"` \| `"published"`), `created_at`, `updated_at` | Content Calendar scheduled posts |
| `ai_outputs` | `user_id`, `tool_id: "social"`, `inputs`, `output`, `credits_used`, `created_at` | Persisted AI caption generations |

---

## 3. Backend API Specification (`backend/routes/social_ai.py`, `prefix="/api/social-ai"`)

### A. AI Visuals & Asset Management
1. **`POST /api/social-ai/generate-art`**
   - **Body**: `{ "prompt": "...", "aspect_ratio": "16:9" | "3:1" | "banner" | "header" | "1:1" | "4:5" | "portrait" | "9:16" }`
   - **Retina Dimensions Map (`RETINA_DIMENSIONS`)**:
     - `"16:9"`: `(2560, 1440)`
     - `"3:1"` / `"banner"` / `"header"`: `(2560, 854)`
     - `"1:1"`: `(2048, 2048)`
     - `"4:5"` / `"portrait"`: `(1600, 2000)`
     - `"9:16"`: `(1440, 2560)`
   - **Pipeline**:
     - Enriches prompt: `f"{raw_prompt}, photorealistic, 8k ultra detailed, crisp focus, studio lighting, masterpiece"`.
     - Fetches from `https://image.pollinations.ai/prompt/{clean_prompt}?width={target_w}&height={target_h}&nologo=true&seed={seed}`.
     - Downloads & upscales via Pillow (`Image.Resampling.LANCZOS`), applies `ImageEnhance.Sharpness(1.20)` + `ImageFilter.UnsharpMask(radius=1.6, percent=120, threshold=2)`, saves JPEG (`quality=95, dpi=(96, 96)`) under `LOCAL_UPLOADS_DIR/ai_assets/retina_art_{seed}_{target_w}x{target_h}.jpg`, and serves `/uploads/ai_assets/{filename}` (falls back to upstream URL if fetch/resize fails).
     - Inserts into `db.assets` and returns `{ "status": "success", "asset": asset_doc }`.
2. **`POST /api/social-ai/generate-video`** (`Depends(get_current_user)`)
   - **Body**: `{ "prompt": "...", "duration_seconds": 5 }` -> saves `media_type: "video"` to `db.assets`.
3. **`GET /api/social-ai/assets`** (`Depends(get_current_user)`): Lists user's `db.assets` sorted by `created_at` desc.
4. **`PUT /api/social-ai/assets/{asset_id}`** & **`DELETE /api/social-ai/assets/{asset_id}`** (`Depends(get_current_user)`): Updates `prompt` or deletes asset owned by `current_user["_id"]`.

### B. Captions, Recommendations & YouTube Analytics
5. **`POST /api/ai/generate`** (`tool_id: "social"`):
   - Generates multi-platform captions using `inputs: { topic, goal, tones, platforms, formats, prompt_override }`, deducts credits, returns `{ output, remaining_credits }`, and logs to `db.ai_outputs`.
6. **`POST /api/social-ai/generate-caption`**:
   - **Body**: `{ "topic", "goal", "tones", "platforms", "formats" }` -> lightweight caption endpoint.
7. **`POST /api/social-ai/recommendations`**:
   - **Body**: `{ "persona": "creator", "goal": "announce_release", "platforms": ["instagram", "tiktok"] }`
   - Returns `{ "recommendations": [...] }` tailored to persona and selected platforms.
8. **YouTube Endpoints**:
   - `GET /api/social-ai/youtube/channel/{channel_id}`
   - `GET /api/social-ai/youtube/featured`
   - `GET /api/social-ai/video-stats` & `GET /api/social-ai/youtube/stats` (accepts `url` or `video_id`, backed by `services.youtube_service.youtube_service`).

### C. Brand Style Presets
9. **`GET /api/social-ai/styles`**, **`POST /api/social-ai/styles`**, **`PUT /api/social-ai/styles/{style_id}`**, **`DELETE /api/social-ai/styles/{style_id}`** (`db.social_ai_styles`).

### D. Content Calendar (Scheduled Posts)
10. **`GET /api/social-ai/scheduled`** (`Depends(get_current_user)`): Lists `db.scheduled_posts` for `current_user["_id"]`.
11. **`POST /api/social-ai/scheduled`** (`Depends(get_current_user)`):
    - **Body**: `{ "platform", "format", "title", "caption", "scheduled_for", "persona" }`.
12. **`PATCH /api/social-ai/scheduled/{post_id}`** & **`DELETE /api/social-ai/scheduled/{post_id}`** (`Depends(get_current_user)`).

---

## 4. Frontend Specification (`SocialAI.jsx`)

### A. 7 Platforms & 23 Formats (`PLATFORMS`)
- **Instagram** (`#E1306C`): `feed_post`, `reel`, `story`, `carousel`, `ig_live`
- **Facebook** (`#1877F2`): `fb_post`, `fb_reel`, `fb_story`, `fb_event`, `fb_group`, `fb_ad`
- **Threads** (`#a855f7`): `threads_post`, `threads_reply`
- **TikTok** (`#22d3ee`): `tiktok_video`, `tiktok_stitch`, `tiktok_bio`
- **X (Twitter)** (`#94a3b8`): `tweet`, `thread`, `x_space`
- **LinkedIn** (`#0A66C2`): `li_post`, `li_article`, `li_event`
- **YouTube** (`#FF0000`): `yt_title`, `yt_short`, `yt_community`

### B. 10 Content Goals & 6 Tones
- **Goals (`CONTENT_GOALS`)**: `announce_release`, `drive_streams`, `event_promo`, `build_hype`, `behind_scenes`, `fan_engagement`, `collab_announce`, `brand_awareness`, `merch_sale`, `milestone`.
- **Tones (`TONES`)**: `hype` (*Hype & Bold*), `warm` (*Warm & Personal*), `pro` (*Professional*), `story` (*Storytelling*), `witty` (*Witty & Playful*), `urgent` (*Urgent / FOMO*).

### C. Presets (`applyPreset`)
- **`meta`**: Instagram (`feed_post`, `reel`, `story`) + Facebook (`fb_post`, `fb_reel`) + Threads (`threads_post`).
- **`video`**: TikTok (`tiktok_video`) + Instagram (`reel`) + YouTube (`yt_short`).
- **`persona`**:
  - Creative/TuneMavens personas (`side !== 'business'`): Instagram (`reel`, `story`) + TikTok (`tiktok_video`) + YouTube (`yt_short`, `yt_community`).
  - Business personas (`side === 'business'`): LinkedIn (`li_post`) + Instagram (`feed_post`, `carousel`) + X (`tweet`, `thread`).

### D. WizardContext Hydration & Output Scheduling
- Reads `useWizard()` on mount: if `wizard?.appliedFromWizard`, pre-populates `topic` and `goal` from `wizard.state`.
- On generation (`handleGenerateCaptions`), renders one `SocialOutputBlock` per selected `(platformId, formatId)` pair with **Copy** and **Schedule** buttons; clicking **Schedule** posts directly to `POST /api/social-ai/scheduled` for tomorrow's timestamp and refreshes `scheduledPosts`.
- Includes `<AppHelpAiControls appId="social" persona={user?.persona || 'creator'} compact />` in the Studio Header.

---

## 5. Verification Checklist for TuneMavens Agent
1. Mount `social_ai_router` in TuneMavens `server.py` and verify `GET /api/social-ai/assets`, `GET /api/social-ai/styles`, `GET /api/social-ai/scheduled`, `POST /api/social-ai/recommendations`, and `POST /api/social-ai/generate-art` return `200`.
2. Verify all **5 studio tabs** (`Campaign Wizard`, `AI Visuals Studio`, `Content Calendar`, `Assets & Styles`, `AI Recommendations`) and **3 wizard steps** function end-to-end, including **1-Click Schedule** from Step 3 to Content Calendar.
3. Confirm `WizardShell` wraps `SocialAI` cleanly with `min-width: 0; max-width: 100%; overflow-x: hidden` (no horizontal viewport overflow) and zero lightning icons or gradient buttons.
