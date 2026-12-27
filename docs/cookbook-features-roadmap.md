# Bujila × Sarvam Cookbook Features Roadmap

Build **one feature at a time**, polish and verify it end-to-end (backend, mobile UI, audio, and token/credit logging), and only then move to the next feature.

---

## Status Overview

| Order | Feature | Sarvam APIs | Status |
| :--- | :--- | :--- | :--- |
| 1 | **Page-by-Page Scanner & Book Summary Narrator** | Document AI (`/doc-ai/parse`), `sarvam-105b`, `sarvam-translate:v1` / `mayura:v1`, `bulbul:v3` | `pending` |
| 2 | **Regional Doubt Solver** | `/text-lid`, `saaras:v3`, Document AI, `sarvam-105b`, `bulbul:v3` | `done` |
| 3 | **AI Graph Generator** | `sarvam-105b` (strict JSON `ChartSpec` + Indic script labels) | `done` |
| 4 | **AI Presentation Architect** | `sarvam-105b`, `sarvam-translate:v1` / `mayura:v1`, `bulbul:v3` | `done` |

---

## Feature 1: Page-by-Page Photo / Image / PDF Scanner & Book Summary Narrator

> **Goal:** Let a learner snap a photo, pick an image, or upload a PDF; split it into pages; and explain **one page at a time** in **Simple**, **Doubt**, or **Long** mode with regional translation, Romanized pronunciation, and **Bulbul `bulbul:v3`** narration.

### Checklist
- [ ] **Shared (`packages/shared/src/studio.ts`)**: Add `ExplainModeSchema` (`simple | doubt | long`) and `DocumentPageSchema`.
- [ ] **DB (`apps/api/src/db/schema.ts`)**: Add `study_documents` and `study_document_pages` tables (with cached translations and audio URLs to avoid repeat token spend) and run `db:push`.
- [ ] **API Service (`apps/api/src/services/cookbook-services.ts`)**:
  - [ ] Extract text per page from PDF (`pdf-parse` + Sarvam `/doc-ai/parse` fallback) or image/photo (`/doc-ai/parse`).
  - [ ] Generate `simple`, `doubt`, or `long` explanation for a single requested `pageNumber` via `sarvam-105b` (logging tokens & INR cost).
  - [ ] Translate & Romanize into the learner's selected language (`translateWithMayura`, `transliterateToRoman`).
  - [ ] Split explanation into `<= 480`-char chunks with `\n\n\n` pacing and synthesize `bulbul:v3` audio (`advait` / `suhani`), caching audio URLs in DB.
- [ ] **API Routes (`apps/api/src/routes/studio.ts`)**:
  - [ ] `POST /api/studio/documents/ingest`
  - [ ] `GET /api/studio/documents` and `GET /api/studio/documents/:id`
  - [ ] `POST /api/studio/documents/:id/pages/:pageNumber/explain`
- [ ] **Mobile (`apps/platform`)**:
  - [ ] Install `expo-image-picker` and `expo-document-picker` (SDK 52 compatible).
  - [ ] Build `apps/platform/src/app/(protected)/scanner.tsx` with Camera / Image / PDF upload, `< Page X of N >` navigator, `Simple | Doubt | Long` mode toggle, language selector, Romanized text toggle, and Bulbul audio player.
  - [ ] Link from `notes.tsx` (Study Hub) and `agent.tsx`.
- [ ] **Verification**:
  - [ ] `npm run typecheck` passes across workspace.
  - [ ] Multi-page PDF & photo tested live end-to-end with `Simple`, `Doubt`, and `Long` modes + audible `bulbul:v3` playback.

---

## Feature 2: Regional Doubt Solver

> **Goal:** Unified doubt solver accepting typed text, voice (`saaras:v3`), or a homework photo (`doc-ai/parse`), auto-detecting the language via Sarvam `/text-lid`, and returning a grade-appropriate step-by-step explanation, Indian analogy, 2–3 practice questions, Romanization, and `bulbul:v3` audio.

### Checklist
- [x] **Shared**: Add `DoubtRequestSchema` and `DoubtResponseSchema` in `packages/shared/src/studio.ts`.
- [x] **API Service**:
  - [x] Add `identifyLanguage` (`/text-lid`) + `solveRegionalDoubt` in `cookbook-services.ts` with `recordAiUsage`.
  - [x] Support optional `audioBase64` (`saaras:v3`) and `imageBase64` (`/doc-ai/parse`).
- [x] **API Route**: `POST /api/studio/doubt`.
- [x] **Mobile**:
  - [x] Add Doubt Solver mode in `studio.tsx`.
  - [x] Display detected language badge, step-by-step answer, practice question cards, Romanized toggle, and Bulbul playback.
- [ ] **Verification**:
  - [x] Typecheck passes.
  - [ ] Live test with Assamese / Hindi / English text, voice, and photo inputs.

---

## Feature 3: AI Graph Generator

> **Goal:** Generate clean, validated charts (`bar`, `line`, `scatter`, `pie`, `stacked_bar`, `area`) from natural-language prompts in English or Indic scripts, rendered natively via `react-native-svg` in `WhiteboardCanvas` (both inside Studio and inline in Guru chat).

### Checklist
- [x] **Shared (`packages/shared/src/whiteboard.ts` & `studio.ts`)**:
  - [x] Add `GraphBlockSchema` (`type: "graph"`) to `WhiteboardBlockSchema`.
  - [x] Add `GraphSpecSchema` validation (finite values, matching series/label lengths, pie non-negative check).
- [x] **API Service & Route**:
  - [x] `generateGraphSpec` in `cookbook-services.ts` with Indic script detection so chart titles/labels match the prompt's language.
  - [x] `POST /api/studio/graph` and inline support inside `/api/playback/agent-stream` & `/agent-turn`.
- [x] **Mobile (`apps/platform`)**:
  - [x] Implement `case "graph":` in `WhiteboardCanvas` (`react-native-svg` for `bar`, `stacked_bar`, `line`, `area`, `scatter`, `pie` with legend & axis labels).
  - [x] Add Graph Generator tab in `studio.tsx` and inline rendering in `agent.tsx`.
- [ ] **Verification**:
  - [x] Unit tests for `GraphSpecSchema` (valid + invalid edge cases).
  - [ ] Live chart generation in English and an Indic language rendered on mobile/web.

---

## Feature 4: AI Presentation Architect

> **Goal:** Generate structured multi-slide study decks (`sarvam-105b` + robust bracket JSON parser), translate them into any of the 10 Indian languages (`translateWithMayura`), narrate slides with `bulbul:v3`, and persist/inspect decks in Mobile & Admin.

### Checklist
- [x] **Shared**: Add `PresentationSlideSchema` and `PresentationDeckSchema` in `packages/shared/src/studio.ts`.
- [x] **DB (`apps/api/src/db/schema.ts`)**: Add `study_presentations` table (run `db:push` when Postgres is running).
- [x] **API Service & Routes**:
  - [x] `generatePresentationDeck` + `narratePresentationSlide` in `cookbook-services.ts`.
  - [x] `POST /api/studio/presentations`, `POST /api/studio/presentations/stream`, `GET /api/studio/presentations`, `GET /api/studio/presentations/:id`, `POST /api/studio/presentations/:id/narrate`.
- [x] **Mobile & Admin**:
  - [x] Add Presentation Architect (`Slides`) tab in `studio.tsx` with slide carousel, speaker notes, language selector, and Play Slide Voice.
  - [ ] Add **Studio & Scans** panel in `apps/admin` to inspect saved decks, scans, and token/cost logs.
- [ ] **Verification**:
  - [x] Unit test for bracket-scanning JSON slide parser.
  - [ ] Live deck generation, translation, and slide narration verified end-to-end.
