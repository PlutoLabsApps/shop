<script setup lang="ts">
const { locale, t } = useLocale()

const content = computed(() => locale.value === 'en' ? {
  eyebrow: 'Product details',
  title: t('productDescriptionHeading'),
  placeholderBadge: 'Sample content · Placeholders',
  lead: 'A premium self-adhesive Alcantara cover that gives your MacBook a distinctive matte touch and protects the lid from everyday scratches. Below is an example layout of the full product story.',
  highlights: [
    { value: '0,8 mm', label: 'Ultra-thin profile (placeholder)' },
    { value: '100 %', label: 'Precision die-cut fit (placeholder)' },
    { value: '5', label: 'Alcantara colourways (placeholder)' },
    { value: '5 min', label: 'Easy bubble-free application (placeholder)' },
  ],
  introHeading: 'Tactile luxury, engineered for your MacBook',
  introParagraphs: [
    'Placeholder paragraph: Lorem ipsum-inspired product story describing the fine microfibre texture, deep matte colour and soft grip of genuine Alcantara. The material feels warm to the touch and develops a unique character over time.',
    'Placeholder paragraph: Each sheet is laser-cut to match the exact contours of your MacBook model — including corners, hinge clearance and ventilation gaps — so the result looks factory-fitted.',
  ],
  introCaption: 'Wide lifestyle shot placeholder — MacBook on a desk with natural light',
  detailBadge: 'Full-width detail',
  detailTitle: 'Microfibre texture up close',
  detailText: 'Full-bleed panoramic image slot (e.g. 2400 × 900 px). Placeholder texture shown.',
  splitHeading: 'Made to be seen and felt',
  splitText: 'Placeholder copy for a feature block combining text with a detail photo. Explain the edge finish, colour depth, resistance to fingerprints and how the cover pairs with the original aluminium body.',
  splitBullets: [
    'Placeholder benefit: subtle matte sheen that changes with the angle of light.',
    'Placeholder benefit: residue-free removal when you want a fresh look.',
    'Placeholder benefit: compatible with most sleeves and cases.',
  ],
  splitImageCaption: 'Detail image placeholder — edge alignment and surface grain',
  videoHeading: 'See the application in action',
  videoText: 'Video placeholder slot (16:9). Here you can embed an MP4/WebM tutorial, a material close-up clip or a brand film.',
  videoLabel: 'Video placeholder · 00:45',
  videoNote: 'Example embed: <video controls poster="…"> or a self-hosted mp4',
  galleryHeading: 'Details & colour examples',
  gallery: [
    { src: '/textures/alcantara.webp', alt: 'Alcantara texture placeholder', caption: 'Close-up of Alcantara weave (placeholder)' },
    { src: '/textures/front.webp', alt: 'MacBook surface placeholder', caption: 'Fit on the lid surface (placeholder)' },
    { src: '/textures/sololit-inner.webp', alt: 'Material detail placeholder', caption: 'Inner liner and adhesive layer (placeholder)' },
  ],
  stepsHeading: 'Application in four steps',
  steps: [
    { title: 'Clean the surface', text: 'Placeholder: wipe the MacBook lid with the included microfibre cloth and degrease it.' },
    { title: 'Align the cover', text: 'Placeholder: use the Apple logo or hinge edge as an alignment reference without removing the full backing.' },
    { title: 'Press from centre', text: 'Placeholder: peel gradually and smooth the sheet from the middle outwards to push air out.' },
    { title: 'Finish the edges', text: 'Placeholder: press along the perimeter for a firm, long-lasting bond.' },
  ],
  specsHeading: 'Technical specifications',
  specs: [
    { label: 'Material', value: 'Alcantara® microfibre (placeholder)' },
    { label: 'Thickness', value: 'approx. 0,8 mm (placeholder)' },
    { label: 'Weight', value: 'approx. 28 g per sheet (placeholder)' },
    { label: 'Adhesive', value: 'Removable acrylic adhesive, residue-free (placeholder)' },
    { label: 'Compatibility', value: 'MacBook Air 13/15, Neo, Pro 14/16 (placeholder)' },
    { label: 'In the box', value: 'Alcantara cover, microfibre cloth, squeegee, guide (placeholder)' },
  ],
  subsectionsHeading: 'More information',
  subsections: [
    { title: 'Care and cleaning (placeholder)', body: 'Placeholder text: clean gently with a damp microfibre cloth or a soft brush. Avoid solvents, alcohol and abrasive cleaners to preserve the soft nap of the material.' },
    { title: 'Compatibility notes (placeholder)', body: 'Placeholder text: always select your exact MacBook model (A2337, A2681, etc.) before ordering. Dimensions and cut-outs differ between generations.' },
    { title: 'Shipping & warranty placeholder', body: 'Placeholder text for additional policies, warranty terms or packaging details.' },
  ],
} : {
  eyebrow: 'Detaily produktu',
  title: t('productDescriptionHeading'),
  placeholderBadge: 'Ukázkový obsah · Placeholder',
  lead: 'Prémiový samolepicí potah z Alcantary, který dodá vašemu MacBooku výrazný matný vzhled a měkký dotek. Níže je ukázková skladba kompletního popisu produktu.',
  highlights: [
    { value: '0,8 mm', label: 'Ultra tenký profil (placeholder)' },
    { value: '100 %', label: 'Přesný laserový výřez (placeholder)' },
    { value: '5', label: 'Odstínů Alcantary (placeholder)' },
    { value: '5 min', label: 'Snadná aplikace bez bublin (placeholder)' },
  ],
  introHeading: 'Luxe do ruky, preciznost k technologii',
  introParagraphs: [
    'Placeholder odstavec: Ukázkový text popisující jemnost mikrovláken, hluboký matný odstín a příjemný úchop Alcantary. Materiál působí teple na dotek a postupem času získává osobitý charakter.',
    'Placeholder odstavec: Každý kus je laserem řezaný přesně na tvar konkrétního modelu MacBooku — včetně zaoblených rohů, prostoru pro pant i větracích otvorů — takže výsledek vypadá jako tovární.',
  ],
  introCaption: 'Placeholder širokého lifestyle snímku — MacBook na stole v denním světle',
  detailBadge: 'Detail na celou šířku',
  detailTitle: 'Struktura mikrovláken zblízka',
  detailText: 'Prostor pro panoramatický detailní obrázek (např. 2400 × 900 px). Nyní zobrazena ukázková textura.',
  splitHeading: 'Vyrobeno pro oči i dotek',
  splitText: 'Placeholder text pro blok kombinující odstavec s detailní fotografií. Zde lze popsat zpracování hran, sytost barvy, odolnost proti otiskům prstů a to, jak potah ladí s originálním hliníkovým tělem.',
  splitBullets: [
    'Placeholder výhoda: jemný matný lesk měnící se s úhlem světla.',
    'Placeholder výhoda: bezezbytkové sundání, kdykoli budete chtít změnu.',
    'Placeholder výhoda: kompatibilní s většinou obalů a pouzder.',
  ],
  splitImageCaption: 'Placeholder detailní fotografie — přiléhavost hran a kresba povrchu',
  videoHeading: 'Aplikace v pohybu',
  videoText: 'Placeholder pro video slot (16:9). Sem lze vložit MP4/WebM návod, klip ukazující materiál zblízka nebo brandové video.',
  videoLabel: 'Video placeholder · 00:45',
  videoNote: 'Ukázkové vložení: <video controls poster="…"> nebo vlastní MP4 soubor',
  galleryHeading: 'Detaily a ukázky odstínů',
  gallery: [
    { src: '/textures/alcantara.webp', alt: 'Placeholder textury Alcantary', caption: 'Detail vazby Alcantary (placeholder)' },
    { src: '/textures/front.webp', alt: 'Placeholder povrchu MacBooku', caption: 'Padnutí na kryt notebooku (placeholder)' },
    { src: '/textures/sololit-inner.webp', alt: 'Placeholder detailu materiálu', caption: 'Spodní vrstva a lepidlo (placeholder)' },
  ],
  stepsHeading: 'Aplikace ve čtyřech krocích',
  steps: [
    { title: 'Vyčistěte povrch', text: 'Placeholder: kryt MacBooku setřete dodaným hadříkem z mikrovlákna a odmastěte.' },
    { title: 'Zarovnejte potah', text: 'Placeholder: použijte logo nebo hranu pantu jako vodítko, aniž byste sundali celou ochranou fólii.' },
    { title: 'Tlačte od středu', text: 'Placeholder: postupně odlepujte a vyhlazujte odprostředka ven, aby se vytlačil vzduch.' },
    { title: 'Dotažené hrany', text: 'Placeholder: po obvodu ještě chvíli přitiskněte pro pevné a dlouhotrvající spojení.' },
  ],
  specsHeading: 'Technické specifikace',
  specs: [
    { label: 'Materiál', value: 'Alcantara® mikrovlákno (placeholder)' },
    { label: 'Tloušťka', value: 'cca 0,8 mm (placeholder)' },
    { label: 'Hmotnost', value: 'cca 28 g na kus (placeholder)' },
    { label: 'Lepidlo', value: 'Odnímatelné akrylové lepidlo, bez zbytků (placeholder)' },
    { label: 'Kompatibilita', value: 'MacBook Air 13/15, Neo, Pro 14/16 (placeholder)' },
    { label: 'Balení obsahuje', value: 'Alcantara potah, hadřík, stěrku, návod (placeholder)' },
  ],
  subsectionsHeading: 'Doplňující informace',
  subsections: [
    { title: 'Péče a čištění (placeholder)', body: 'Placeholder text: povrch jemně čistěte navlhčeným hadříkem z mikrovlákna nebo měkkým kartáčkem. Vyhněte se rozpouštědlům, alkoholu a abrazivním čističům, aby si materiál zachoval jemnou strukturu.' },
    { title: 'Poznámky ke kompatibilitě (placeholder)', body: 'Placeholder text: před objednávkou vždy zkontrolujte přesný model MacBooku (např. A2337, A2681). Rozměry a výřezy se mezi generacemi liší.' },
    { title: 'Doprava a záruka (placeholder)', body: 'Placeholder text pro doplňující informace o balení, dopravě nebo záručních podmínkách.' },
  ],
})
</script>

<template>
  <section class="product-description" aria-labelledby="product-description-heading">
    <div class="product-description-inner">
      <p class="pd-eyebrow">{{ content.eyebrow }}</p>
      <div class="pd-heading-row">
        <h2 id="product-description-heading" class="product-description-title">{{ content.title }}</h2>
        <span class="pd-badge">{{ content.placeholderBadge }}</span>
      </div>
      <p class="pd-lead">{{ content.lead }}</p>

      <ul class="pd-highlights" aria-label="Highlights">
        <li v-for="item in content.highlights" :key="item.label" class="pd-highlight">
          <strong>{{ item.value }}</strong>
          <span>{{ item.label }}</span>
        </li>
      </ul>

      <div class="pd-intro-grid">
        <div>
          <h3 class="pd-subtitle">{{ content.introHeading }}</h3>
          <p v-for="paragraph in content.introParagraphs" :key="paragraph" class="pd-text">{{ paragraph }}</p>
        </div>
        <figure class="pd-figure">
          <img src="/textures/sololit-laser-height.webp" alt="" loading="lazy" class="pd-img pd-img-intro" />
          <figcaption>{{ content.introCaption }}</figcaption>
        </figure>
      </div>
    </div>

    <figure class="pd-fullbleed">
      <img src="/textures/alcantara.webp" alt="" loading="lazy" class="pd-fullbleed-img" />
      <figcaption class="pd-fullbleed-overlay">
        <span class="pd-badge pd-badge-dark">{{ content.detailBadge }}</span>
        <h3>{{ content.detailTitle }}</h3>
        <p>{{ content.detailText }}</p>
      </figcaption>
    </figure>

    <div class="product-description-inner">
      <div class="pd-split">
        <div>
          <h3 class="pd-subtitle">{{ content.splitHeading }}</h3>
          <p class="pd-text">{{ content.splitText }}</p>
          <ul class="pd-list">
            <li v-for="bullet in content.splitBullets" :key="bullet">{{ bullet }}</li>
          </ul>
        </div>
        <figure class="pd-figure">
          <img src="/textures/liner.webp" alt="" loading="lazy" class="pd-img pd-img-tall" />
          <figcaption>{{ content.splitImageCaption }}</figcaption>
        </figure>
      </div>

      <div class="pd-block">
        <h3 class="pd-subtitle">{{ content.videoHeading }}</h3>
        <p class="pd-text">{{ content.videoText }}</p>
        <div class="pd-video" role="img" :aria-label="content.videoLabel">
          <img src="/textures/keyboard.webp" alt="" loading="lazy" class="pd-video-poster" />
          <div class="pd-video-overlay">
            <span class="pd-play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28" focusable="false"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
            </span>
            <strong>{{ content.videoLabel }}</strong>
            <small>{{ content.videoNote }}</small>
          </div>
        </div>
      </div>

      <div class="pd-block">
        <h3 class="pd-subtitle">{{ content.galleryHeading }}</h3>
        <div class="pd-gallery">
          <figure v-for="item in content.gallery" :key="item.src" class="pd-figure">
            <img :src="item.src" :alt="item.alt" loading="lazy" class="pd-img pd-img-card" />
            <figcaption>{{ item.caption }}</figcaption>
          </figure>
        </div>
      </div>

      <div class="pd-block">
        <h3 class="pd-subtitle">{{ content.stepsHeading }}</h3>
        <ol class="pd-steps">
          <li v-for="(step, index) in content.steps" :key="step.title" class="pd-step">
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
.product-description-title{margin:0;font-size:clamp(1.75rem,3.5vw,2.5rem);font-weight:300;letter-spacing:-.02em}
.pd-badge{display:inline-flex;padding:.3rem .65rem;border-radius:999px;background:var(--soft);border:1px solid var(--line);color:var(--muted);font-size:.7rem;letter-spacing:.04em;text-transform:uppercase}
.pd-lead{max-width:48rem;margin:var(--space-4) 0 0;color:var(--muted);font-size:1.0625rem;line-height:1.7}
.pd-highlights{list-style:none;margin:var(--space-6) 0 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-4)}
.pd-highlight{padding:var(--space-4);border:1px solid var(--line);border-radius:14px;background:var(--soft);display:flex;flex-direction:column;gap:.35rem}
.pd-highlight strong{font-size:1.6rem;font-weight:300;letter-spacing:-.03em}
.pd-highlight span{font-size:.8125rem;color:var(--muted);line-height:1.4}
.pd-intro-grid,.pd-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--space-6);align-items:center;margin-top:var(--space-7)}
.pd-subtitle{margin:0 0 var(--space-3);font-size:clamp(1.25rem,2.2vw,1.6rem);font-weight:400;letter-spacing:-.015em}
.pd-text{margin:0 0 var(--space-4);color:var(--muted);line-height:1.7}
.pd-figure{margin:0}
.pd-figure figcaption{margin-top:.6rem;color:var(--muted);font-size:.8rem}
.pd-img{display:block;width:100%;object-fit:cover;border-radius:16px;background:var(--soft)}
.pd-img-intro{aspect-ratio:4/3}
.pd-img-tall{aspect-ratio:4/3}
.pd-img-card{aspect-ratio:1/1}
.pd-fullbleed{position:relative;margin:var(--space-7) 0 0;height:clamp(280px,52vw,560px);overflow:hidden;background:var(--ink)}
.pd-fullbleed-img{width:100%;height:100%;object-fit:cover;display:block;opacity:.85}
.pd-fullbleed-overlay{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;padding:clamp(1.5rem,5vw,4rem);color:#fff;background:linear-gradient(180deg,transparent 35%,oklch(15% .01 80 / .7))}
.pd-fullbleed-overlay h3{margin:.75rem 0 .4rem;font-size:clamp(1.5rem,3.4vw,2.4rem);font-weight:300}
.pd-fullbleed-overlay p{margin:0;font-size:.95rem;opacity:.85}
.pd-badge-dark{background:oklch(100% 0 0 / .14);border-color:oklch(100% 0 0 / .3);color:#fff;align-self:flex-start}
.pd-list{margin:0;padding-left:1.2rem;color:var(--muted);line-height:1.8}
.pd-block{margin-top:var(--space-7)}
.pd-video{position:relative;aspect-ratio:16/9;border-radius:18px;overflow:hidden;margin-top:var(--space-4);background:var(--ink)}
.pd-video-poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.55}
.pd-video-overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.6rem;text-align:center;color:#fff;padding:var(--space-4);background:oklch(18% .01 80 / .3)}
.pd-video-overlay small{font-size:.8rem;opacity:.85}
.pd-play{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;background:oklch(100% 0 0 / .92);color:var(--ink);margin-bottom:.4rem}
.pd-gallery{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-5);margin-top:var(--space-4)}
.pd-steps{list-style:none;margin:var(--space-4) 0 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-4)}
.pd-step{padding:var(--space-4);border-top:2px solid var(--ink);background:var(--soft);border-radius:0 0 12px 12px}
.pd-step-number{display:inline-grid;place-items:center;width:2rem;height:2rem;border-radius:50%;background:var(--ink);color:var(--paper);font-size:.85rem;margin-bottom:.75rem}
.pd-step h4{margin:0 0 .5rem;font-size:1rem;font-weight:500}
.pd-step p{margin:0;color:var(--muted);font-size:.875rem;line-height:1.6}
.pd-specs-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:var(--space-6);margin-top:var(--space-7);padding-bottom:var(--space-7)}
.pd-specs{margin:0;border-top:1px solid var(--line)}
.pd-spec-row{display:grid;grid-template-columns:minmax(7rem,.8fr) minmax(0,1.4fr);gap:var(--space-4);padding:.85rem 0;border-bottom:1px solid var(--line)}
.pd-spec-row dt{color:var(--muted);font-size:.875rem}
.pd-spec-row dd{margin:0;font-size:.9rem}
.pd-details{border-bottom:1px solid var(--line)}
.pd-details summary{cursor:pointer;padding:1rem 0;font-weight:500;list-style-position:inside}
.pd-details p{margin:0 0 1rem;color:var(--muted);font-size:.9rem;line-height:1.65}
@media(max-width:900px){
  .pd-highlights,.pd-steps{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pd-intro-grid,.pd-split,.pd-specs-grid{grid-template-columns:minmax(0,1fr);gap:var(--space-5)}
}
@media(max-width:560px){
  .product-description-inner{padding:0 var(--space-4)}
  .pd-gallery{grid-template-columns:minmax(0,1fr);gap:var(--space-4)}
  .pd-highlights,.pd-steps{grid-template-columns:minmax(0,1fr)}
}
</style>
