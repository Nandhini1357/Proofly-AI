import {
  ArrowRight,
  CalendarClock,
  FileScan,
  FileText,
  Lock,
  Moon,
  Recycle,
  Scale,
  ShieldCheck,
  Sun,
  TrendingDown,
  Wrench,
} from 'lucide-react';
import { ProoflyLogo } from './ProoflyLogo.tsx';

interface LandingPageProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const HERO_IMAGE = '/src/assets/images/hero_proofly_workspace_1797055250012.jpg';

export function LandingPage({ darkMode, onToggleTheme, onOpenAuth }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#07101E] text-[#0B172A] dark:text-slate-100">
      {/* Top Bar: Clean 3-zone contract */}
      <header className="sticky top-0 z-30 bg-[#F8FAFC]/90 dark:bg-[#07101E]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="focus-visible:outline-2 focus-visible:outline-teal-600 rounded-md">
            <ProoflyLogo size="md" />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#features"
              className="hover:text-[#0B172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#0B172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#benefits"
              className="hover:text-[#0B172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Benefits
            </a>
            <a
              href="#security"
              className="hover:text-[#0B172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-[#0B172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2 rounded-lg bg-[#0B172A] dark:bg-teal-600 hover:bg-[#162742] dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 tracking-tight mb-4">
                Digital Warranty &amp; Product Lifecycle Platform
              </p>
              <h1
                className="font-display font-bold tracking-tight text-[#0B172A] dark:text-white leading-[1.1]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Never lose a bill, miss a warranty or forget a service again.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Proofly turns scattered paper receipts and PDF invoices into structured digital
                product passports. Track exact warranty dates, diagnose repairs safely with AI,
                compare repair versus replacement costs, and schedule preventive care in one private
                workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2D] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-[#0B172A] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sign In to Vault
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>AI PDF &amp; Image Invoice Scanning</span>
                <span aria-hidden="true">·</span>
                <span>30 / 15 / 7 / 1-Day Alerts</span>
                <span aria-hidden="true">·</span>
                <span>Exportable PDF Passports</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] lg:min-h-[430px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                <img
                  src={HERO_IMAGE}
                  alt="Proofly workspace with organized consumer hardware, laptop, headphones, and invoice folder"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#07101E]/85 via-[#07101E]/45 to-transparent p-6">
                  <p className="text-xs font-medium text-teal-300">
                    Structured Ownership Intelligence
                  </p>
                  <p className="mt-1 text-sm text-white/95 max-w-md">
                    Every device indexed with original invoice proof, calculated coverage dates,
                    repair ledger, and PDF export.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Quantitative Proof Strip */}
          <div className="mt-14 pt-10 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
                4-Tier
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Automated expiry alerts at 30, 15, 7, and 1 day before coverage ends.
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
                10 Fields
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Extracted from PDF, JPG, and PNG bills with zero hallucinated fallbacks.
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
                6 AI Tools
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Repair triage, repair vs. replace economics, resale curves, claims, and e-waste.
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0B172A] dark:text-white tabular-nums">
                1-Click PDF
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Complete Digital Product Passport ready for claims, insurance, or resale buyers.
              </p>
            </div>
          </div>
        </section>

        {/* Feature Overview — Asymmetric Bento Grid */}
        <section
          id="features"
          className="py-20 bg-white dark:bg-[#0B1628] border-y border-slate-200 dark:border-slate-800"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                Core Capabilities
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0B172A] dark:text-white">
                Built for the entire lifespan of everything you buy.
              </h2>
              <p className="mt-3 text-slate-600 dark:text-slate-400">
                From the moment an invoice lands in your inbox to responsible recycling years later,
                Proofly keeps every record searchable and verifiable.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-6 gap-6">
              <div className="md:col-span-3 p-7 rounded-2xl bg-[#F8FAFC] dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <FileScan className="w-6 h-6 text-teal-600 dark:text-teal-400" />
                <h3 className="mt-4 text-lg font-semibold text-[#0B172A] dark:text-white">
                  AI-Powered Invoice Scanner
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Upload PDF, JPG, or PNG bills. Gemini reads product name, brand, model, serial
                  number, purchase date, price, seller, and warranty duration into a review form
                  that explicitly flags missing details instead of guessing.
                </p>
              </div>

              <div className="md:col-span-3 p-7 rounded-2xl bg-[#F8FAFC] dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <ShieldCheck className="w-6 h-6 text-teal-600 dark:text-teal-400" />
                <h3 className="mt-4 text-lg font-semibold text-[#0B172A] dark:text-white">
                  Smart Warranty Tracker &amp; Claim Drafter
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Automatic expiry dates with clear status indicators (Active, Expiring Soon,
                  Expired, Unknown), monthly calendar visibility, 30/15/7/1-day notifications, and
                  editable warranty claim emails drafted directly from your stored records.
                </p>
              </div>

              <div className="md:col-span-2 p-6 rounded-2xl bg-[#F8FAFC] dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <Wrench className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="mt-4 text-base font-semibold text-[#0B172A] dark:text-white">
                  AI Repair Assistant
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Safe troubleshooting steps, likely causes, warranty coverage checks, and
                  transparent repair cost ranges with clear uncertainty labels.
                </p>
              </div>

              <div className="md:col-span-2 p-6 rounded-2xl bg-[#F8FAFC] dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <Scale className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="mt-4 text-base font-semibold text-[#0B172A] dark:text-white">
                  Repair vs. Replace Analyzer
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Adjust repair quotes, replacement prices, and expected lifespan to compare
                  annualized costs and projected savings side by side.
                </p>
              </div>

              <div className="md:col-span-2 p-6 rounded-2xl bg-[#F8FAFC] dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <TrendingDown className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="mt-4 text-base font-semibold text-[#0B172A] dark:text-white">
                  Resale Value Estimator
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Modeled depreciation curves based on age, physical condition, repair history, and
                  remaining warranty—clearly labeled as estimates.
                </p>
              </div>

              <div className="md:col-span-2 p-6 rounded-2xl bg-[#F8FAFC] dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <FileText className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="mt-4 text-base font-semibold text-[#0B172A] dark:text-white">
                  Digital Product Passport
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Unified ownership timeline combining invoices, warranty certificates, service
                  costs, and one-click PDF export.
                </p>
              </div>

              <div className="md:col-span-2 p-6 rounded-2xl bg-[#F8FAFC] dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <CalendarClock className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="mt-4 text-base font-semibold text-[#0B172A] dark:text-white">
                  Preventive Maintenance
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Calendar scheduling, service expense tracking, completion logs, and AI care
                  recommendations tailored to each product category.
                </p>
              </div>

              <div className="md:col-span-2 p-6 rounded-2xl bg-[#F8FAFC] dark:bg-[#0E1A2D] border border-slate-200 dark:border-slate-800">
                <Recycle className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="mt-4 text-base font-semibold text-[#0B172A] dark:text-white">
                  E-Waste &amp; Responsible Disposal
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Data-wipe checklists, hazardous component warnings, donation options, and
                  certified recycling program guidance.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-teal-700 dark:text-teal-400">How It Works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0B172A] dark:text-white">
              Three steps from paper receipt to protected asset.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="pt-6 border-t border-slate-300 dark:border-slate-700">
              <p className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400">
                01. Capture
              </p>
              <h3 className="mt-3 text-lg font-semibold text-[#0B172A] dark:text-white">
                Upload an invoice or add manually
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Drop a PDF or photo of your receipt into the AI scanner. Review and edit every
                extracted field before saving, while the original file stays archived privately.
              </p>
            </div>

            <div className="pt-6 border-t border-slate-300 dark:border-slate-700">
              <p className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400">
                02. Monitor
              </p>
              <h3 className="mt-3 text-lg font-semibold text-[#0B172A] dark:text-white">
                Track warranties and service dates
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Proofly calculates warranty expiry dates automatically, surfaces 30/15/7/1-day
                reminders, and tracks preventive maintenance schedules and repair costs.
              </p>
            </div>

            <div className="pt-6 border-t border-slate-300 dark:border-slate-700">
              <p className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400">
                03. Act with AI
              </p>
              <h3 className="mt-3 text-lg font-semibold text-[#0B172A] dark:text-white">
                Troubleshoot, claim, or export passports
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                When something breaks, verify eligibility, generate a formal claim email, analyze
                repair versus replacement savings, or export a verified PDF product passport.
              </p>
            </div>
          </div>
        </section>

        {/* Benefits & Security */}
        <section
          id="benefits"
          className="py-20 bg-[#0B172A] text-white"
        >
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-6">
              <p className="text-sm font-semibold text-teal-400">Why Proofly</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
                Stop paying out of pocket for issues still under warranty.
              </h2>
              <p className="mt-4 text-slate-300 leading-relaxed">
                Most consumers lose hundreds of dollars over a few years simply because receipts
                fade, serial numbers are misplaced, or maintenance slips past manufacturer terms.
                Proofly keeps proof of purchase and lifecycle economics within seconds of reach.
              </p>

              <div className="mt-8 space-y-4 text-sm text-slate-200">
                <div className="pb-4 border-b border-slate-800">
                  <p className="font-semibold text-white">Zero fabricated details</p>
                  <p className="mt-1 text-slate-400">
                    When an invoice lacks a serial number or warranty term, Proofly explicitly asks
                    you instead of guessing.
                  </p>
                </div>
                <div className="pb-4 border-b border-slate-800">
                  <p className="font-semibold text-white">Transparent financial modeling</p>
                  <p className="mt-1 text-slate-400">
                    Edit repair quotes, replacement costs, and lifespan assumptions directly inside
                    the Repair vs. Replace workspace.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-white">Higher resale confidence</p>
                  <p className="mt-1 text-slate-400">
                    Share an exported PDF Digital Product Passport proving purchase history and
                    completed maintenance when selling your gear.
                  </p>
                </div>
              </div>
            </div>

            <div
              id="security"
              className="lg:col-span-6 p-8 rounded-2xl bg-[#112039] border border-slate-700/70"
            >
              <div className="flex items-center gap-3">
                <Lock className="w-5 h-5 text-teal-400" />
                <h3 className="text-lg font-semibold text-white">
                  Private by Design &amp; Server-Verified
                </h3>
              </div>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Your receipts contain personal addresses, serial numbers, and spending history.
                Proofly enforces strict account isolation at the API and database layers.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span>
                    Per-user PostgreSQL ownership checks on every product, document, repair, and
                    maintenance endpoint.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span>
                    Private document storage validated for MIME type and file size, never exposed as
                    public web assets.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span>
                    Server-side Gemini AI execution keeping API credentials strictly off the
                    browser.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span>
                    Full account and private file deletion available anytime from Settings.
                  </span>
                </li>
              </ul>

              <div className="mt-8 pt-6 border-t border-slate-700/70 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-slate-400">
                  Ready to organize your products?
                </span>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Create Free Account
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-[#07101E] border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <ProoflyLogo size="sm" />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Never lose a bill, miss a warranty or forget a service again.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-slate-400">
            <a href="#features" className="hover:text-[#0B172A] dark:hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#0B172A] dark:hover:text-white">
              How It Works
            </a>
            <a href="#security" className="hover:text-[#0B172A] dark:hover:text-white">
              Security
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0B172A] dark:hover:text-white cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light mode' : 'Dark mode'}</span>
            </button>
            <span className="text-slate-400">© {new Date().getFullYear()} Proofly</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
