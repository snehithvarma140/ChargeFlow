# EVFlow assistance

The assistant first provides local, reviewed safety triage. It does not diagnose a vehicle or confirm that it is safe to drive. Model/year-matched manufacturer references and nearby directory links remain separate; photos, GPS, account information and vehicle profiles are not sent to a model.

## Real AI options

* On-device Chrome Prompt API: if an already-installed model is available, the user can explicitly request AI symptom classification. No model download is triggered. Device compatibility varies.
* Optional online Gemini 3.5 Flash-Lite: off by default. On the user’s explicit request, only reviewed, anonymized symptom text and warning colour are sent through the serverless route. Free-tier Gemini terms prohibit personal/confidential information and permit human review and product-improvement use. Users must be 18+ for this option. The prompt is restricted to a predefined category; generated instructions, diagnoses, links, or commands are never displayed. Local safety urgency cannot be reduced by AI.

## Online setup (not enabled until confirmed)

In a dedicated Google AI Studio project, confirm free-tier availability and keep Cloud Billing disabled. Then store `EVFLOW_GEMINI_API_KEY` and `EVFLOW_AI_FREE_TIER_CONFIRMED=true` as server-only environment variables. Never put the key into frontend code, chat, logs, or commits. Do not configure an automatically billed account. Redeploy, verify GET /api/assist returns onlineAvailable:true, and exercise one non-sensitive symptom through the consent screen. A blocked, timed-out, malformed, or over-limit result falls back to local guidance.

The route uses a fixed model and origin checks, strict bounded consent payload, timeout, and per-process quota (8 requests/minute and 80/day); distributed deployments can exceed the process-local limit. Provider billing-disabled quota is the final cost boundary. Add distributed application-user abuse controls and region/age controls before public production AI deployment.

Official references (reviewed Dec 30, 2026):
- https://developer.chrome.com/docs/ai/prompt-api
- https://ai.google.dev/gemini-api/docs/pricing
- https://ai.google.dev/gemini-api/terms
- https://ai.google.dev/api/generate-content
- https://www.mgmotor.co.in/vehicles/mgzsev-electric-car-in-india/mg-e-shield-services
- https://www.mgmotor.co.in/blogs/how-long-does-an-ev-battery-last
- https://www.mgmotor.co.in/contact-us

## EV Chat
The Assistance page includes a bottom-right EV Chat launcher. Its conversation is session-only and uses a curated EV education/feature guide, context for follow-up questions, and local safety triage for warnings. The chat never pretends to be unrestricted live AI: configured providers interpret symptom category only, following the same approval and safety rules above. Existing photo, microphone, and detailed warning checks remain available.
