---
summary: "Zenith Quota Monitoring: Local identity handling, Gemini quota parsing, and UI status mapping."
read_when:
  - Adding or modifying Gemini accounts
  - Debugging quota refresh or dashboard visualization
  - Adjusting Zenith menu labels or model metrics
---

# Zenith (Quota Monitoring)

Zenith is the integrated usage monitoring engine for **ZenithBar**. It tracks and visualizes AI quotas, specifically focusing on Gemini-based accounts (including experimental and enterprise tiers).

## Data Flow & Architecture

Zenith operates locally by synchronizing with your linked Google accounts via OAuth 2.0.

1. **Authentication (PKCE)**
   - Performed locally on port `8888`.
   - Credentials (refresh tokens) are encrypted using Electron `safeStorage`.
   
2. **Quota Synthesis**
   - **Endpoint:** `https://generativelanguage.googleapis.com/v1beta/projects/{project}/quotaGroups`
   - **Metrics Tracked:**
     - Token remaining fraction.
     - Reset timestamps.
     - Call frequency limits.

3. **Background Refresh**
   - Zenith refreshes quotas every 15 minutes or upon manual trigger in the dashboard.
   - Failures are silently logged to prevent UI disruption, with status markers appearing in the "Zenith" provider view.

## Integration with Zenith Nexus

While Zenith Nexus acts as the API Router (balancing requests), **Zenith** acts as the source of truth for the router's load balancing weights.

- **Weighting:** The router can look at Zenith's synchronized quotas to prioritize accounts with higher remaining capacity.
- **Failover:** If Zenith detects a hard limit, Nexus automatically marks that provider as "exhausted" for the remainder of the quota period.

## UI Mapping

- **Provider Sidebar:** Listed as `Zenith` (Quota Monitor).
- **Detail View:** Shows an "Operational" badge when sync is healthy.
- **Alerts:** Provides "Quota Monitoring Only" warnings to clarify that this specific view is for metrics, not for making direct chat requests (which is handled by the Nexus Playground).

## Key Files

- `src/components/AccountProviders.tsx` (Dashboard UI)
- `src/components/AccountsManager.tsx` (Account Linker)
- `electron/google-api.ts` (Quota Fetching Logic)
- `electron/proxy/provider-manager.ts` (Provider Lifecycle)
