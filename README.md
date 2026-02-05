# 🌌 ZenithBar

**ZenithBar** is a premium, all-in-one desktop companion for power AI users. It combines a sophisticated **AI Quota Monitor** (Zenith) with a high-performance **Local AI Gateway** (Zenith Nexus).

Designed for developers and enthusiasts who rely on multiple AI services, ZenithBar provides a unified interface to monitor your limits, balance request loads, and maintain absolute privacy over AI interactions.

---

## 🚀 Key Features

### 📊 Zenith (Unified Quota Monitor)
Monitor your AI quotas across different services in real-time.
- **Multi-Account Sync:** Link multiple Google accounts to track usage for Gemini,experimental tiers, and more.
- **Instant Status:** A quick-glance dashboard showing remaining tokens and plan details.
- **Visual Insights:** Beautifully rendered progress bars and status indicators for every account.

### ⚖️ Zenith Nexus (AI Load Balancer)
Zenith Nexus is a local API Gateway that exposes a standard OpenAI-compatible endpoint.
- **Unified Access:** Connect to Groq, Gemini, DeepSeek, Cerebras, OpenAI, and Local Models (LM Studio, Ollama) through a single URL: `http://localhost:8888/v1`.
- **Round Robin Balancing:** Automatically rotates requests across all enabled providers to distribute load and optimize free-tier quotas.
- **Intelligent Failover:** If a provider hits a rate limit (429) or server error (5xx), Nexus immediately retries using the next available provider.
- **Global Prompt Injection:** Define a persistent System Prompt (Persona, Coding Style, etc.) that Nexus applies to **every** request automatically.
- **Built-in Playground:** Test your provider setup and prompts directly within the application.

---

## 🛡️ Security & Privacy

Security is at the heart of ZenithBar.
- **Encrypted Storage:** All API keys and sensitive credentials are encrypted using Electron's `safeStorage` API, leveraging hardware-backed encryption where available.
- **Local-First Architecture:** Your data never leaves your machine. ZenithBar communicates directly with AI providers; there is no intermediate tracking server.
- **Protected API Access:** The local Nexus server is protected by an auto-generated Master Key (`sk-zenith-...`). External tools only gain access if you provide this secret.

---

## 🛠️ Tech Stack

- **Framework:** [Electron](https://www.electronjs.org/) (Desktop)
- **Frontend:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS (Modern Glassmorphism Design)
- **API Engine:** Express.js Proxy Server
- **Authentication:** Google OAuth 2.0 (Local PKCE)

---

## 🗺️ Roadmap (Upcoming Features)

- [ ] **Advanced Usage Analytics:** Detailed charts and historical data of AI requests.
- [ ] **Smart Provider Tagging:** Group providers by "Fast", "Smart", or "Cheap" and route requests via model tagging.
- [ ] **Request/Response Logging:** Local history of all interactions for debugging and auditing.
- [ ] **Custom Plugin Middleware:** Ability to add custom JS scripts to intercept and modify request payloads.

---

## 👨‍💻 Developed By

**Zenith** developed with ❤️ by **Marco Astorga**.
