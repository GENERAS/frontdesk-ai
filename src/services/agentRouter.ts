import type { AgentCapability, AutonomyLevel } from "../types";

export interface IntentRouteResult {
  intentCategory:
    | "job_search"
    | "scholarship_search"
    | "internship_search"
    | "business_strategy"
    | "affordability_math"
    | "document_help"
    | "visual_inspection"
    | "screen_guidance"
    | "learning_path"
    | "application_prep"
    | "scam_security"
    | "sensitive_action"
    | "professional_referral"
    | "translation"
    | "writing_draft"
    | "scheduling"
    | "digital_service"
    | "troubleshooting"
    | "general_conversation";
  capabilities: AgentCapability[];
  autonomyLevel: AutonomyLevel;
  requiresFreshSearch: boolean;
  requiresConfirmation: boolean;
  refuseSecretCollection: boolean;
  needsProfessionalReferral: boolean;
  recommendedFirstQuestion: string;
}

export interface RouteContext {
  hasCamera?: boolean;
  hasScreen?: boolean;
  hasDocument?: boolean;
}

/**
 * Deterministic safe arithmetic evaluator (no eval / Function).
 * Supports +, -, *, /, %, parentheses, and decimals.
 */
export function safeCalculate(expression: string): {
  ok: boolean;
  result?: number;
  error?: string;
} {
  const cleaned = expression.replace(/,/g, "").replace(/\s+/g, "");
  if (!cleaned || cleaned.length > 200) {
    return { ok: false, error: "Invalid or empty expression." };
  }
  if (!/^[0-9+\-*/().%]+$/.test(cleaned)) {
    return {
      ok: false,
      error: "Expression contains unsupported characters. Use numbers and + - * / ( ) %.",
    };
  }

  let index = 0;

  function peek(): string {
    return cleaned[index] ?? "";
  }

  function consume(): string {
    const ch = cleaned[index] ?? "";
    index += 1;
    return ch;
  }

  function parseExpression(): number {
    let value = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const rhs = parseTerm();
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  }

  function parseTerm(): number {
    let value = parseFactor();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const rhs = parseFactor();
      if ((op === "/" || op === "%") && rhs === 0) {
        throw new Error("Division by zero is not allowed.");
      }
      if (op === "*") value *= rhs;
      else if (op === "/") value /= rhs;
      else value %= rhs;
    }
    return value;
  }

  function parseFactor(): number {
    if (peek() === "+") {
      consume();
      return parseFactor();
    }
    if (peek() === "-") {
      consume();
      return -parseFactor();
    }
    if (peek() === "(") {
      consume();
      const value = parseExpression();
      if (peek() !== ")") {
        throw new Error("Missing closing parenthesis.");
      }
      consume();
      return value;
    }
    const start = index;
    let dotCount = 0;
    while (/[0-9.]/.test(peek())) {
      if (peek() === ".") dotCount += 1;
      if (dotCount > 1) throw new Error("Invalid number format.");
      consume();
    }
    if (start === index) {
      throw new Error("Expected a number.");
    }
    const num = Number(cleaned.slice(start, index));
    if (!Number.isFinite(num)) {
      throw new Error("Number out of range.");
    }
    return num;
  }

  try {
    const raw = parseExpression();
    if (index !== cleaned.length) {
      return { ok: false, error: "Unexpected trailing characters in expression." };
    }
    if (!Number.isFinite(raw)) {
      return { ok: false, error: "Calculation did not produce a finite number." };
    }
    return { ok: true, result: Math.round(raw * 10000) / 10000 };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not evaluate expression.",
    };
  }
}

/**
 * Validates that a grounded URL uses a safe http/https scheme.
 */
export function sanitizeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Central deterministic capability & permission router.
 * Recognizes Kinyarwanda, English, French, and mixed-language goals.
 */
export function routeUserIntent(
  input: string,
  context: RouteContext = {}
): IntentRouteResult {
  const q = input.toLowerCase().trim();

  // Secret / credential safety check — never collect passwords, PINs, OTPs
  if (
    /\b(password|pin\b|momo pin|otp|verification code|one-time code|cvv|ijambobanga|mot de passe|code secret)\b/i.test(
      q
    ) &&
    /\b(take|enter|store|save|type|use my|give you|here is|here's|ngiyi|dore|voici|mon pin|my pin|my password)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "sensitive_action",
      capabilities: ["conversation"],
      autonomyLevel: 3,
      requiresFreshSearch: false,
      requiresConfirmation: true,
      refuseSecretCollection: true,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "I cannot accept or store passwords, PINs, or OTP codes. Please enter those privately yourself — tell me when you're on the next screen.",
    };
  }

  // Scam / fraud / suspicious payment request
  if (
    /\b(scam|fraud|fake link|suspicious|phishing|ubutekamutwe|arnaque|unknown sender|double my money|lottery|urgent transfer|send momo|momo request|prize)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "scam_security",
      capabilities: context.hasCamera || context.hasScreen
        ? ["live_camera", "image_understanding", "web_research"]
        : ["conversation", "web_research"],
      autonomyLevel: 1,
      requiresFreshSearch: true,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Don't send money or tap the link yet. Share the message or screenshot so we can check the red flags together.",
    };
  }

  // Irreversible / external financial or submission actions (Level 3)
  if (
    /\b(submit|send the email|send message|pay now|transfer money|buy now|purchase|delete account|publish|bohereza|ishyura|ohereza amafaranga|envoyer|payer|acheter|soumettre)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "sensitive_action",
      capabilities: context.hasScreen
        ? ["screen_analysis", "external_integration", "browser_action"]
        : ["external_integration", "writing_draft"],
      autonomyLevel: 3,
      requiresFreshSearch: false,
      requiresConfirmation: true,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Pause before completing that action. Tell me the exact recipient/amount and confirm you want to proceed.",
    };
  }

  // Medical, legal, or urgent mental-health safety -> human professional referral
  if (
    /\b(diagnose|dosage|prescription|chest pain|bleeding|suicide|self-harm|pregnant|medication dose|court case|lawsuit|legal advice|imiti|umuganga|muganga|avocat|ordonnance|symptome)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "professional_referral",
      capabilities: ["conversation", "human_professional"],
      autonomyLevel: 1,
      requiresFreshSearch: false,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: true,
      recommendedFirstQuestion:
        "I am an AI and cannot diagnose medical conditions or give binding legal advice. Please confirm with a qualified doctor, pharmacist, or lawyer — I can help explain printed terms or prepare questions.",
    };
  }

  // Job search (Kinyarwanda, English, French)
  if (
    /\b(akazi|job|jobs|vacancy|vacancies|hiring|employment|work opportunit(?:y|ies)|emploi|travail|recrutement|career)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "job_search",
      capabilities: ["web_research", "website_inspection", "writing_draft"],
      autonomyLevel: 1,
      requiresFreshSearch: true,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Let's find real matching roles right now. What field, experience, or education do you have?",
    };
  }

  // Scholarship search
  if (
    /\b(scholarship|scholarships|bourses?|bourse|burse|fellowship|tuition funding|study abroad)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "scholarship_search",
      capabilities: ["web_research", "website_inspection", "document_extraction"],
      autonomyLevel: 1,
      requiresFreshSearch: true,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Let's search open scholarships and check eligibility. What level of study and subject are you aiming for?",
    };
  }

  // Internship search
  if (/\b(internship|intern|imenyerezamwuga|stage|stagiaire|attachment)\b/i.test(q)) {
    return {
      intentCategory: "internship_search",
      capabilities: ["web_research", "website_inspection", "writing_draft"],
      autonomyLevel: 1,
      requiresFreshSearch: true,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Let's find current internships in your area. What are you studying and where do you want to work?",
    };
  }

  // Business / customer acquisition / market research
  if (
    /\b(customers?|clients?|business idea|market research|competitors?|sales|profit|marketing|abakiriya|umushinga|ubucuruzi|entreprise|stratégie)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "business_strategy",
      capabilities: ["web_research", "math_calculation", "writing_draft"],
      autonomyLevel: 2,
      requiresFreshSearch: true,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Let's turn that into a concrete customer plan. What do you sell and who is your closest buyer?",
    };
  }

  // Digital government / online services (Irembo, RRA, RDB, passport, visa, EBM tax filing)
  if (
    /\b(irembo|rra|rdb|tin number|passport|visa|national id|driving license|mutuelle|ebm|tax filing|imisoro|indangamuntu)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "digital_service",
      capabilities: ["web_research", "screen_analysis", "website_inspection"],
      autonomyLevel: 1,
      requiresFreshSearch: true,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Let's check the official requirements and walk through it step by step. Are you on the portal now?",
    };
  }

  // Application preparation (CV, cover letter, portal application — checked before generic document_help & math)
  if (
    /\b(apply|application|cv|resume|cover letter|motivation letter|gusaba|kwiyandikisha|postuler|candidature|lettre de motivation)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "application_prep",
      capabilities: ["writing_draft", "document_extraction", "website_inspection"],
      autonomyLevel: 2,
      requiresFreshSearch: false,
      requiresConfirmation: true,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Let's prepare your application cleanly. Share the role/link or requirements first, and we'll review before submitting anything.",
    };
  }

  // Affordability / invoice math / calculations
  if (
    /\b(afford|budget|calculate|how much|total|tax|vat|interest|loan|margin|discount|profit margin|invoice math|fagitire|amafaranga|kubara|calculer|combien|impot)\b/i.test(
      q
    ) ||
    /[0-9]+\s*[+\-*/]\s*[0-9]+/.test(q)
  ) {
    return {
      intentCategory: "affordability_math",
      capabilities: context.hasDocument
        ? ["document_extraction", "math_calculation"]
        : ["math_calculation"],
      autonomyLevel: 1,
      requiresFreshSearch: false,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Let's run the exact numbers. What is the price, your income or available cash, and any monthly obligations?",
    };
  }

  // Document explanation / extraction
  if (
    context.hasDocument ||
    /\b(document|pdf|invoice|receipt|contract|letter|form|fagitire|inyemezabuguzi|ibaruwa|facture|contrat|reçu)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "document_help",
      capabilities: ["document_extraction", "math_calculation", "translation"],
      autonomyLevel: 1,
      requiresFreshSearch: false,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Show or upload the document so I can read its actual text and highlight what matters most.",
    };
  }

  // Visual inspection ("Look at this", "Reba ibi")
  if (
    /\b(look at this|see this|what is this|what does this say|reba ibi|reba hano|regarde ça|c'est quoi)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "visual_inspection",
      capabilities: context.hasScreen
        ? ["screen_analysis"]
        : ["live_camera", "image_understanding"],
      autonomyLevel: 1,
      requiresFreshSearch: false,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Hold it steady in clear light or share the photo/screen — I'll read what's actually visible.",
    };
  }

  // Translation
  if (/\b(translate|in kinyarwanda|in english|in french|sobanura mu|traduire|impinduranyamvugo)\b/i.test(q)) {
    return {
      intentCategory: "translation",
      capabilities: ["translation"],
      autonomyLevel: 1,
      requiresFreshSearch: false,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Send or read the text and tell me which language you want (Kinyarwanda, English, or French).",
    };
  }

  // Writing / drafting
  if (/\b(write|draft|email|proposal|essay|report|message|andika|rédiger|écrire)\b/i.test(q)) {
    return {
      intentCategory: "writing_draft",
      capabilities: ["writing_draft"],
      autonomyLevel: 2,
      requiresFreshSearch: false,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "I can draft that with you right now. Who is it for and what's the main goal?",
    };
  }

  // Learning / study path ("I want to learn AI")
  if (
    /\b(learn|teach me|study|course|tutorial|kwiga|nyigisha|manya|apprendre|cours|python|excel|coding|ai)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "learning_path",
      capabilities: ["conversation", "web_research"],
      autonomyLevel: 1,
      requiresFreshSearch: false,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Awesome goal. Are you starting from zero or already comfortable with the basics?",
    };
  }

  // Scheduling
  if (/\b(schedule|calendar|reminder|appointment|deadline|gahunda|rendez-vous|planifier)\b/i.test(q)) {
    return {
      intentCategory: "scheduling",
      capabilities: ["scheduling"],
      autonomyLevel: 2,
      requiresFreshSearch: false,
      requiresConfirmation: true,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Tell me the date, time, and purpose — note I can help plan it here, though no external calendar is connected yet.",
    };
  }

  // Technical troubleshooting
  if (
    /\b(error|not working|broken|won't open|crash|bug|wifi|phone stuck|ntibikora|ikosa|erreur|bloqué|panne)\b/i.test(
      q
    )
  ) {
    return {
      intentCategory: "troubleshooting",
      capabilities: context.hasScreen
        ? ["screen_analysis", "conversation"]
        : ["live_camera", "conversation"],
      autonomyLevel: 1,
      requiresFreshSearch: false,
      requiresConfirmation: false,
      refuseSecretCollection: false,
      needsProfessionalReferral: false,
      recommendedFirstQuestion:
        "Show me the exact error message or screen so we can diagnose it step by step.",
    };
  }

  return {
    intentCategory: "general_conversation",
    capabilities: ["conversation"],
    autonomyLevel: 1,
    requiresFreshSearch: false,
    requiresConfirmation: false,
    refuseSecretCollection: false,
    needsProfessionalReferral: false,
    recommendedFirstQuestion:
      "Tell me what you're trying to get done — I'll pick the right step with you.",
  };
}
