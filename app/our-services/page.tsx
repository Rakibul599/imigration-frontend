import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { fetchPageContent, getPageIcon } from '@/lib/pageContent';

// Always show the latest content saved from Super Admin → Website Pages
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Our Services',
  description: 'Foreign worker, employer, accounting, document and workforce services from ACCO.',
};

export default async function OurServicesPage() {
  const content = await fetchPageContent('our_services');

  return (
    <main className="min-h-screen bg-[#f4f7fb] text-slate-900">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#061d4d] via-[#0a3a8a] to-[#1160c4] text-white">
        <div
          className="absolute inset-0 opacity-30 bg-[radial-gradient(#ffffff22_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none"
          aria-hidden="true"
        />
        <div className="absolute -top-32 -right-24 w-[30rem] h-[30rem] rounded-full border border-white/10 pointer-events-none" aria-hidden="true" />
        <div className="absolute -bottom-40 -left-24 w-[26rem] h-[26rem] rounded-full bg-white/5 pointer-events-none" aria-hidden="true" />

        <div className="container relative py-16 sm:py-20 lg:py-24">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] uppercase text-blue-200 m-0">
            <span className="w-6 h-px bg-amber-300" /> {content.hero_kicker}
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight mt-4 mb-4 max-w-3xl text-white">
            {content.hero_title}
          </h1>
          <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed max-w-2xl m-0">
            {content.hero_subtitle}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-8">
            <a
              href="#services"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#061d4d] text-sm font-bold no-underline transition-colors"
            >
              Explore services <ArrowRight size={16} />
            </a>
            <a
              href="/contact"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/30 hover:bg-white/10 text-white text-sm font-bold no-underline transition-colors"
            >
              Contact us <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="py-16 sm:py-20">
        <div className="container">
          <div className="max-w-2xl mb-10">
            <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#0b4da2] m-0">What we do</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-2 mb-3">{content.services_title}</h2>
            <p className="text-sm text-slate-500 leading-relaxed m-0">
              {content.services_subtitle}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {content.services.map(({ icon, title, text, points }, index) => {
              const Icon = getPageIcon(icon);
              return (
              <article
                key={`${index}-${title}`}
                className="group bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_10px_30px_-18px_rgba(7,42,107,0.25)] hover:shadow-[0_20px_45px_-20px_rgba(7,42,107,0.35)] hover:-translate-y-1 transition-all"
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0b4da2] flex items-center justify-center group-hover:bg-[#0b4da2] group-hover:text-white transition-colors">
                  <Icon size={22} />
                </div>
                <h3 className="text-base font-extrabold text-slate-900 mt-4 mb-2">{title}</h3>
                <p className="text-[13px] text-slate-500 leading-relaxed m-0">{text}</p>
                <ul className="list-none p-0 m-0 mt-4 space-y-2">
                  {(points || []).filter(Boolean).map((point, pointIndex) => (
                    <li key={`${pointIndex}-${point}`} className="flex items-center gap-2 text-[13px] text-slate-700 font-medium">
                      <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 sm:py-20 bg-white border-y border-slate-200/70">
        <div className="container">
          <div className="max-w-2xl mb-10">
            <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#0b4da2] m-0">How it works</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-2 mb-0">
              {content.steps_title}
            </h2>
          </div>

          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 list-none p-0 m-0">
            {content.steps.map(({ icon, title, text }, index) => {
              const Icon = getPageIcon(icon);
              return (
              <li key={`${index}-${title}`} className="relative rounded-2xl bg-[#f4f7fb] border border-slate-200/70 p-6">
                <span className="absolute top-5 right-5 text-3xl font-extrabold text-slate-200 leading-none">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-[#0b4da2] flex items-center justify-center shadow-sm">
                  <Icon size={20} />
                </div>
                <h3 className="text-[15px] font-extrabold text-slate-900 mt-4 mb-1.5">{title}</h3>
                <p className="text-[13px] text-slate-500 leading-relaxed m-0">{text}</p>
              </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Why ACCO */}
      <section className="py-16 sm:py-20">
        <div className="container grid lg:grid-cols-[0.9fr_1.1fr] gap-10 items-center">
          <div>
            <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#0b4da2] m-0">Why ACCO</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-2 mb-3">
              {content.reasons_title}
            </h2>
            <p className="text-sm text-slate-500 leading-relaxed m-0">
              {content.reasons_subtitle}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {content.reasons.map(({ icon, title, text }, index) => {
              const Icon = getPageIcon(icon);
              return (
              <div key={`${index}-${title}`} className="flex items-start gap-3 bg-white border border-slate-200/80 rounded-2xl p-5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Icon size={19} />
                </div>
                <div>
                  <h3 className="text-[14px] font-extrabold text-slate-900 m-0">{title}</h3>
                  <p className="text-[12.5px] text-slate-500 leading-relaxed mt-1 mb-0">{text}</p>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="pb-16 sm:pb-20">
        <div className="container">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0a3a8a] to-[#1160c4] text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full border border-white/10 pointer-events-none" aria-hidden="true" />
            <div className="relative">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight m-0 text-white">{content.cta_title}</h2>
              <p className="text-sm text-blue-100/90 mt-2 mb-0 max-w-xl">
                {content.cta_text}
              </p>
            </div>
            <div className="relative flex flex-wrap gap-3">
              <a
                href="/contact"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#0a3a8a] hover:bg-blue-50 text-sm font-bold no-underline transition-colors"
              >
                Contact us <ArrowUpRight size={16} />
              </a>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/40 hover:bg-white/10 text-white text-sm font-bold no-underline transition-colors"
              >
                Sign in <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
