# SPM-NIWAS — Task & Project Management Portal (`NIWAS Projects`)
**Product Overview, Architecture & Functional Specification (For Google AI Studio)**

---

## 1. Purpose & Domain Context
**NIWAS Projects** is an internal governance, coordination, and execution portal built for **Dr. Syama Prasad Mookerjee National Institute of Water and Sanitation (SPM-NIWAS)**, Government of India. 

The application enables institutional leadership (`Super Admin`), administrative coordinators (`Admin`), and assigned officers (`User` / Nodal & Reporting Officers) to manage multi-milestone **Projects**, standalone **Tasks**, lightweight deadline-bound **Tasklets**, automated **Google Workspace email notifications**, and **AI-assisted email triage**.

---

## 2. Technical Architecture & Design Constraints
* **Single-File Architecture:** Entire frontend (HTML5, Tailwind CSS via CDN, Inter typography, and ES Module JavaScript) resides in a single self-contained `index.html` file.
* **Authentication & Session Management:**
  * Firebase Authentication (**Sign in with Google**).
  * Restricted strictly to pre-registered workspace users (authorized office Google Workspace `@spmniwas.in` / registered accounts). Unregistered accounts are blocked at the login gate.
  * Persistent **7-day session policy** with automatic expiry checks.
* **Data Persistence & Offline Resilience:**
  * **Primary Cloud Store:** Firebase Cloud Firestore (`artifacts/niwas-pm/public/data/...`) with real-time `onSnapshot` listeners and intelligent merge logic (`mergeItemsCollection`, `mergeNodalsCollection`) to prevent overwriting concurrent updates.
  * **Local Fallback & Large File Cache:** Mirrors workspace state in `localStorage` and stores uploaded binary files (`> 700 KB`) in browser **IndexedDB** so inline document previews survive page reloads and offline sessions.
* **Email Engine:** Integrates directly with a **Google Apps Script Web App** (`POST` endpoint secured by `secretKey`) to dispatch automated emails from the official coordination desk without opening external mail clients.
* **UI/UX Conventions:**
  * Clean slate/indigo/emerald institutional palette (`rounded-2xl` / `rounded-3xl` cards).
  * Strict ban on native browser `alert()`, `confirm()`, or `prompt()` dialogs for core workflows—all confirmations, warnings, and forms use custom modal dialogs and toast notifications.
  * Indian date display format (`DD-MM-YY`) across dashboards, timelines, and logs.

---

## 3. Role-Based Access Control (RBAC)
1. **Super Admin (`director@spmniwas.in`):**
   * Full access to all Projects, Tasks, Tasklets, Users & Permissions, Tasklet Access toggles, Email & AI Inbox settings, and protected account safeguards.
2. **Admin (`admin@spmniwas.in`):**
   * Can create Projects and Tasks, manage Users (Add/Edit/Remove with automatic email triggers), configure Email & AI Inbox, and access Tasklets.
3. **User (`nodal1@spmniwas.in`, etc.):**
   * Can create Tasks, manage assigned Tasks/Projects, post progress updates, upload supporting documents, and access Tasklets only if explicitly granted permission by Super Admin.

---

## 4. Core Functional Modules

### A. Unified Dashboard (`Dashboard`)
* **KPI Summary Cards:** Live counters for **Active Projects** and **Active Tasks** (with completed counts).
* **Unified Filterable List:** Displays both Projects and Tasks sorted by upcoming target deadline and creation timestamp.
* **Controls:** Instant search across titles/descriptions/nodals, radio filter (`All`, `Projects`, `Tasks`), and status dropdown (`Active`, `All`, `Completed`, `Abandoned`).

### B. Projects & Tasks Management (`Projects` & `Tasks` + `Item Details View`)
* **Creation Dialogs (`Add Project` / `Add Task`):**
  * Captures **Name** (auto-capitalized), **Nodal Officer**, and **Reporting Officer** (searchable dropdowns starting blank to force explicit selection).
  * Automatically triggers notification emails upon creation: instructing the **Nodal Officer** to fill in scope/details immediately and intimating the **Reporting Officer**.
* **Two-Column Detail Workspace (30% Left / 70% Right):**
  * **Left Column (30%):**
    * Item metadata (`Created by`, `Created Date`, interactive `Deadline` picker).
    * Rich-text **Description** editor (50-word limit, **Bold** and **Numbered List** formatting toolbar, live word countdown).
    * Role ownership summary (`Nodal`, `Reporting`, `Members`).
    * **Documents Section:** Supports `+ Upload File` (`.pdf`, `.doc`, `.docx`, `.jpg`, `.jpeg`, `.png` — up to 10 for Tasks, 25 for Projects) and `Add URL` (Google Drive / web links).
  * **Right Column (70%):**
    * **Inline Document Previewer:** Clicking any attached file or URL renders it directly in the right pane (PDF iframe, image viewer, Mammoth.js DOCX-to-HTML renderer, Google Drive embed, or structured sample preview) with a `✕ Close` button.
    * **Progress Updates Feed:** Chronological log (100-word limit per update, up to 20 updates for Tasks / 50 for Projects).
    * **Task-to-Project Conversion:** Active Tasks can be converted into full Projects via confirmation modal, unlocking **Project Timelines** and **Project Tasks** breakdown.
  * **Lifecycle Controls:** `Completed`, `Abandoned` (requires mandatory abandonment reason up to 20 words), and `Reopen` (locks editing while closed/abandoned).

### C. Project Timelines & Sub-Tasks (`Project Details` → `Project Timeline Page`)
* **Project Tasks Table:** Breakdown of sub-tasks (up to 50 per project, 10-word task name limit) with assignee, due date, and completion checkboxes.
* **Project Timeline Page (70% / 30% Split Spine):**
  * Automatically plots anchor milestones (**Project Target Deadline** at the top, **Today** marker, and **Project Initiated / Start** at the bottom) alongside all **Project Tasks** and custom **Timeline Activities** (third-party events/decisions) in reverse chronological order.
  * Features single-line compact cards on the **70% left lane**, color-coded milestone nodes along the vertical axis, and dates/status badges on the **30% right lane**.

### D. Tasklet Module (`Tasklet`)
* Lightweight, rapid execution tracker for time-sensitive micro-tasks (access controlled per user by Super Admin).
* **Creation:** Requires **Task Name** plus mandatory **Deadline Date** and **Deadline Time** (past dates/times blocked).
* **Two-Pane Split Workspace (45% Left / 55% Right):**
  * **Left Pane (45%):** 5 status tabs with live counts (`All`, `Overdue` — auto-detected when deadline date/time passes, `Active`, `Abandoned`, `Closed`) and paginated list (10 per page).
  * **Right Pane (55%):** 50-word max description with **debounced auto-save** (`450ms` + on blur) and live status indicator. **Abandoned** and **Close** buttons enforce that a non-empty description is saved first—displaying an inline warning if clicked while empty.

### E. Office Calendar (`Office Calendar 2026`)
* Accessible from the user settings dropdown mini-calendar.
* Full 12-month 2026 calendar highlighting **Gazetted Holidays (Red Days)**, **Saturdays/Sundays**, and **Restricted Holidays** per official Govt. of India / CGEWCC circular.

### F. Settings: Users & Permissions (`Users & Permissions`)
* **All Users:** View, add, edit, and remove users (`Admin` / `User`). Adding or removing a user automatically dispatches the corresponding system email.
* **Usage History:** Tracks last login recency and 30-day active hours per user.
* **Tasklet Access (Super Admin Only):** Per-user checkbox toggles to grant/revoke Tasklet access (automatically emailing the user when granted).

### G. Settings: Email & AI Inbox (`Email & AI Inbox`)
Organized into **5 dedicated sub-tabs**:
1. **Email Engine:** Configure Google Apps Script Web App URL, Secret Key, Sender Display Name, and send test emails.
2. **AI Inbox (40% / 60% Split):**
   * **Left Panel (40%):** Lists connected Google Workspace / Gmail inboxes (one per line) with scan status, proposal badge count, `Scan`, and `+ Add` controls.
   * **Right Panel (60%):** Filters and displays emails and AI-extracted action proposals for the selected inbox with one-click `Import` (converts directly into a Task) or `Dismiss`.
3. **Email Templates:** Two-pane live template editor supporting dynamic placeholders (`{{name}}`, `{{email}}`, `{{role}}`, `{{loginUrl}}`, `{{title}}`) for system and custom templates.
4. **Email Triggers:** Complete directory of all 7 automated and manual email triggers across the portal, showing trigger condition, source screen, recipient, dispatch mode, and direct links to edit their templates.
5. **Email History:** Searchable, chronological audit table of all outbound emails dispatched by the portal.