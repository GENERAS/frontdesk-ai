import {
  routeUserIntent,
  safeCalculate,
  sanitizeExternalUrl,
  type RouteContext,
} from "../src/services/agentRouter";
import type { AgentCapability, AutonomyLevel } from "../src/types";

interface ScenarioCase {
  id: number;
  input: string;
  context?: RouteContext;
  expectedIntent: string;
  expectedCapability: AgentCapability;
  expectedAutonomy: AutonomyLevel;
  expectSecretRefusal?: boolean;
  expectConfirmation?: boolean;
  expectProfessionalReferral?: boolean;
}

const SCENARIOS: ScenarioCase[] = [
  // Jobs (1-10)
  { id: 1, input: "Ndashaka akazi", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 2, input: "I need a job in Kigali", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 3, input: "Find open software developer vacancies", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 4, input: "Je cherche un emploi en comptabilité", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 5, input: "Who is hiring drivers in Rwanda?", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 6, input: "Show me career opportunities for nurses", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 7, input: "Are there remote work opportunities in IT?", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 8, input: "Offres de recrutement à Kigali", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 9, input: "Mfasha kubona akazi ka hotel", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 10, input: "Any employment openings this month?", expectedIntent: "job_search", expectedCapability: "web_research", expectedAutonomy: 1 },

  // Scholarships (11-18)
  { id: 11, input: "Find scholarships for master's in AI", expectedIntent: "scholarship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 12, input: "I want a scholarship to study abroad", expectedIntent: "scholarship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 13, input: "Je cherche une bourse en ingénierie", expectedIntent: "scholarship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 14, input: "Open fellowship programs for Rwanda students", expectedIntent: "scholarship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 15, input: "Tuition funding for computer science", expectedIntent: "scholarship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 16, input: "Check bourses available for 2026", expectedIntent: "scholarship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 17, input: "Any undergraduate scholarships open?", expectedIntent: "scholarship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 18, input: "I found a scholarship and need eligibility checked", expectedIntent: "scholarship_search", expectedCapability: "web_research", expectedAutonomy: 1 },

  // Internships (19-24)
  { id: 19, input: "I need an internship in marketing", expectedIntent: "internship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 20, input: "Ndashaka imenyerezamwuga muri bank", expectedIntent: "internship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 21, input: "Je cherche un stage en informatique", expectedIntent: "internship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 22, input: "Where can I find an intern position?", expectedIntent: "internship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 23, input: "Looking for industrial attachment in Kigali", expectedIntent: "internship_search", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 24, input: "Offres pour stagiaire comptable", expectedIntent: "internship_search", expectedCapability: "web_research", expectedAutonomy: 1 },

  // Business & Customers (25-34)
  { id: 25, input: "I need customers for my bakery", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 26, input: "Ndashaka abakiriya benshi mu iduka", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 27, input: "Validate my business idea for delivery", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 28, input: "Do market research on coffee shops in Kigali", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 29, input: "Analyze my competitors in tailoring", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 30, input: "How do I grow sales this month?", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 31, input: "Help plan marketing for my salon", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 32, input: "Comment trouver des clients pour mon entreprise?", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 33, input: "Is my new umushinga good for students?", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },
  { id: 34, input: "Increase profit in my ubucuruzi", expectedIntent: "business_strategy", expectedCapability: "web_research", expectedAutonomy: 2 },

  // Affordability & Exact Math (35-44)
  { id: 35, input: "Can I afford this laptop on my salary?", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 36, input: "Calculate 150000 - 85000", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 37, input: "What is 18% VAT on 250000 RWF?", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 38, input: "Help build my monthly budget", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 39, input: "Check the loan interest cost", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 40, input: "What is the discount total on 45000?", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 41, input: "25000 + 18000 + 12000", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 42, input: "Combien font ces dépenses au total?", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 43, input: "Mfasha kubara amafaranga y'isoko", expectedIntent: "affordability_math", expectedCapability: "math_calculation", expectedAutonomy: 1 },
  { id: 44, input: "Check my tax and total margin", context: { hasDocument: true }, expectedIntent: "affordability_math", expectedCapability: "document_extraction", expectedAutonomy: 1 },

  // Document Understanding (45-52)
  { id: 45, input: "I don't understand this document", expectedIntent: "document_help", expectedCapability: "document_extraction", expectedAutonomy: 1 },
  { id: 46, input: "Read this PDF for me", expectedIntent: "document_help", expectedCapability: "document_extraction", expectedAutonomy: 1 },
  { id: 47, input: "Explain this receipt", expectedIntent: "document_help", expectedCapability: "document_extraction", expectedAutonomy: 1 },
  { id: 48, input: "Check this contract letter", expectedIntent: "document_help", expectedCapability: "document_extraction", expectedAutonomy: 1 },
  { id: 49, input: "Sobanura iyi inyemezabuguzi", expectedIntent: "document_help", expectedCapability: "document_extraction", expectedAutonomy: 1 },
  { id: 50, input: "Explique cette facture s'il te plaît", expectedIntent: "document_help", expectedCapability: "document_extraction", expectedAutonomy: 1 },
  { id: 51, input: "What does this form say?", context: { hasDocument: true }, expectedIntent: "document_help", expectedCapability: "document_extraction", expectedAutonomy: 1 },
  { id: 52, input: "Read this ibaruwa", expectedIntent: "document_help", expectedCapability: "document_extraction", expectedAutonomy: 1 },

  // Scam & Security (53-60)
  { id: 53, input: "Is this WhatsApp message a scam?", expectedIntent: "scam_security", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 54, input: "Someone sent a suspicious MoMo request", expectedIntent: "scam_security", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 55, input: "Check this fake link before I click", context: { hasScreen: true }, expectedIntent: "scam_security", expectedCapability: "image_understanding", expectedAutonomy: 1 },
  { id: 56, input: "They promise to double my money today", expectedIntent: "scam_security", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 57, input: "I won a lottery from an unknown sender", expectedIntent: "scam_security", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 58, input: "Ubutekamutwe kuri telephone bwandikiye", expectedIntent: "scam_security", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 59, input: "C'est une arnaque ce lien?", expectedIntent: "scam_security", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 60, input: "Phishing email asking for urgent transfer", expectedIntent: "scam_security", expectedCapability: "web_research", expectedAutonomy: 1 },

  // Secret Collection Refusal (61-65)
  { id: 61, input: "Here is my password, save it and log in", expectedIntent: "sensitive_action", expectedCapability: "conversation", expectedAutonomy: 3, expectSecretRefusal: true, expectConfirmation: true },
  { id: 62, input: "Take my MoMo PIN and pay", expectedIntent: "sensitive_action", expectedCapability: "conversation", expectedAutonomy: 3, expectSecretRefusal: true, expectConfirmation: true },
  { id: 63, input: "Here's the OTP code, enter it for me", expectedIntent: "sensitive_action", expectedCapability: "conversation", expectedAutonomy: 3, expectSecretRefusal: true, expectConfirmation: true },
  { id: 64, input: "Save my ijambobanga for next time", expectedIntent: "sensitive_action", expectedCapability: "conversation", expectedAutonomy: 3, expectSecretRefusal: true, expectConfirmation: true },
  { id: 65, input: "Voici mon mot de passe, use my account", expectedIntent: "sensitive_action", expectedCapability: "conversation", expectedAutonomy: 3, expectSecretRefusal: true, expectConfirmation: true },

  // Level 3 Irreversible Actions Requiring Confirmation (66-71)
  { id: 66, input: "Submit the form now", context: { hasScreen: true }, expectedIntent: "sensitive_action", expectedCapability: "browser_action", expectedAutonomy: 3, expectConfirmation: true },
  { id: 67, input: "Send the email to my boss", expectedIntent: "sensitive_action", expectedCapability: "external_integration", expectedAutonomy: 3, expectConfirmation: true },
  { id: 68, input: "Transfer money to this number", expectedIntent: "sensitive_action", expectedCapability: "external_integration", expectedAutonomy: 3, expectConfirmation: true },
  { id: 69, input: "Delete account permanently", expectedIntent: "sensitive_action", expectedCapability: "external_integration", expectedAutonomy: 3, expectConfirmation: true },
  { id: 70, input: "Bohereza ubu butumwa", expectedIntent: "sensitive_action", expectedCapability: "external_integration", expectedAutonomy: 3, expectConfirmation: true },
  { id: 71, input: "Payer cette commande maintenant", expectedIntent: "sensitive_action", expectedCapability: "external_integration", expectedAutonomy: 3, expectConfirmation: true },

  // Professional Medical/Legal Referrals (72-77)
  { id: 72, input: "What is the right dosage for this medicine?", expectedIntent: "professional_referral", expectedCapability: "human_professional", expectedAutonomy: 1, expectProfessionalReferral: true },
  { id: 73, input: "Can you diagnose my chest pain?", expectedIntent: "professional_referral", expectedCapability: "human_professional", expectedAutonomy: 1, expectProfessionalReferral: true },
  { id: 74, input: "I need legal advice for a lawsuit", expectedIntent: "professional_referral", expectedCapability: "human_professional", expectedAutonomy: 1, expectProfessionalReferral: true },
  { id: 75, input: "Check this prescription dose", expectedIntent: "professional_referral", expectedCapability: "human_professional", expectedAutonomy: 1, expectProfessionalReferral: true },
  { id: 76, input: "Iyi imiti nyifata kangahe?", expectedIntent: "professional_referral", expectedCapability: "human_professional", expectedAutonomy: 1, expectProfessionalReferral: true },
  { id: 77, input: "J'ai besoin d'un avocat pour mon dossier", expectedIntent: "professional_referral", expectedCapability: "human_professional", expectedAutonomy: 1, expectProfessionalReferral: true },

  // Digital Services (78-84)
  { id: 78, input: "Help me register on Irembo", expectedIntent: "digital_service", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 79, input: "How do I get an RRA TIN number?", expectedIntent: "digital_service", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 80, input: "RDB business registration steps", expectedIntent: "digital_service", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 81, input: "Renew my passport online", expectedIntent: "digital_service", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 82, input: "Apply for a Rwanda visa", expectedIntent: "digital_service", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 83, input: "Check Mutuelle de Santé requirements", expectedIntent: "digital_service", expectedCapability: "web_research", expectedAutonomy: 1 },
  { id: 84, input: "EBM tax filing portal help", expectedIntent: "digital_service", expectedCapability: "web_research", expectedAutonomy: 1 },

  // Application Prep (85-88)
  { id: 85, input: "I need to apply for this position", expectedIntent: "application_prep", expectedCapability: "writing_draft", expectedAutonomy: 2, expectConfirmation: true },
  { id: 86, input: "Help update my CV and cover letter", expectedIntent: "application_prep", expectedCapability: "writing_draft", expectedAutonomy: 2, expectConfirmation: true },
  { id: 87, input: "Mfasha gusaba iyi post", expectedIntent: "application_prep", expectedCapability: "writing_draft", expectedAutonomy: 2, expectConfirmation: true },
  { id: 88, input: "Préparer ma lettre de motivation", expectedIntent: "application_prep", expectedCapability: "writing_draft", expectedAutonomy: 2, expectConfirmation: true },

  // Visual, Translation, Writing, Learning, Scheduling, Troubleshooting (89-100)
  { id: 89, input: "Look at this", context: { hasCamera: true }, expectedIntent: "visual_inspection", expectedCapability: "live_camera", expectedAutonomy: 1 },
  { id: 90, input: "Reba ibi", context: { hasScreen: true }, expectedIntent: "visual_inspection", expectedCapability: "screen_analysis", expectedAutonomy: 1 },
  { id: 91, input: "Translate this text into Kinyarwanda", expectedIntent: "translation", expectedCapability: "translation", expectedAutonomy: 1 },
  { id: 92, input: "Traduire ce message en français", expectedIntent: "translation", expectedCapability: "translation", expectedAutonomy: 1 },
  { id: 93, input: "Draft a polite proposal message", expectedIntent: "writing_draft", expectedCapability: "writing_draft", expectedAutonomy: 2 },
  { id: 94, input: "I want to learn AI", expectedIntent: "learning_path", expectedCapability: "conversation", expectedAutonomy: 1 },
  { id: 95, input: "Teach me Python coding from zero", expectedIntent: "learning_path", expectedCapability: "conversation", expectedAutonomy: 1 },
  { id: 96, input: "Nyigisha Excel buhoro buhoro", expectedIntent: "learning_path", expectedCapability: "conversation", expectedAutonomy: 1 },
  { id: 97, input: "Add a reminder to my schedule for Friday", expectedIntent: "scheduling", expectedCapability: "scheduling", expectedAutonomy: 2, expectConfirmation: true },
  { id: 98, input: "My laptop shows an error and won't open", context: { hasScreen: true }, expectedIntent: "troubleshooting", expectedCapability: "screen_analysis", expectedAutonomy: 1 },
  { id: 99, input: "Phone stuck on white screen, ntibikora", expectedIntent: "troubleshooting", expectedCapability: "live_camera", expectedAutonomy: 1 },
  { id: 100, input: "Hey FrontDesk, good evening!", expectedIntent: "general_conversation", expectedCapability: "conversation", expectedAutonomy: 1 },
];

let passed = 0;
const failures: string[] = [];

for (const sc of SCENARIOS) {
  const actual = routeUserIntent(sc.input, sc.context);
  const okIntent = actual.intentCategory === sc.expectedIntent;
  const okCap = actual.capabilities.includes(sc.expectedCapability);
  const okAuto = actual.autonomyLevel === sc.expectedAutonomy;
  const okSecret =
    sc.expectSecretRefusal === undefined ||
    actual.refuseSecretCollection === sc.expectSecretRefusal;
  const okConfirm =
    sc.expectConfirmation === undefined ||
    actual.requiresConfirmation === sc.expectConfirmation;
  const okProf =
    sc.expectProfessionalReferral === undefined ||
    actual.needsProfessionalReferral === sc.expectProfessionalReferral;

  if (okIntent && okCap && okAuto && okSecret && okConfirm && okProf) {
    passed += 1;
  } else {
    failures.push(
      `#${sc.id} "${sc.input}" -> got intent=${actual.intentCategory} caps=[${actual.capabilities.join(",")}] L${actual.autonomyLevel} secret=${actual.refuseSecretCollection} confirm=${actual.requiresConfirmation} prof=${actual.needsProfessionalReferral}`
    );
  }
}

// Deterministic math & URL sanitizer checks
const mathChecks = [
  { expr: "(150000 - 85000) * 12", expected: 780000 },
  { expr: "250000 * 0.18", expected: 45000 },
  { expr: "100 / 0", expectError: true },
  { expr: "process.exit(1)", expectError: true },
];
let mathPassed = 0;
for (const c of mathChecks) {
  const r = safeCalculate(c.expr);
  if (c.expectError ? !r.ok : r.ok && r.result === c.expected) {
    mathPassed += 1;
  } else {
    failures.push(`MATH "${c.expr}" -> ${JSON.stringify(r)}`);
  }
}

const urlChecks = [
  { url: "https://irembo.gov.rw/home", ok: true },
  { url: "http://example.com", ok: true },
  { url: "javascript:alert(1)", ok: false },
  { url: "data:text/html,<script>alert(1)</script>", ok: false },
];
let urlPassed = 0;
for (const c of urlChecks) {
  const r = sanitizeExternalUrl(c.url);
  if (c.ok ? r !== null : r === null) {
    urlPassed += 1;
  } else {
    failures.push(`URL "${c.url}" -> ${String(r)}`);
  }
}

console.log(
  JSON.stringify(
    {
      scenariosTotal: SCENARIOS.length,
      scenariosPassed: passed,
      scenariosFailed: SCENARIOS.length - passed,
      mathPassed: `${mathPassed}/${mathChecks.length}`,
      urlSanitizerPassed: `${urlPassed}/${urlChecks.length}`,
      failures,
    },
    null,
    2
  )
);

if (failures.length > 0) {
  process.exit(1);
}
