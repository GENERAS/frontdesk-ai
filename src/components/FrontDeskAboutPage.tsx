import React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Briefcase,
  Building2,
  Code2,
  Globe,
  GraduationCap,
  MapPin,
  MessageCircle,
  Rocket,
  ShoppingBag,
  Store,
  UtensilsCrossed,
  Wrench,
} from "lucide-react";

interface FrontDeskAboutPageProps {
  onBackHome: () => void;
  onStartConversation: () => void;
  onOpenContactHub: () => void;
}

const SERVICES = [
  {
    num: "01",
    title: "Website & Application Development",
    description:
      "Builds business websites, web applications, custom platforms, dashboards, and digital systems tailored to business needs.",
    icon: Code2,
  },
  {
    num: "02",
    title: "Business Digitalization",
    description:
      "Helps businesses establish an online presence through Google Business Profiles, digital catalogs, online storefronts, and business information management.",
    icon: Globe,
  },
  {
    num: "03",
    title: "WhatsApp Business Solutions",
    description:
      "Sets up WhatsApp Business catalogs, customer communication workflows, product inquiries, and digital ordering experiences.",
    icon: MessageCircle,
  },
  {
    num: "04",
    title: "Business Management Systems",
    description:
      "Develops booking systems, inventory management, order management, customer management, and customized business software.",
    icon: Building2,
  },
  {
    num: "05",
    title: "AI & Automation",
    description:
      "Integrates artificial intelligence and automation into business workflows to reduce repetitive work, improve customer experiences, and support decision-making.",
    icon: Bot,
  },
  {
    num: "06",
    title: "IT Support & Technology Services",
    description:
      "Provides technical support, software installation, computer troubleshooting, system configuration, and technology maintenance.",
    icon: Wrench,
  },
] as const;

const SERVED_SECTORS = [
  {
    label: "Small and medium-sized businesses",
    note: "Streamlined operations, online presence, and dependable customer systems.",
    icon: Store,
  },
  {
    label: "Retail shops and boutiques",
    note: "Digital catalogs, inventory tracking, and WhatsApp ordering flows.",
    icon: ShoppingBag,
  },
  {
    label: "Restaurants and hospitality businesses",
    note: "Booking workflows, digital menus, order management, and guest messaging.",
    icon: UtensilsCrossed,
  },
  {
    label: "Schools and educational institutions",
    note: "Web platforms, learning tools, structured administration, and support.",
    icon: GraduationCap,
  },
  {
    label: "Service providers and professionals",
    note: "Client portals, scheduling, clear online profiles, and workflow automation.",
    icon: Briefcase,
  },
  {
    label: "Startups and growing organizations",
    note: "Custom web applications, AI integration, and scalable digital systems.",
    icon: Rocket,
  },
] as const;

export const FrontDeskAboutPage: React.FC<FrontDeskAboutPageProps> = ({
  onBackHome,
  onStartConversation,
  onOpenContactHub,
}) => {
  return (
    <main id="about-page" className="bg-white text-slate-900">
      {/* Hero / Company Overview */}
      <section className="bg-gradient-to-b from-slate-50/80 via-white to-white border-b border-slate-200/75">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-18 lg:py-22">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] inline-flex items-center gap-2 text-[15px] font-medium text-slate-600 hover:text-slate-950 transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </button>

          <div className="max-w-3xl">
            <img
              src="/assets/frontdesk-logo-horizontal.png"
              alt="FrontDesk Technology — Technology. Intelligence. Innovation."
              className="h-14 sm:h-16 w-auto object-contain mb-6"
            />
            <p className="text-sm font-semibold text-teal-800">
              About FrontDesk Technology · Rwanda
            </p>
            <h1 className="mt-3 font-display font-bold tracking-[-0.025em] text-slate-950 leading-[1.06] text-balance text-[clamp(2.5rem,4.75vw,4rem)]">
              FrontDesk Technology
            </h1>
            <p className="mt-4 font-display text-xl sm:text-2xl font-semibold text-teal-800 tracking-tight">
              Technology. Systems. Growth.
            </p>

            <div className="mt-7 space-y-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.7]">
              <p>
                FrontDesk Technology is a Rwanda-based technology and digital
                solutions company focused on helping individuals, businesses,
                and organizations use technology to operate more efficiently,
                reach more customers, and grow.
              </p>
              <p>
                Its core philosophy is simple:{" "}
                <strong className="font-semibold text-slate-900">
                  Technology. Systems. Growth.
                </strong>{" "}
                Rather than simply building websites, FrontDesk aims to provide
                complete digital solutions that solve practical business and
                operational problems.
              </p>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onOpenContactHub}
                className="min-h-[48px] px-6 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[15px] font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>Start a project enquiry</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onStartConversation}
                className="min-h-[48px] px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-[15px] font-semibold transition-colors whitespace-nowrap"
              >
                Try FrontDesk AI live
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 1. What FrontDesk Technology does */}
      <section className="py-18 sm:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-teal-800">
              1. Our Services
            </p>
            <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
              What FrontDesk Technology does
            </h2>
            <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
              Practical digital systems designed around how businesses and
              organizations operate day to day.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <article
                  key={service.num}
                  className="rounded-2xl border border-slate-200 bg-slate-50/45 p-6 sm:p-7 flex flex-col justify-between transition-colors hover:bg-slate-50 hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <span className="font-mono text-sm text-slate-500 tabular-nums">
                        {service.num}
                      </span>
                      <Icon
                        className="w-5 h-5 text-teal-700 shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="font-display text-xl sm:text-[1.375rem] font-bold text-slate-950 leading-snug">
                      {service.title}
                    </h3>
                    <p className="mt-3 text-[15px] sm:text-base text-slate-600 leading-[1.65]">
                      {service.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Who FrontDesk serves */}
      <section className="py-18 sm:py-24 bg-slate-50/75 border-y border-slate-200/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-sm font-semibold text-teal-800">
                2. Our Market
              </p>
              <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
                Who FrontDesk serves
              </h2>
              <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
                FrontDesk partners with ambitious businesses, schools, and
                organizations looking for reliable technology that delivers real
                operational results.
              </p>
              <div className="mt-6 flex items-start gap-2.5 text-[15px] text-slate-700 pt-5 border-t border-slate-200">
                <MapPin
                  className="w-5 h-5 text-teal-700 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  Its initial market is{" "}
                  <strong className="font-semibold text-slate-950">Rwanda</strong>
                  , with potential expansion into{" "}
                  <strong className="font-semibold text-slate-950">
                    East Africa
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-200 border-t border-b border-slate-200">
              {SERVED_SECTORS.map((sector) => {
                const Icon = sector.icon;
                return (
                  <div
                    key={sector.label}
                    className="py-5 flex items-start gap-4"
                  >
                    <span className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <Icon
                        className="w-5 h-5 text-teal-700"
                        aria-hidden="true"
                      />
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-950">
                        {sector.label}
                      </h3>
                      <p className="mt-1 text-[15px] text-slate-600 leading-[1.6]">
                        {sector.note}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Work Together CTA */}
      <section className="py-20 sm:py-26 bg-white">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center">
          <p className="text-sm font-semibold text-teal-800">
            Technology. Systems. Growth.
          </p>
          <h2 className="mt-2 font-display text-[2rem] sm:text-[2.75rem] font-bold tracking-[-0.025em] leading-[1.1] text-slate-950 text-balance">
            Ready to build practical systems for your business?
          </h2>
          <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
            Tell us about your website, management system, WhatsApp Business
            workflow, AI automation, or IT support needs.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={onOpenContactHub}
              className="min-h-[48px] px-6 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[15px] font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span>Contact FrontDesk Technology</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStartConversation}
              className="min-h-[48px] px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-[15px] font-semibold transition-colors whitespace-nowrap"
            >
              Open FrontDesk AI
            </button>
          </div>
        </div>
      </section>
    </main>
  );
};
