# OAuth Path Finder

An interactive guide and live research tool that helps developers and AI agent builders understand how to set up and get approval for provider OAuth apps before launching user-facing integrations.

## What It Does

When an agent or application needs to connect to a third-party app via OAuth, builders face three recurring questions:
1. **How hard is it?** (Self-serve vs. review queues, restricted scopes, partner gating, or org/admin approvals.)
2. **How long and how much effort will it take?** (Time to first working test vs. approval wait times and engineering/compliance effort.)
3. **Who does what, and what blocks progress?** (Clear split between `agent`, `you`, and `both`, confidence tags—`docs`, `reported`, `unsure`—and common blockers.)

**OAuth Path Finder** provides:
- **Curated Sample Library:** Ready-to-read guides across distinct difficulty and approval profiles (e.g., GitHub, Slack, Google Workspace scopes, and LinkedIn).
- **687-App Catalog Lookup & Searchable Selector:** Quickly check whether an app appears as **Managed OAuth** or **BYO OAuth** in the catalog snapshot (`data/composio_catalog.json`).
- **Live On-Demand Guide Generation:** Submit any app name or domain outside the sample set to generate a structured guide backed by Gemini + Google Search grounding.
- **Caching, Telemetry & Export:** Caches generated guides (`data/generated_guides.json`), tracks session token/search cost estimates, and lets users copy or download guides as Markdown (`.md`).

---

## Local Setup & Running the App

### 1. Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- A **Gemini API key** (`GEMINI_API_KEY`)

### 2. Install Dependencies
```bash
git clone [https://github.com/Pranav131111/oauth-path-finder.git](https://github.com/Pranav131111/oauth-path-finder.git)
cd oauth-path-finder
npm install
