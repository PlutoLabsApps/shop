<script setup lang="ts">
const { locale, t } = useLocale()
const { selectedModelId } = useShop()

const selectedModelName = computed(() => ({
  'air-13-m2': 'MacBook Air 13',
  'air-15-m2': 'MacBook Air 15',
  'neo-2026': 'MacBook Neo',
  'pro-14-m1-pro': 'MacBook Pro 14',
  'pro-16-m1-pro': 'MacBook Pro 16',
}[selectedModelId.value] || selectedModelId.value))

const content = computed(() => locale.value === 'en' ? {
  title: t('productDescriptionHeading'),
  lead: 'Self-adhesive sticker made from alcantara-like microfibre.',
  detailTitle: 'Fine fibre texture',
  detailText: 'A soft microfibre surface with a deep matte appearance, resistant to everyday scratches and static electricity.',
  feelHeading: 'A surface you will enjoy touching',
  feelParagraphs: [
    'Regular laptops are made of aluminium — icy cold and hard to the touch, especially when the computer has been sitting in a cooler room. This skin fixes that: the velvety microfibre surface feels soft and pleasant under your palms during long typing sessions or while using the trackpad.',
    'The fine matte finish feels smooth and comfortable, and it is washable and antistatic. At just 0.4 mm thick, the edge of the skin stays unobtrusive under your wrist.',
    'When your hands are comfortable, you can focus better on the work itself. The pleasant surface helps reduce fatigue during long sessions, making everyday work on your MacBook smoother and more productive.',
  ],
  feelImageAlt: 'Hand gently touching the velvety surface of the palm rest skin',
  thinHeading: 'Only 0.4 mm thin',
  thinParagraphs: [
    'The whole sticker is just 0.4 mm thick and adds only about 0.4 mm to your MacBook surface once applied.',
    'It keeps the slim, clean profile of the MacBook lid and sits flush along the edges — no bulky silicone case and no added bulk around the corners.',
    'It does not get in the way of closing the laptop at all — the MacBook lid closes completely normally and sits flush just like it does without the skin.',
  ],
  thinImageAlt: 'Close-up of the MacBook lid edge showing the ultra-thin 0.4 mm fabric skin',
  laserHeading: 'Millimetre-precise CO₂ laser cut',
  laserParagraphs: [
    'Each piece is cut on a CO₂ laser. The laser beam cuts the fabric along a digital outline prepared for the exact MacBook model, which makes every cut accurate to the millimetre.',
    'The resulting sticker has 1:1 dimensions for your laptop — the edges, rounded corners and openings around the keyboard and trackpad fit the surface precisely.',
  ],
  laserImageAlt: 'Close-up of a CO₂ laser head cutting self-adhesive fabric',
  concernsHeading: 'Your concerns, answered',
  concerns: [
    { title: 'It won’t peel off', text: 'The two-component adhesive has strong permanent adhesion. Once pressed down properly, the sticker stays firmly in place and the edges do not lift on their own.' },
    { title: 'It won’t get dirty', text: 'The antistatic surface attracts less dust and everyday dirt can be wiped away easily, so the fabric stays looking fresh.' },
    { title: 'It cleans easily', text: 'A gentle wipe with a damp microfibre cloth or a soft brush is enough. The surface is washable and keeps its pleasant feel.' },
    { title: 'Removal leaves no glue residue', text: 'When replacing the sticker, the adhesive can be removed cleanly from the prepared surface without leaving glue behind.' },
    { title: 'It won’t damage the display', text: 'The soft, thin fabric is applied only to the designated areas and puts no pressure on the screen or causes it damage.' },
    { title: 'The laptop closes properly', text: 'The whole sticker is only about 0.4 mm thick in total. The lid closes completely normally and sits flush, just like without the skin.' },
  ],
  guideHeading: 'Installation Guide for the Alcantara Laptop Sticker',
  guideSteps: [
    { title: 'Remove the protective backing', text: 'Carefully peel the paper backing away from the underside of the sticker to expose the adhesive.' },
    { title: 'Apply the sticker to your laptop', text: 'Position the sticker in the designated area, align it carefully, and press it evenly onto the laptop surface.' },
    { title: 'Remove the wooden board', text: 'Once the sticker has been applied, carefully peel the rigid wooden board away from its surface. The installation is now complete.' },
  ],
  specsHeading: 'Technical specifications',
  specs: [
    { label: 'Material', value: '92% terylene (polyester), 8% polyurethane (alcantara-like)' },
    { label: 'Surface', value: 'Soft microfibre finish, washable and antistatic' },
    { label: 'Thickness', value: '0.4 mm' },
    { label: 'Fabric weight', value: '200 g/m²' },
    { label: 'Adhesive', value: 'Two-component, easy to remove; thickness 30 ± 2 μm' },
    { label: 'Adhesion', value: '>10 N initial / >18 N permanent (25 mm, 180°)' },
    { label: 'Backing paper', value: '140 μm thick, with grid' },
    { label: 'Shrinkage after application', value: '<0.3 mm / 100 cm at 70 °C' },
    { label: 'Temperature resistance', value: '−40 °C to +80 °C' },
    { label: 'Chemical safety', value: 'Compliant with REACH regulation (EC) No. 1907/2006' },
    { label: 'Compatibility', value: selectedModelName.value },
  ],
  subsectionsHeading: 'More information',
  subsections: [
    { title: 'Care and cleaning', body: 'Clean the washable, antistatic surface gently with a damp microfibre cloth or a soft brush. Avoid harsh solvents and abrasive tools that could damage the nap.' },
    { title: 'Composition and REACH', body: 'The fabric consists of 92% terylene and 8% polyurethane and complies with REACH regulation (EC) No. 1907/2006 for the protection of human health and the environment.' },
  ],
} : {
  title: t('productDescriptionHeading'),
  lead: 'Samolepka z alcantara-like mikrovlákna, vyřezaná pro váš MacBook.',
  detailTitle: 'Jemná vláknová struktura',
  detailText: 'Měkký povrch z mikrovlákna s hlubokým matným odstínem, odolný proti běžnému poškrábání.',
  feelHeading: 'Povrch, na který je radost sáhnout',
  feelParagraphs: [
    'Běžné notebooky jsou z hliníku — na dotek ledové a tvrdé, zvlášť když počítač chvíli leží v chladnější místnosti. Tenhle skin to opravuje: sametově měkká vlákna jsou příjemná pod dlaněmi při dlouhém psaní i při práci s trackpadem.',
    'Jemný matný povrch působí příjemným dojmem, je omyvatelný a antistatický. Díky tloušťce jen 0,4 mm navíc hrana skinu pod zápěstím vůbec nepřekáží.',
    'Když se vám pohodlně pracuje s rukama, lépe se soustředíte na samotnou práci. Příjemný povrch pomáhá snižovat únavu při dlouhých sezeních, takže je každodenní práce na MacBooku plynulejší a produktivnější.',
  ],
  feelImageAlt: 'Ruka jemně dotýkající se sametového povrchu skinu na opěrce dlaní',
  thinHeading: 'Tenká jen 0,4 mm',
  thinParagraphs: [
    'Samolepka je silná pouhých 0,4 mm. Po nalepení tak k povrchu MacBooku přidá jen 0,4 mm.',
    'Díky tomu si víko MacBooku zachovává svůj štíhlý, čistý profil a samolepka navazuje na okraje — bez objemného pouzdra a bez zbytečného zahuštění v rozích.',
    'Vůbec nepřekáží ani zavírání notebooku — víko jde zavřít úplně normálně a dosedne přesně jako bez samolepky.',
  ],
  thinImageAlt: 'Detail hrany víka MacBooku s ultra tenkou 0,4 mm samolepkou z látky',
  laserHeading: 'Na milimetry přesný výřez díky CO₂ laseru',
  laserParagraphs: [
    'Jednotlivé díly vystřihujeme na CO₂ laseru. Laserový paprsek řeže látku podle digitálního obrysu připraveného přesně pro daný model MacBooku, takže každý výřez sedí na milimetry.',
    'Výsledná samolepka má rozměry 1:1 pro váš notebook — okraje, zaoblené rohy i otvory kolem klávesnice a trackpadu přesně navazují na povrch.',
  ],
  laserImageAlt: 'Detail hlavy CO₂ laseru při řezání samolepicí látky',
  concernsHeading: 'Vaše obavy? Žádný problém',
  concerns: [
    { title: 'Neodlepí se to', text: 'Dvousložkové lepidlo má vysokou trvalou přilnavost. Po řádném přitlačení drží samolepka pevně a okraje se samy neodlepují.' },
    { title: 'Nezašpiní se to', text: 'Antistatický povrch méně přitahuje prach a běžné nečistoty se dají snadno utřít, takže tkanina vypadá pořád čistě.' },
    { title: 'Čistí se to dobře', text: 'Stačí lehké přetření navlhčeným hadříkem z mikrovlákna nebo měkkým kartáčkem. Povrch je omyvatelný a zůstává příjemný na dotek.' },
    { title: 'Odlepení nezanechá lepidlo', text: 'Při výměně samolepky lze lepidlo z připraveného povrchu čistě odstranit, aniž by po něm zůstaly zbytky lepidla.' },
    { title: 'Nepoškodí to displej', text: 'Tenká, měkká tkanina se nalepuje jen na určené plochy a displej žádným způsobem netlačí ani nepoškozuje.' },
    { title: 'Notebook se zavře dobře', text: 'Samolepka má dohromady jen zhruba 0,4 mm. Víko jde zavřít úplně normálně a dosedne přesně jako bez samolepky.' },
  ],
  guideHeading: 'Návod k instalaci samolepky z Alcantary na notebook',
  guideSteps: [
    { title: 'Odstraňte ochrannou vrstvu', text: 'Ze spodní strany samolepky opatrně odstraňte papírovou vrstvu chránící lepicí plochu.' },
    { title: 'Nalepte samolepku na notebook', text: 'Samolepku umístěte na určené místo, pečlivě ji vyrovnejte a rovnoměrně přitlačte k povrchu notebooku.' },
    { title: 'Odlepte dřevěnou desku', text: 'Po nalepení samolepky opatrně odlepte pevnou dřevěnou desku od jejího povrchu. Instalace je nyní dokončena.' },
  ],
  specsHeading: 'Technické specifikace',
  specs: [
    { label: 'Materiál', value: '92 % terylén, 8 % polyuretan' },
    { label: 'Povrch', value: 'Měkký povrch z mikrovlákna, omyvatelný a antistatický' },
    { label: 'Tloušťka', value: '0,4 mm' },
    { label: 'Gramáž textilie', value: '200 g/m²' },
    { label: 'Lepidlo', value: 'Dvousložkové, snadno odstranitelné; tloušťka 30 ± 2 μm' },
    { label: 'Přilnavost', value: '> 10 N počáteční / > 18 N trvalá (25 mm, 180°)' },
    { label: 'Podkladový papír', value: '140 μm silný, s rastrací' },
    { label: 'Smrštění po aplikaci', value: '< 0,3 mm / 100 cm při 70 °C' },
    { label: 'Teplotní odolnost', value: '−40 °C až +80 °C' },
    { label: 'Chemická bezpečnost', value: 'V souladu s nařízením REACH (ES) č. 1907/2006' },
    { label: 'Kompatibilita', value: selectedModelName.value },
  ],
  subsectionsHeading: 'Doplňující informace',
  subsections: [
    { title: 'Péče a čištění', body: 'Omyvatelný a antistatický povrch čistěte jemně navlhčeným hadříkem z mikrovlákna nebo měkkým kartáčkem. Vyhněte se agresivním rozpouštědlům a abrazivním prostředkům, které by mohly poškodit vlákna.' },
    { title: 'Složení a REACH', body: 'Látka se skládá z 92 % terylenu a 8 % polyuretanu a je v souladu s nařízením REACH (ES) č. 1907/2006, které zajišťuje ochranu zdraví a životního prostředí.' },
  ],
})
</script>

<template>
  <section class="product-description" aria-labelledby="product-description-heading">
    <div class="product-description-inner">
      <div class="pd-heading-row">
        <h2 id="product-description-heading" class="product-description-title">{{ content.title }}</h2>
      </div>
      <p class="pd-lead">{{ content.lead }}</p>

      <div class="pd-split">
        <div>
          <h3 class="pd-subtitle">{{ content.feelHeading }}</h3>
          <p v-for="paragraph in content.feelParagraphs" :key="paragraph" class="pd-text">{{ paragraph }}</p>
        </div>
        <figure class="pd-figure">
          <img src="/description-resources/silver-hand-light-touch.JPG" :alt="content.feelImageAlt" loading="lazy" class="pd-img pd-img-tall" />
        </figure>
      </div>
    </div>

    <figure class="pd-fullbleed">
      <img src="/description-resources/silver-alcantara-closup.JPG" alt="" loading="lazy" class="pd-fullbleed-img" />
      <figcaption class="pd-fullbleed-overlay">
        <h3>{{ content.detailTitle }}</h3>
        <p>{{ content.detailText }}</p>
      </figcaption>
    </figure>

    <div class="product-description-inner">
      <div class="pd-split">
        <figure class="pd-figure">
          <video autoplay loop muted playsinline src="/description-resources/Easy-Close.mp4" :aria-label="content.thinImageAlt" class="pd-img pd-video-inline"></video>
        </figure>
        <div>
          <h3 class="pd-subtitle">{{ content.thinHeading }}</h3>
          <p v-for="paragraph in content.thinParagraphs" :key="paragraph" class="pd-text">{{ paragraph }}</p>
        </div>
      </div>

      <div class="pd-split">
        <div>
          <h3 class="pd-subtitle">{{ content.laserHeading }}</h3>
          <p v-for="paragraph in content.laserParagraphs" :key="paragraph" class="pd-text">{{ paragraph }}</p>
        </div>
        <figure class="pd-figure">
          <img src="/description-resources/laser-closup-2.JPG" :alt="content.laserImageAlt" loading="lazy" class="pd-img pd-img-tall" />
        </figure>
      </div>

      <div class="pd-block">
        <ProductGallery />
      </div>

      <div class="pd-block">
        <h3 class="pd-subtitle">{{ content.concernsHeading }}</h3>
        <ul class="pd-concerns">
          <li v-for="item in content.concerns" :key="item.title" class="pd-concern">
            <span class="pd-concern-icon" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l2.75 2.75L12.5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </span>
            <div>
              <strong class="pd-concern-title">{{ item.title }}</strong>
              <p>{{ item.text }}</p>
            </div>
          </li>
        </ul>
      </div>

      <div class="pd-block">
        <h3 class="pd-subtitle">{{ content.guideHeading }}</h3>
        <video src="/description-resources/Navod.mp4" :aria-label="content.guideHeading" controls playsinline preload="metadata" class="pd-guide-video"></video>
        <ol class="pd-guide-steps">
          <li v-for="(step, index) in content.guideSteps" :key="step.title" class="pd-step">
            <span class="pd-step-number" aria-hidden="true">{{ index + 1 }}</span>
            <h4>{{ step.title }}</h4>
            <p>{{ step.text }}</p>
          </li>
        </ol>
      </div>

      <div class="pd-specs-grid">
        <section aria-labelledby="pd-specs-heading">
          <h3 id="pd-specs-heading" class="pd-subtitle">{{ content.specsHeading }}</h3>
          <dl class="pd-specs">
            <div v-for="row in content.specs" :key="row.label" class="pd-spec-row">
              <dt>{{ row.label }}</dt>
              <dd>{{ row.value }}</dd>
            </div>
          </dl>
        </section>
        <section aria-labelledby="pd-more-heading">
          <h3 id="pd-more-heading" class="pd-subtitle">{{ content.subsectionsHeading }}</h3>
          <details v-for="(section, i) in content.subsections" :key="section.title" class="pd-details" :open="i === 0">
            <summary>{{ section.title }}</summary>
            <p>{{ section.body }}</p>
          </details>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
.product-description{background:var(--paper);color:var(--ink);padding-top:var(--space-7)}
.product-description-inner{width:min(70rem,100%);margin:0 auto;padding:0 var(--space-5)}
.pd-eyebrow{margin:0 0 var(--space-2);color:var(--muted);font-size:.75rem;letter-spacing:.14em;text-transform:uppercase}
.pd-heading-row{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4);flex-wrap:wrap}
.product-description-title,.pd-subtitle,.pd-fullbleed-overlay h3,.pd-step h4{font-family:NotoStudio,sans-serif;font-size:clamp(1.75rem,3.5vw,2.5rem);font-weight:300;letter-spacing:-.02em}
.product-description-title{margin:0}
.pd-lead{max-width:48rem;margin:var(--space-4) 0 0;color:var(--muted);font-size:1.0625rem;line-height:1.7}
.pd-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--space-6);align-items:center;margin-top:var(--space-7)}
.pd-subtitle{margin:0 0 var(--space-3)}
.pd-text{margin:0 0 var(--space-4);color:var(--muted);line-height:1.7}
.pd-figure{margin:0}
.pd-img{display:block;width:100%;object-fit:cover;border-radius:16px;background:var(--soft)}
.pd-img-tall{aspect-ratio:4/3}
.pd-video-inline{aspect-ratio:16/9;background:#000}
.pd-fullbleed{position:relative;margin:var(--space-7) 0 0;height:clamp(280px,52vw,560px);overflow:hidden;background:var(--ink)}
.pd-fullbleed-img{width:100%;height:100%;object-fit:cover;display:block;opacity:.85}
.pd-fullbleed-overlay{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;padding:clamp(1.5rem,5vw,4rem);color:#fff;background:linear-gradient(180deg,transparent 35%,oklch(15% .01 80 / .7))}
.pd-fullbleed-overlay h3{margin:0 0 .4rem}
.pd-fullbleed-overlay p{margin:0;font-size:.95rem;opacity:.85}
.pd-block{margin-top:var(--space-7)}
.pd-step{padding:var(--space-4);border-top:2px solid var(--ink);background:var(--soft);border-radius:0 0 12px 12px}
.pd-step-number{display:inline-grid;place-items:center;width:2rem;height:2rem;border-radius:50%;background:var(--ink);color:var(--paper);font-size:.85rem;margin-bottom:.75rem}
.pd-step h4{margin:0 0 .5rem}
.pd-step p{margin:0;color:var(--muted);font-size:.875rem;line-height:1.6}
.pd-guide-video{display:block;width:100%;margin:var(--space-4) 0 0;border-radius:16px;background:#000}
.pd-guide-steps{list-style:none;margin:var(--space-4) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-4)}
.pd-concerns{list-style:none;margin:var(--space-5) 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--space-7)}
.pd-concern{display:flex;align-items:flex-start;gap:.875rem;padding:var(--space-4) 0;border-top:1px solid var(--line)}
.pd-concern-icon{flex:none;display:grid;place-items:center;width:1.5rem;height:1.5rem;margin-top:.1rem;border-radius:50%;background:color-mix(in srgb,var(--accent) 12%,transparent);color:var(--accent)}
.pd-concern-icon svg{width:.875rem;height:.875rem}
.pd-concern-title{display:block;margin:0 0 .25rem;font-size:1.0625rem;font-weight:500;letter-spacing:-.01em;color:var(--ink)}
.pd-concern p{margin:0;color:var(--muted);font-size:.9375rem;line-height:1.65}
.pd-specs-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:var(--space-6);margin-top:var(--space-7);padding-bottom:var(--space-7)}
.pd-specs{margin:0;border-top:1px solid var(--line)}
.pd-spec-row{display:grid;grid-template-columns:minmax(7rem,.8fr) minmax(0,1.4fr);gap:var(--space-4);padding:.85rem 0;border-bottom:1px solid var(--line)}
.pd-spec-row dt{color:var(--muted);font-size:.875rem}
.pd-spec-row dd{margin:0;font-size:.9rem}
.pd-details{border-bottom:1px solid var(--line)}
.pd-details summary{cursor:pointer;padding:1rem 0;font-weight:500;list-style-position:inside}
.pd-details p{margin:0 0 1rem;color:var(--muted);font-size:.9rem;line-height:1.65}
@media(max-width:900px){
  .pd-guide-steps{grid-template-columns:minmax(0,1fr)}
  .pd-concerns{grid-template-columns:minmax(0,1fr);column-gap:0}
  .pd-split,.pd-specs-grid{grid-template-columns:minmax(0,1fr);gap:var(--space-5)}
}
@media(max-width:560px){
  .product-description-inner{padding:0 var(--space-4)}
}
</style>
