import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone, Share2 } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { fetchPageContent } from '@/lib/pageContent';

// Always show the latest details saved from Super Admin → Website Pages
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Contact us',
  description: 'Get in touch with ACCO.',
};

function digitsOnly(value: string): string {
  return value.replace(/[^\d+]/g, '');
}

function isEmbeddableMap(url: string): boolean {
  return /google\.[^/]+\/maps\/embed/.test(url) || url.includes('output=embed');
}

export default async function ContactPage() {
  const content = await fetchPageContent('contact');
  const phones = (content.phones || []).filter((p) => p && p.trim());
  const emails = (content.emails || []).filter((e) => e && e.trim());
  const socials = (content.socials || []).filter((s) => s && s.label && /^https?:\/\//i.test(s.url || ''));
  const hasMap = /^https?:\/\//i.test(content.map_url || '');
  const hasDetails =
    Boolean(content.address?.trim()) ||
    phones.length > 0 ||
    emails.length > 0 ||
    Boolean(content.whatsapp?.trim()) ||
    Boolean(content.office_hours?.trim());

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
        <div className="container relative py-14 sm:py-16">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] uppercase text-blue-200 m-0">
            <span className="w-6 h-px bg-amber-300" /> {content.company_name || 'Contact'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight mt-4 mb-3 text-white">
            {content.heading}
          </h1>
          {content.intro && (
            <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed max-w-2xl m-0 whitespace-pre-line">
              {content.intro}
            </p>
          )}
        </div>
      </section>

      <section className="py-14 sm:py-16">
        <div className="container">
          {!hasDetails ? (
            <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0b4da2] flex items-center justify-center mx-auto mb-3">
                <Mail size={22} />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 m-0">Contact details coming soon</h2>
              <p className="text-sm text-slate-500 mt-2 mb-0">Our contact information will be published here shortly.</p>
            </div>
          ) : (
            <div className={hasMap ? 'grid lg:grid-cols-[1fr_1.1fr] gap-6 items-start' : 'block'}>
              {/* Details */}
              <div className={hasMap ? 'grid sm:grid-cols-2 lg:grid-cols-1 gap-4' : 'grid sm:grid-cols-2 lg:grid-cols-3 gap-4'}>
                {content.address?.trim() && (
                  <InfoCard icon={MapPin} title="Address">
                    <p className="m-0 whitespace-pre-line">{content.address}</p>
                  </InfoCard>
                )}

                {phones.length > 0 && (
                  <InfoCard icon={Phone} title={phones.length > 1 ? 'Phone numbers' : 'Phone'}>
                    {phones.map((phone, index) => (
                      <a key={`${index}-${phone}`} href={`tel:${digitsOnly(phone)}`} className="block text-[#0b4da2] hover:underline font-semibold no-underline">
                        {phone}
                      </a>
                    ))}
                  </InfoCard>
                )}

                {emails.length > 0 && (
                  <InfoCard icon={Mail} title={emails.length > 1 ? 'Email addresses' : 'Email'}>
                    {emails.map((email, index) => (
                      <a key={`${index}-${email}`} href={`mailto:${email}`} className="block text-[#0b4da2] hover:underline font-semibold no-underline break-all">
                        {email}
                      </a>
                    ))}
                  </InfoCard>
                )}

                {content.whatsapp?.trim() && (
                  <InfoCard icon={MessageCircle} title="WhatsApp">
                    <a
                      href={`https://wa.me/${digitsOnly(content.whatsapp).replace('+', '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline font-semibold no-underline"
                    >
                      {content.whatsapp} <ExternalLink size={13} />
                    </a>
                  </InfoCard>
                )}

                {content.office_hours?.trim() && (
                  <InfoCard icon={Clock} title="Office hours">
                    <p className="m-0 whitespace-pre-line">{content.office_hours}</p>
                  </InfoCard>
                )}

                {socials.length > 0 && (
                  <InfoCard icon={Share2} title="Follow us">
                    <div className="flex flex-wrap gap-2">
                      {socials.map((social, index) => (
                        <a
                          key={`${index}-${social.url}`}
                          href={social.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-[#0b4da2] text-slate-700 text-xs font-bold no-underline transition-colors"
                        >
                          {social.label} <ExternalLink size={12} />
                        </a>
                      ))}
                    </div>
                  </InfoCard>
                )}
              </div>

              {/* Map */}
              {hasMap ? (
                isEmbeddableMap(content.map_url) ? (
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <iframe
                      src={content.map_url}
                      title="Office location map"
                      className="w-full h-[420px] border-0 block"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                ) : (
                  <a
                    href={content.map_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col items-center justify-center gap-3 h-[260px] bg-white border border-slate-200 rounded-2xl text-[#0b4da2] hover:bg-blue-50 no-underline transition-colors shadow-sm"
                  >
                    <MapPin size={32} />
                    <span className="text-sm font-bold inline-flex items-center gap-1.5">
                      Open location in maps <ExternalLink size={14} />
                    </span>
                  </a>
                )
              ) : null}
            </div>
          )}
        </div>
      </section>

      <Footer />
    </main>
  );
}

function InfoCard({ icon: Icon, title, children }: { icon: any; title: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_10px_30px_-20px_rgba(7,42,107,0.3)]">
      <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0b4da2] flex items-center justify-center shrink-0">
        <Icon size={20} />
      </div>
      <div className="min-w-0 text-sm text-slate-700 leading-relaxed space-y-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">{title}</p>
        {children}
      </div>
    </div>
  );
}
