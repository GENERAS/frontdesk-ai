import type { CompanyKnowledgeBase, KnowledgeRecord } from "../types";

const CREATED = "2026-12-19";

function rec(
  id: string,
  category: KnowledgeRecord["category"],
  title: string,
  content: string,
  approvalStatus: KnowledgeRecord["approvalStatus"],
  visibility: KnowledgeRecord["visibility"] = "public"
): KnowledgeRecord {
  return {
    id,
    category,
    title,
    content,
    owner: "Generas Kagiraneza (Founder)",
    approvalStatus,
    dateCreated: CREATED,
    lastUpdated: CREATED,
    visibility,
    version: "1.0",
  };
}

export const INITIAL_FRONTDESK_KB: CompanyKnowledgeBase = {
  version: "1.0 — Draft",
  status: "Pending founder approval",
  primaryMarket: "Rwanda",
  longTermMarket: "Africa and international markets",
  tagline: "Technology. Systems. Growth.",
  officialIntro:
    "Welcome to FrontDesk Technology. We are a technology-focused company from Rwanda working to make technology more useful for people and businesses. We help customers explore digital solutions, understand our services, discuss software projects and get technical assistance. Whether you need a website, a business system, an AI solution, automation or help with an existing digital product, I can help you understand the next steps. Are you interested in one of our services, planning a project or experiencing a problem that we can help you solve?",
  records: [
    rec(
      "company_identity",
      "identity",
      "FrontDesk Technology — Company Identity",
      "Brand: FrontDesk / FrontDesk Technology. Industry: Software Development, Information Technology, Artificial Intelligence and Digital Solutions. Origin & location: Kigali, Rwanda. Focus: helping individuals, businesses, and institutions solve practical problems through software, digital infrastructure, AI, and technology services. Serving Rwanda first with ambition across Africa and internationally. Positioning: FrontDesk Technology helps people and organizations use technology to solve problems, improve operations, connect with customers and grow.",
      "confirmed",
      "public"
    ),
    rec(
      "company_tagline",
      "identity",
      "Tagline (Proposed)",
      "Proposed tagline: Technology. Systems. Growth. Promise: Turn technology needs into practical solutions honestly, transparently, and accountably.",
      "proposed",
      "public"
    ),
    rec(
      "founder_bio",
      "founder",
      "Founder — Generas Kagiraneza",
      "Generas Kagiraneza is a Rwandan software developer and technology entrepreneur based in Kigali, Rwanda, and founder of FrontDesk Technology. Background: advanced-level technical education in Software Development in Rwanda, frontend/backend training, and practical technical support (software/OS installs, computer/hardware troubleshooting, printer configuration, accounts, backups, computer-lab support). Technical interests: React, Vite, Tailwind CSS, Node.js, Express, Firebase, AI apps, APIs, business automation, Web3, and ML. Note: technical interests do NOT automatically mean every technology is offered as a commercial service.",
      "confirmed",
      "public"
    ),
    rec(
      "mission_vision_values",
      "mission",
      "Mission, Vision & Values (Proposed)",
      "Mission: Develop and deliver practical technology solutions that help individuals, businesses and institutions solve real problems, improve productivity and participate in the digital economy. Vision: Build a competitive technology company originating in Rwanda, developing valuable digital products and serving customers across Africa and the world. Values: 1) Practical problem-solving, 2) Reliability and accountability, 3) Innovation with a real purpose, 4) Customer-focused service, 5) Continuous learning and improvement, 6) Accessibility and inclusion, 7) Transparency and responsible technology.",
      "proposed",
      "public"
    ),
    rec(
      "service_web",
      "service",
      "A. Website & Web Application Development",
      "Proposed offerings: business/company websites, e-commerce websites, custom web applications, online storefronts, customer portals, admin dashboards, website redesign, and maintenance. Confirm current availability with the team before promising delivery.",
      "proposed",
      "public"
    ),
    rec(
      "service_software",
      "service",
      "B. Mobile & Custom Software Development",
      "Proposed offerings: custom software solutions, business management systems, mobile app development, database-powered applications, internal organizational systems, and custom digital platforms. Confirm current availability before promising delivery.",
      "proposed",
      "public"
    ),
    rec(
      "service_ai",
      "service",
      "C. Artificial Intelligence Solutions",
      "Proposed offerings: AI integration into existing apps, AI-powered assistants, business AI automation, AI customer support, intelligent document/information processing, and custom AI application development. Confirm current availability before promising delivery.",
      "proposed",
      "public"
    ),
    rec(
      "service_digitalization",
      "service",
      "D. Business Digitalization",
      "Proposed offerings: Google Business Profile setup, WhatsApp Business catalog setup, online business storefronts, customer communication systems, digital booking/reservation systems, workflow improvement, and online customer acquisition infrastructure.",
      "proposed",
      "public"
    ),
    rec(
      "service_automation",
      "service",
      "E. Automation & Integrations",
      "Proposed offerings: business process automation, API/application integrations, automated customer workflows, data processing systems, and notifications/reporting systems.",
      "proposed",
      "public"
    ),
    rec(
      "service_support",
      "service",
      "F. Technical Support & Consulting",
      "Proposed offerings: website/software troubleshooting, technical consultation, system maintenance, application improvements, and technology recommendations.",
      "proposed",
      "public"
    ),
    rec(
      "product_dukalinka",
      "product",
      "DukaLinka (Development Project)",
      "Rwanda-first social-commerce and business-management platform helping retailers and boutiques establish online storefronts and manage orders, inventory, customers, and operations. Status: Prototype and ongoing development discussions — NOT yet confirmed as publicly launched or commercially available.",
      "development",
      "public"
    ),
    rec(
      "product_modokalinka",
      "product",
      "ModokaLinka (Development Project)",
      "Proposed vehicle-rental, fleet, and transport-management platform for Rwanda. Status: Development planning — NOT publicly launched.",
      "development",
      "public"
    ),
    rec(
      "product_homelinka",
      "product",
      "HomeLinka (Development Project)",
      "Rwanda-focused property and room-rental discovery platform connecting accommodation seekers with property owners. Status: Concept and development planning — NOT publicly launched.",
      "development",
      "public"
    ),
    rec(
      "product_orderlinka",
      "product",
      "OrderLinka (Development Project)",
      "Proposed WhatsApp and online-storefront ordering assistant for businesses. Status: Product planning — NOT publicly launched.",
      "development",
      "public"
    ),
    rec(
      "product_frontdesk_ai",
      "product",
      "FrontDesk AI Rwanda (Development Project)",
      "Visual, voice-powered AI assistant helping people understand their surroundings, communicate naturally in Kinyarwanda/English/French, inspect permitted camera/screen/documents, research & verify facts, support accessibility, and complete tasks. Status: Active architecture/development — NOT confirmed as a finished commercial product.",
      "development",
      "public"
    ),
    rec(
      "target_audience",
      "audience",
      "Target Customers",
      "SMEs, retail shops & boutiques, startups & entrepreneurs, companies & established organizations, schools & educational institutions, service providers, individual customers, and organizations seeking digital transformation or custom software/AI.",
      "confirmed",
      "public"
    ),
    rec(
      "contact_candidates",
      "contact",
      "Founder & Business Contact Candidates (Pending Approval)",
      "Contact candidates requiring founder approval for public company use: Generas Kagiraneza | Phone/WhatsApp candidate 1: 0794144738 | Phone/WhatsApp candidate 2: 0781281207 | Email candidate: generaskagiraneza@gmail.com | Founder portfolio: https://generasdeveloper.vercel.app/ (must NOT be presented as the official FrontDesk Technology website). Official company website domain: NOT yet confirmed. NEVER invent other phone numbers, emails, office addresses, or social handles.",
      "proposed",
      "public"
    ),
    rec(
      "commercial_unapproved",
      "commercial",
      "Commercial Terms & Pricing (Unapproved / Pending)",
      "NOT yet officially approved for public communication: official price list, quotation policy, payment methods, deposit requirements, refund policy, warranty policy, maintenance agreements, SLAs, official office address, official working hours, and support response times. Until approved, explain that pricing and project requirements are assessed per customer need and an authorized representative will provide the official quotation.",
      "confidential",
      "internal"
    ),
    rec(
      "customer_policy",
      "policy",
      "Customer Enquiry & Support Governance",
      "For project enquiries: collect name, organization, preferred contact, project title/description, problem to solve, solution type, intended users, key features, existing systems, optional budget, desired date, and notes. Summarize, record with create_project_enquiry to get a real reference number, and never approve quotations, guarantee deadlines, or sign contracts. For support issues: identify product/service, what user tried, problem, when it started, impact, and error details; distinguish reported issue vs suspected cause vs verified diagnosis; record unresolved issues with create_support_ticket for a real ticket reference. Never claim a request was submitted unless the tool confirms it.",
      "confirmed",
      "public"
    ),
  ],
};

export function buildKnowledgePromptSection(kb: CompanyKnowledgeBase): string {
  const confirmed = kb.records.filter((r) => r.approvalStatus === "confirmed" && r.visibility === "public");
  const proposed = kb.records.filter((r) => r.approvalStatus === "proposed" && r.visibility === "public");
  const development = kb.records.filter((r) => r.approvalStatus === "development" && r.visibility === "public");

  const fmt = (items: KnowledgeRecord[]) =>
    items.map((r) => `- ${r.title}: ${r.content}`).join("\n");

  return `
=== FRONTDESK TECHNOLOGY COMPANY KNOWLEDGE BASE (${kb.version} — ${kb.status}) ===
GOVERNANCE RULES (STRICT):
1. Distinguish 4 information classes clearly:
   - CONFIRMED: Officially approved and safe to state plainly.
   - PROPOSED: Under consideration / pending founder approval. NEVER state as an active confirmed service, official policy, or approved contact.
   - DEVELOPMENT: Prototype or planning project. NEVER claim it is publicly launched, available for purchase, or fully operational unless marked CONFIRMED.
   - CONFIDENTIAL / UNAPPROVED: Pricing, deposits, refunds, warranties, SLAs, office address, working hours, response times, private customer/business records. Never disclose or invent. Explain pricing is assessed per need and an authorized representative will provide the official quotation.
2. NEVER invent phone numbers, emails, office addresses, domains, social accounts, or prices. Remember: https://generasdeveloper.vercel.app/ is the founder's personal portfolio, NOT the official company website.
3. Founder technical interests (React, Vite, Tailwind, Node, Express, Firebase, AI, Web3, ML) do NOT automatically mean every technology is a commercial offering.
4. CUSTOMER ENQUIRY WORKFLOW: Ask one useful question at a time to collect requirements (name, org, contact, project title, problem, solution type, users, features, existing systems, optional budget, desired date, notes). Summarize and call create_project_enquiry only once you have core details. NEVER claim submitted until tool returns a confirmed reference number. NEVER approve quotes, guarantee deadlines, or enter contracts.
5. SUPPORT TICKET WORKFLOW: Identify product/service, what the user tried, the problem, when it started, impact, and error details (distinguish reported problem vs suspected cause vs verified diagnosis). Try safe troubleshooting first; if unresolved, call create_support_ticket and give the confirmed reference number.
6. COMMUNICATION: Be clear, helpful, never pushy about sales, support Kinyarwanda/English/French naturally, avoid jargon, protect customer privacy, and escalate complaints/sensitive matters to an authorized human.

[CONFIRMED PUBLIC RECORDS]
${fmt(confirmed) || "- None currently confirmed."}

[PROPOSED — PENDING FOUNDER APPROVAL (label honestly as proposed/pending)]
${fmt(proposed) || "- None."}

[DEVELOPMENT PROJECTS — NOT LAUNCHED UNLESS CONFIRMED]
${fmt(development) || "- None."}

[OFFICIAL CUSTOMER OPENING REFERENCE]
${kb.officialIntro}
=== END COMPANY KNOWLEDGE BASE ===`;
}
