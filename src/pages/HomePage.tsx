import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Phone,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { BiryaniMandiSection } from '../components/BiryaniMandiSection'
import { InstagramBrandIcon, WhatsAppBrandIcon } from '../components/BrandIcons'
import { CinematicHeroStory } from '../components/CinematicHeroStory'
import { FeaturedSelectionsSection } from '../components/FeaturedSelectionsSection'
import { InstagramShowcaseSection } from '../components/InstagramShowcaseSection'
import {
  AnimatedDivider,
  MagneticWrap,
  ParallaxMedia,
  Reveal,
  SectionHeading,
} from '../components/MotionSection'
import { ResponsivePicture } from '../components/ResponsivePicture'
import { SeoHead } from '../components/SeoHead'
import { MENU_DATA } from '../data/menuData'
import {
  ABOUT_STORY,
  BRAND,
  BRAND_IMAGES,
  CONTACT_LINES,
  assetUrl,
  buildWhatsAppUrl,
} from '../data/restaurant'

export function HomePage() {
  const featuredDishes = [
    MENU_DATA[0].items[0], // Chicken Mandi (Available from 6:30 PM)
    MENU_DATA[1].items[0], // Mutton Biryani
    MENU_DATA[5].items[0], // Malabar Chicken Chukka – Spicy
    MENU_DATA[6].items[5], // Alfaham Chicken
  ]

  return (
    <>
      <SeoHead routeKey="home" />

      {/* Full-Screen Pinned 12-Screen Cinematic Scroll-Story Hero */}
      <CinematicHeroStory />

      {/* Brand Introduction */}
      <section id="brand-intro" className="overflow-x-clip bg-cream py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Reveal variant="mask-reveal">
                <SectionHeading
                  eyebrow={ABOUT_STORY.eyebrow}
                  title={ABOUT_STORY.title}
                  accentWord={ABOUT_STORY.accentWord}
                  description={ABOUT_STORY.shortSummary}
                />
                <AnimatedDivider className="mt-5" />
              </Reveal>

              <Reveal variant="editorial" delay={0.08}>
                <div className="msk-card-hover mt-8 flex flex-wrap items-center gap-4 rounded-2xl border border-gold/45 bg-white p-4 shadow-xs min-[360px]:gap-5 min-[360px]:p-5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-cream p-1.5 ring-1 ring-gold/60 min-[360px]:h-20 min-[360px]:w-20">
                    <img
                      src={BRAND.logoPath}
                      alt="Official MSK Catering Service crest logo"
                      loading="lazy"
                      decoding="async"
                      width={BRAND_IMAGES.logoWebp.width}
                      height={BRAND_IMAGES.logoWebp.height}
                      className="h-full w-auto object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-serif text-xl font-medium text-ink">{BRAND.name}</p>
                      <span className="rounded-full border border-gold/50 bg-cream px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-brand-primary uppercase">
                        Est. {BRAND.establishedYear}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-brand-secondary">
                      {BRAND.heritageTagline}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      {BRAND.orderingNotice}
                    </p>
                  </div>
                </div>
              </Reveal>

              <Reveal variant="fade-up" delay={0.14} className="mt-8">
                <Link
                  to="/about/"
                  className="group inline-flex items-center gap-2.5 border-b border-gold pb-1.5 text-xs font-semibold tracking-[0.16em] text-brand-primary uppercase transition-colors hover:border-brand-primary hover:text-brand-deep"
                >
                  <span>Read Our Story &amp; Visit Info</span>
                  <ArrowRight className="msk-arrow-right h-4 w-4" />
                </Link>
              </Reveal>
            </div>

            <div className="space-y-5 lg:col-span-6">
              <Reveal variant="slide-left" delay={0.06}>
                <div className="msk-card-hover group overflow-hidden rounded-3xl border border-gold/40 bg-white p-2 shadow-[0_20px_50px_-24px_rgba(63,9,19,0.22)]">
                  <div className="overflow-hidden rounded-2xl">
                    <ParallaxMedia translateY={12} scaleFrom={1} scaleTo={1.045}>
                      <ResponsivePicture
                        src={assetUrl(BRAND_IMAGES.founderPortrait.path)}
                        alt="Shahul Bhai, founder of MSK Shahul Bhai Biryani in Tirunelveli"
                        sizes="(max-width: 1024px) 100vw, 48vw"
                        loading="lazy"
                        decoding="async"
                        width={BRAND_IMAGES.founderPortrait.width}
                        height={BRAND_IMAGES.founderPortrait.height}
                        className="msk-img-zoom aspect-[16/9] w-full object-cover object-top"
                      />
                    </ParallaxMedia>
                  </div>
                </div>
              </Reveal>

              <Reveal variant="scale-blur" delay={0.14}>
                <div className="msk-card-hover group overflow-hidden rounded-3xl border border-gold/40 bg-white p-2 shadow-[0_20px_50px_-24px_rgba(63,9,19,0.22)]">
                  <div className="overflow-hidden rounded-2xl">
                    <ParallaxMedia translateY={16} scaleFrom={1} scaleTo={1.055}>
                      <ResponsivePicture
                        src={assetUrl(BRAND_IMAGES.restaurantAmbience.path)}
                        alt="Warm welcoming dining room inside MSK Shahul Bhai Biryani in Melapalayam, Tirunelveli"
                        sizes="(max-width: 1024px) 100vw, 48vw"
                        loading="lazy"
                        decoding="async"
                        width={BRAND_IMAGES.restaurantAmbience.width}
                        height={BRAND_IMAGES.restaurantAmbience.height}
                        className="msk-img-zoom aspect-[16/10] w-full object-cover sm:aspect-auto sm:h-[420px]"
                      />
                    </ParallaxMedia>
                  </div>
                  <div className="px-5 py-3.5 text-xs font-medium tracking-[0.14em] text-brand-primary uppercase">
                    Direct Restaurant Dining · Melapalayam, Tirunelveli
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Biryani & Evening Mandi Specialities */}
      <BiryaniMandiSection />

      {/* Featured Menu Preview */}
      <FeaturedSelectionsSection dishes={featuredDishes} />

      {/* Signature Dish Showcase */}
      <section className="overflow-x-clip border-t border-gold/30 bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <Reveal variant="scale-blur" className="lg:col-span-6">
              <div className="msk-card-hover group relative overflow-hidden rounded-3xl border border-gold/45 bg-cream p-2 shadow-sm">
                <div className="relative overflow-hidden rounded-2xl">
                  <ParallaxMedia translateY={16} scaleFrom={1} scaleTo={1.06}>
                    <ResponsivePicture
                      src={assetUrl(BRAND_IMAGES.dumMuttonBiryani.path)}
                      alt="Signature biryani served hot in a traditional hammered copper handi at MSK Shahul Bhai Biryani"
                      sizes="(max-width: 1024px) 100vw, 48vw"
                      loading="lazy"
                      decoding="async"
                      width={BRAND_IMAGES.dumMuttonBiryani.width}
                      height={BRAND_IMAGES.dumMuttonBiryani.height}
                      className="msk-img-zoom aspect-[4/3] w-full object-cover sm:aspect-auto sm:h-[450px]"
                    />
                  </ParallaxMedia>
                  <span className="absolute top-4 left-4 rounded-full border border-gold/70 bg-brand-primary px-4 py-1.5 text-[10px] font-semibold tracking-[0.2em] text-white uppercase shadow-sm">
                    Signature Category
                  </span>
                </div>
              </div>
            </Reveal>

            <div className="lg:col-span-6">
              <Reveal variant="mask-reveal" delay={0.06}>
                <SectionHeading
                  eyebrow="Signature & Special Dishes"
                  title="Slow-Cooked Craft"
                  accentWord="In Every Handi"
                  description="Discover our evening Mandi Specials served from 6:30 PM onwards alongside our classic Biryani Collection, Ghee Rice, and aromatic spice-roasted Malabar Chukka."
                />
                <AnimatedDivider className="mt-5" />
              </Reveal>

              <Reveal variant="cta-scale" delay={0.14} className="mt-8 flex flex-wrap gap-4">
                <MagneticWrap className="block w-full sm:inline-block sm:w-auto" strength={4}>
                  <Link
                    to="/signature/"
                    className="msk-btn group inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-gold/50 bg-brand-primary px-6 py-3.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-sm hover:bg-brand-secondary sm:w-auto"
                  >
                    <span>Explore Signature Page</span>
                    <ArrowRight className="msk-arrow-right h-4 w-4 text-gold-soft" />
                  </Link>
                </MagneticWrap>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Catering & Bulk Orders Promotion */}
      <section className="overflow-x-clip border-t border-gold/40 bg-gradient-to-br from-brand-primary via-brand-primary to-brand-deep py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Reveal variant="editorial">
                <div className="mb-4 inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.26em] text-gold-soft uppercase">
                  <span className="h-px w-7 bg-gold" />
                  <span>Catering &amp; Bulk Orders · Tirunelveli</span>
                </div>
                <h2 className="font-serif text-3xl leading-[1.1] font-bold text-white sm:text-5xl">
                  We Make Every Celebration{' '}
                  <em className="text-gold italic">Memorable.</em>
                </h2>
                <p className="mt-5 max-w-xl text-sm leading-relaxed text-cream/90 sm:text-base">
                  From marriage functions and wedding catering in Tirunelveli to family gatherings and
                  bulk biryani orders in Melapalayam, connect directly with MSK Catering Service to
                  plan your event feast.
                </p>
                <AnimatedDivider className="mt-5 max-w-md" />
              </Reveal>

              <Reveal variant="cta-scale" delay={0.12} className="mt-8 flex flex-wrap gap-3.5">
                <MagneticWrap className="block w-full sm:inline-block sm:w-auto" strength={4}>
                  <a
                    href={buildWhatsAppUrl(
                      CONTACT_LINES[0].rawDigits,
                      'Hello MSK Shahul Bhai Biryani, I would like to enquire for catering.'
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="msk-btn group inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-gold/70 bg-white px-6 py-3.5 text-xs font-semibold tracking-[0.14em] text-brand-deep uppercase shadow-md hover:bg-cream sm:w-auto"
                  >
                    <WhatsAppBrandIcon className="h-4 w-4 text-brand-primary" />
                    <span>Enquire for Catering</span>
                    <ArrowUpRight className="msk-arrow-diag h-4 w-4 text-brand-primary" />
                  </a>
                </MagneticWrap>
                <MagneticWrap className="block w-full sm:inline-block sm:w-auto" strength={4}>
                  <Link
                    to="/catering/"
                    className="msk-btn group inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-gold/60 bg-brand-deep/65 px-5 py-3.5 text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-brand-deep sm:w-auto"
                  >
                    <span>Catering Services</span>
                    <ArrowRight className="msk-arrow-right h-4 w-4 text-gold-soft" />
                  </Link>
                </MagneticWrap>
                <Link
                  to="/wedding-catering/"
                  className="msk-btn inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gold/40 bg-transparent px-5 py-3.5 text-xs font-semibold tracking-[0.14em] text-gold-soft uppercase hover:border-gold hover:text-white sm:w-auto"
                >
                  <span>Wedding &amp; Bulk Orders</span>
                </Link>
              </Reveal>
            </div>

            <Reveal variant="image-curtain" delay={0.1} className="lg:col-span-6">
              <div className="msk-card-hover group overflow-hidden rounded-3xl border border-gold/50 bg-brand-deep/40 p-2 shadow-xl">
                <div className="overflow-hidden rounded-2xl">
                  <ParallaxMedia translateY={15} scaleFrom={1} scaleTo={1.055}>
                    <ResponsivePicture
                      src={assetUrl(BRAND_IMAGES.weddingCatering.path)}
                      alt="Copper handis of biryani prepared for wedding catering in Tirunelveli by MSK Catering Service"
                      sizes="(max-width: 1024px) 100vw, 48vw"
                      loading="lazy"
                      decoding="async"
                      width={BRAND_IMAGES.weddingCatering.width}
                      height={BRAND_IMAGES.weddingCatering.height}
                      className="msk-img-zoom aspect-[16/10] w-full object-cover sm:aspect-auto sm:h-[400px]"
                    />
                  </ParallaxMedia>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Instagram Kitchen Highlights */}
      <InstagramShowcaseSection />

      {/* Restaurant Location, NAP & Visit Us */}
      <section className="overflow-x-clip border-t border-gold/30 bg-cream py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Reveal variant="mask-reveal">
                <SectionHeading
                  eyebrow="Visit MSK Shahul Bhai Biryani"
                  title="Find Us in Melapalayam,"
                  accentWord="Tirunelveli"
                  description={BRAND.addressStatus}
                />
                <AnimatedDivider className="mt-5" />
              </Reveal>

              <Reveal variant="fade-up" delay={0.08}>
                <div className="mt-7 space-y-3 rounded-2xl border border-brand-primary/14 bg-white p-5 text-sm text-muted shadow-xs">
                  <p>
                    <strong className="font-semibold text-ink">Restaurant:</strong> {BRAND.name}
                  </p>
                  <p>
                    <strong className="font-semibold text-ink">Location:</strong> {BRAND.areaSummary}
                  </p>
                  <p>
                    <strong className="font-semibold text-ink">Hours:</strong>{' '}
                    {BRAND.openingHoursStatus}
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-3 pt-2">
                    {CONTACT_LINES.map((line) => (
                      <a
                        key={line.id}
                        href={line.telHref}
                        className="group inline-flex items-center gap-2 text-xs font-semibold tracking-[0.1em] text-brand-primary uppercase transition-colors hover:text-brand-deep"
                      >
                        <Phone className="h-3.5 w-3.5 text-gold transition-transform duration-300 group-hover:-rotate-12" />
                        <span>{line.display}</span>
                      </a>
                    ))}
                    <a
                      href={buildWhatsAppUrl(
                        CONTACT_LINES[0].rawDigits,
                        'Hello MSK Shahul Bhai Biryani, I would like to enquire.'
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.1em] text-brand-primary uppercase transition-colors hover:text-brand-deep"
                    >
                      <WhatsAppBrandIcon className="h-3.5 w-3.5 text-gold" />
                      <span>WhatsApp: {CONTACT_LINES[0].display}</span>
                    </a>
                  </div>
                </div>
              </Reveal>

              <Reveal variant="cta-scale" delay={0.14} className="mt-8 flex flex-wrap gap-3.5">
                <MagneticWrap className="block w-full sm:inline-block sm:w-auto" strength={4}>
                  <a
                    href={BRAND.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="msk-btn group inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-5 py-3 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-sm hover:bg-brand-secondary sm:w-auto"
                  >
                    <MapPin className="h-4 w-4 text-gold-soft" />
                    <span>Get Directions</span>
                    <ArrowUpRight className="msk-arrow-diag h-4 w-4 text-gold-soft" />
                  </a>
                </MagneticWrap>
                <MagneticWrap className="block w-full sm:inline-block sm:w-auto" strength={4}>
                  <a
                    href={buildWhatsAppUrl(
                      CONTACT_LINES[0].rawDigits,
                      'Hello MSK Shahul Bhai Biryani, I would like to enquire.'
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="msk-btn group inline-flex w-full items-center justify-center gap-2 rounded-lg border border-brand-primary/30 bg-white px-5 py-3 text-xs font-semibold tracking-[0.14em] text-brand-primary uppercase hover:border-brand-primary sm:w-auto"
                  >
                    <WhatsAppBrandIcon className="h-4 w-4 text-brand-primary" />
                    <span>WhatsApp Us</span>
                  </a>
                </MagneticWrap>
                <Link
                  to="/about/"
                  className="msk-btn group inline-flex w-full items-center justify-center gap-2 rounded-lg border border-brand-primary/30 bg-white px-5 py-3 text-xs font-semibold tracking-[0.14em] text-ink uppercase hover:border-brand-primary hover:text-brand-primary sm:w-auto"
                >
                  <span>About &amp; Contact Us</span>
                  <ArrowRight className="msk-arrow-right h-4 w-4" />
                </Link>
                <a
                  href={BRAND.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="msk-btn inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gold/50 bg-white px-5 py-3 text-xs font-semibold tracking-[0.14em] text-brand-primary uppercase hover:border-brand-primary sm:w-auto"
                >
                  <InstagramBrandIcon className="h-4 w-4 text-gold" />
                  <span>Instagram</span>
                </a>
              </Reveal>
            </div>

            <Reveal variant="slide-right" delay={0.1} className="lg:col-span-6">
              <div className="msk-card-hover overflow-hidden rounded-3xl border border-gold/45 bg-white p-2 shadow-sm">
                <iframe
                  title="MSK Shahul Bhai Biryani Location in Melapalayam, Tirunelveli"
                  src={BRAND.mapsEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-80 w-full rounded-2xl border-0"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  )
}
