import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  LifeBuoy,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  CompanyKnowledgeBase,
  KnowledgeApprovalStatus,
  ProjectEnquiryRecord,
  SupportTicketRecord,
} from "../types";

interface CompanyHubDrawerProps {
  isOpen: boolean;
  kb: CompanyKnowledgeBase | null;
  enquiries: ProjectEnquiryRecord[];
  tickets: SupportTicketRecord[];
  onClose: () => void;
  onUpdateRecordStatus: (
    recordId: string,
    approvalStatus: KnowledgeApprovalStatus
  ) => Promise<void>;
  onSubmitEnquiry: (
    payload: Omit<ProjectEnquiryRecord, "reference" | "status" | "createdAt">
  ) => Promise<ProjectEnquiryRecord>;
  onSubmitTicket: (
    payload: Omit<SupportTicketRecord, "reference" | "status" | "createdAt">
  ) => Promise<SupportTicketRecord>;
}

type HubTab = "kb" | "enquiry" | "support";

const STATUS_META: Record<
  KnowledgeApprovalStatus,
  { label: string; style: string }
> = {
  confirmed: {
    label: "Confirmed",
    style: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  proposed: {
    label: "Proposed",
    style: "bg-amber-50 text-amber-800 border-amber-200",
  },
  development: {
    label: "In Dev",
    style: "bg-sky-50 text-sky-800 border-sky-200",
  },
  confidential: {
    label: "Unapproved / Internal",
    style: "bg-rose-50 text-rose-800 border-rose-200",
  },
};

const SUPPORT_CATEGORIES = [
  "Website not opening",
  "Website loading slowly",
  "Login problems",
  "Payment problems",
  "Application errors",
  "Missing information",
  "Account access problems",
  "Feature requests",
  "System improvements",
  "General technical assistance",
];

export function CompanyHubDrawer({
  isOpen,
  kb,
  enquiries,
  tickets,
  onClose,
  onUpdateRecordStatus,
  onSubmitEnquiry,
  onSubmitTicket,
}: CompanyHubDrawerProps) {
  const [tab, setTab] = useState<HubTab>("kb");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [enq, setEnq] = useState({
    customerName: "",
    organization: "",
    preferredContact: "",
    projectTitle: "",
    problemStatement: "",
    solutionType: "Website / Web App",
    intendedUsers: "",
    keyFeatures: "",
    existingSystems: "",
    budget: "",
    desiredDate: "",
    additionalNotes: "",
  });

  const [tkt, setTkt] = useState({
    customerName: "",
    contact: "",
    productOrService: "FrontDesk AI Rwanda",
    category: SUPPORT_CATEGORIES[0],
    attemptedAction: "",
    problemDescription: "",
    startedWhen: "",
    impact: "",
    errorDetails: "",
  });

  if (!isOpen) return null;

  const handleStatusChange = async (
    id: string,
    status: KnowledgeApprovalStatus
  ) => {
    setSavingId(id);
    setErrorMsg(null);
    try {
      await onUpdateRecordStatus(id, status);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update record."
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const created = await onSubmitEnquiry(enq);
      setFeedback(`Enquiry recorded: ${created.reference}`);
      setEnq({
        customerName: "",
        organization: "",
        preferredContact: "",
        projectTitle: "",
        problemStatement: "",
        solutionType: "Website / Web App",
        intendedUsers: "",
        keyFeatures: "",
        existingSystems: "",
        budget: "",
        desiredDate: "",
        additionalNotes: "",
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not submit enquiry."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const created = await onSubmitTicket(tkt);
      setFeedback(`Support ticket recorded: ${created.reference}`);
      setTkt({
        customerName: "",
        contact: "",
        productOrService: "FrontDesk AI Rwanda",
        category: SUPPORT_CATEGORIES[0],
        attemptedAction: "",
        problemDescription: "",
        startedWhen: "",
        impact: "",
        errorDetails: "",
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not submit ticket."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="FrontDesk Technology Company Hub"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg h-full bg-white text-slate-900 shadow-2xl flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-slate-900 truncate">
                FrontDesk Technology
              </h2>
              <p className="text-[11px] text-slate-600 truncate">
                {kb ? `${kb.version} · ${kb.status}` : "Company Knowledge & Support"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Company Hub"
            className="min-h-[38px] min-w-[38px] rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <div className="px-5 pt-3 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => {
                setTab("kb");
                setFeedback(null);
                setErrorMsg(null);
              }}
              className={`min-h-[38px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                tab === "kb" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Knowledge</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("enquiry");
                setFeedback(null);
                setErrorMsg(null);
              }}
              className={`min-h-[38px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                tab === "enquiry" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Project ({enquiries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("support");
                setFeedback(null);
                setErrorMsg(null);
              }}
              className={`min-h-[38px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                tab === "support" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              <LifeBuoy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Support ({tickets.length})</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {tab === "kb" && (
            <>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                <p className="font-semibold text-slate-900">
                  Founder Governance Controls
                </p>
                <p className="mt-1">
                  FrontDesk AI automatically follows each record's status below without rewriting instructions. Proposed services, development projects, and unapproved commercial details are never promised as active or launched.
                </p>
              </div>
              {kb?.records.map((rec) => {
                const meta = STATUS_META[rec.approvalStatus];
                return (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-xs font-bold text-slate-900 leading-snug">
                        {rec.title}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap shrink-0 ${meta.style}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {rec.content}
                    </p>
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                      <span>
                        v{rec.version} · {rec.visibility} · Updated {rec.lastUpdated}
                      </span>
                      <select
                        aria-label={`Approval status for ${rec.title}`}
                        disabled={savingId === rec.id}
                        value={rec.approvalStatus}
                        onChange={(e) =>
                          void handleStatusChange(
                            rec.id,
                            e.target.value as KnowledgeApprovalStatus
                          )
                        }
                        className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 text-[11px] font-medium"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="proposed">Proposed</option>
                        <option value="development">Development</option>
                        <option value="confidential">Confidential</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {tab === "enquiry" && (
            <div className="space-y-4">
              <form onSubmit={(e) => void handleEnquirySubmit(e)} className="space-y-2.5">
                <p className="text-xs text-slate-600">
                  Submit project requirements to generate a reference number. Official quotations and timelines are provided only by an authorized FrontDesk representative.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Your name *"
                    value={enq.customerName}
                    onChange={(e) => setEnq({ ...enq, customerName: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                  <input
                    placeholder="Company / organization"
                    value={enq.organization}
                    onChange={(e) => setEnq({ ...enq, organization: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <input
                  required
                  placeholder="Preferred contact (phone, WhatsApp, or email) *"
                  value={enq.preferredContact}
                  onChange={(e) => setEnq({ ...enq, preferredContact: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
                <input
                  required
                  placeholder="Project title *"
                  value={enq.projectTitle}
                  onChange={(e) => setEnq({ ...enq, projectTitle: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="What problem do you want to solve? *"
                  value={enq.problemStatement}
                  onChange={(e) => setEnq({ ...enq, problemStatement: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={enq.solutionType}
                    onChange={(e) => setEnq({ ...enq, solutionType: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  >
                    <option>Website / Web App</option>
                    <option>Mobile / Custom Software</option>
                    <option>AI Solution / Automation</option>
                    <option>Business Digitalization</option>
                    <option>Technical Support / Consulting</option>
                  </select>
                  <input
                    placeholder="Intended users"
                    value={enq.intendedUsers}
                    onChange={(e) => setEnq({ ...enq, intendedUsers: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <input
                  placeholder="Key features needed"
                  value={enq.keyFeatures}
                  onChange={(e) => setEnq({ ...enq, keyFeatures: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Budget (optional)"
                    value={enq.budget}
                    onChange={(e) => setEnq({ ...enq, budget: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                  <input
                    placeholder="Desired completion date"
                    value={enq.desiredDate}
                    onChange={(e) => setEnq({ ...enq, desiredDate: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[42px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {submitting ? "Submitting..." : "Submit Project Enquiry"}
                </button>
              </form>

              {enquiries.length > 0 && (
                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Recorded Enquiries
                  </h3>
                  {enquiries.map((item) => (
                    <div
                      key={item.reference}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-teal-800">
                          {item.reference}
                        </span>
                        <span className="text-[10px] font-semibold uppercase text-slate-500">
                          {item.status.replace("_", " ")}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-900">{item.projectTitle}</p>
                      <p className="text-slate-600">{item.problemStatement}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "support" && (
            <div className="space-y-4">
              <form onSubmit={(e) => void handleTicketSubmit(e)} className="space-y-2.5">
                <p className="text-xs text-slate-600">
                  Report a technical issue to generate a tracking ticket reference. We distinguish reported symptoms from verified diagnoses.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Your name"
                    value={tkt.customerName}
                    onChange={(e) => setTkt({ ...tkt, customerName: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                  <input
                    placeholder="Phone or email"
                    value={tkt.contact}
                    onChange={(e) => setTkt({ ...tkt, contact: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Product or service *"
                    value={tkt.productOrService}
                    onChange={(e) => setTkt({ ...tkt, productOrService: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                  <select
                    value={tkt.category}
                    onChange={(e) => setTkt({ ...tkt, category: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  >
                    {SUPPORT_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <input
                  placeholder="What were you trying to do?"
                  value={tkt.attemptedAction}
                  onChange={(e) => setTkt({ ...tkt, attemptedAction: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the problem *"
                  value={tkt.problemDescription}
                  onChange={(e) => setTkt({ ...tkt, problemDescription: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="When did it start?"
                    value={tkt.startedWhen}
                    onChange={(e) => setTkt({ ...tkt, startedWhen: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                  <input
                    placeholder="Error message (if any)"
                    value={tkt.errorDetails}
                    onChange={(e) => setTkt({ ...tkt, errorDetails: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {submitting ? "Creating ticket..." : "Create Support Ticket"}
                </button>
              </form>

              {tickets.length > 0 && (
                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Recorded Support Tickets
                  </h3>
                  {tickets.map((item) => (
                    <div
                      key={item.reference}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-slate-900">
                          {item.reference}
                        </span>
                        <span className="text-[10px] font-semibold uppercase text-teal-700">
                          {item.status}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-900">
                        {item.productOrService} · {item.category}
                      </p>
                      <p className="text-slate-600">{item.problemDescription}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
