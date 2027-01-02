import { LEGAL_VERSIONS } from '../../../shared/content/legalVersions'

export const termsCs = {
  version: LEGAL_VERSIONS.terms,
  title: 'Obchodní podmínky',
  description: 'Obchodní podmínky pro nákup samolepek Sololit v internetovém obchodě Pluto Labs.',
  sections: [
    {
      id: 'seller',
      heading: '1. Prodejce a kontakt',
      paragraphs: [
        'Prodávajícím a provozovatelem obchodu Sololit je {{legalName}}, IČO {{companyId}}, se sídlem {{address}}, e-mail {{email}}. Tyto údaje se použijí také pro komunikaci o objednávce, reklamaci a odstoupení od smlouvy.',
        'Tyto podmínky upravují nákup prostřednictvím obchodu na shop.plutolabs.app. Práva spotřebitele podle právních předpisů České republiky a Evropské unie neomezují.',
      ],
    },
    {
      id: 'orders',
      heading: '2. Zboží, objednávka a uzavření smlouvy',
      paragraphs: [
        'Nabízíme samolepky alcantara-like z tkaniny (92 % terylén, 8 % polyuretan, gramáž 200 g/m², tloušťka 0,4 mm) pro modely MacBooku uvedené v konfigurátoru ve standardně nabízených barvách. Fotografie a 3D náhled slouží k prezentaci; skutečný odstín a struktura se mohou mírně lišit podle materiálu a zobrazení zařízení. Vlastnosti, kompatibilitu, barvu, množství a cenu konkrétní varianty zobrazíme před objednáním.',
        'Objednávku vytvoříte v košíku a pokladně výběrem zboží, vyplněním kontaktních, fakturačních a doručovacích údajů, volbou dopravy, kontrolou ceny a potvrzením souhlasu s těmito podmínkami a zásadami ochrany osobních údajů. Před odesláním můžete všechny údaje zkontrolovat a opravit. Po odeslání kontaktujte podporu, pokud potřebujete údaj opravit.',
        'Smlouvu lze uzavřít v češtině nebo angličtině podle jazyka použitého při objednávce. Odeslaná objednávka je návrhem na uzavření kupní smlouvy. Kupní smlouva je uzavřena, když vám zašleme potvrzení přijetí objednávky na uvedený e-mail. Automatické technické potvrzení neúspěšného odeslání nebo chybová zpráva takovým přijetím není.',
        'Objednávku a její obsah evidujeme. Jako právní snímek k ní ukládáme pouze identifikátory platných verzí obchodních podmínek a zásad ochrany osobních údajů a čas vašeho souhlasu. Pro dostupné informace o stavu objednávky použijte zabezpečený odkaz zasláný e-mailem.',
      ],
    },
    {
      id: 'prices-payment',
      heading: '3. Ceny, DPH a platba',
      paragraphs: [
        'Všechny ceny jsou uvedeny v českých korunách (CZK). Před odesláním objednávky zobrazíme cenu jednotlivých položek, cenu dopravy a celkovou částku. Jde o konečné ceny včetně DPH, pokud je prodejce plátcem DPH. Skutečný daňový režim, případná výše DPH a údaje na daňovém dokladu odpovídají nastavení platnému v době objednávky. Není-li prodejce plátcem DPH, DPH neúčtuje.',
        'Cena dopravy závisí na zvoleném způsobu a zemi doručení a je vždy součástí rekapitulace před závazným odesláním. Souhlasem s objednávkou potvrzujete také celkovou cenu včetně dopravy.',
        'Jediným způsobem zpracování platby v pokladně je zástupný platební proces. Po odeslání objednávky nevyžadujeme číslo karty ani jiné údaje o platební kartě a neprovádíme online platbu ani stržení částky. Objednávka zůstane ve stavu čekání na platbu. Pokyny pro externí platbu zašleme e-mailem.',
        'Externí platbu proveďte pouze podle těchto pokynů a s uvedenou referencí. Pracovník obchodu platbu po jejím přijetí zaznamená a teprve poté se stav změní na zaplaceno. Samotné odeslání objednávky neznamená zaplacení. Faktura nebo jiný doklad se vystaví podle skutečného stavu platby a právních předpisů.',
      ],
    },
    {
      id: 'delivery',
      heading: '4. Dodání přes Packeta a přechod rizika',
      paragraphs: [
        'Doručení zajišťujeme prostřednictvím sítě Packeta, dříve Zásilkovna, do výdejního Z-Boxu, na výdejní místo nebo na zvolenou adresu v zemích a způsoby dostupnými v pokladně. Dostupná místa, dopravci, cena a země se mohou měnit podle aktuální nabídky dopravce.',
        'Případný uvedený dodací čas je pouze odhad, nikoli zaručená lhůta, pokud jej výslovně nepřijmeme jako závazný. Skutečné dodání závisí na přijetí externí platby, zpracování objednávky a provozu dopravce. O odeslání, připravenosti k vyzvednutí a doručení informujeme e-mailem nebo na stránce objednávky.',
        'Vlastnictví ke zboží přechází po úplném zaplacení a dodání. Nebezpečí škody na zboží přechází na spotřebitele, jakmile zboží fyzicky převezme on nebo jím určená třetí osoba jiná než dopravce. Při převzetí zkontrolujte neporušenost obalu. Zjevné poškození nebo nesrovnalosti nám a dopravci oznamte bez zbytečného odkladu; pořízení fotografií a záznamu dopravce může usnadnit vyřízení, aniž by tím byla omezena vaše zákonná práva.',
        'Zásilku vyzvedněte ve lhůtě oznámené Packetou. Pokud ji nevyzvednete nebo se doručení nezdaří, může být vrácena prodejci. Kontaktujte nás pro dohodu o dalším postupu, případném novém doručení a nákladech na něj. Vaše práva na odstoupení, reklamaci a další zákonné nároky tím nezanikají.',
      ],
    },
    {
      id: 'withdrawal',
      heading: '5. Odstoupení spotřebitele od smlouvy do 14 dnů',
      paragraphs: [
        'Spotřebitel může bez udání důvodu odstoupit od kupní smlouvy do 14 dnů ode dne následujícího po dni, kdy on nebo jím určená třetí osoba jiná než dopravce převezme zboží, u více zásilek pak poslední zboží. Pro zachování lhůty stačí odeslat jednoznačné oznámení o odstoupení před jejím uplynutím na {{email}} nebo poštou na adresu {{address}}.',
        'Odstoupení můžete oznámit vlastním jednoznačným prohlášením nebo použít formulář níže. Formulář připraví e-mail s vámi vyplněnými údaji; odeslání dokončíte ve své e-mailové aplikaci. Oznámení můžete rovněž poslat poštou.',
        'Zboží nám bez zbytečného odkladu, nejpozději do 14 dnů ode dne oznámení odstoupení, zašlete nebo předejte na adrese {{address}}. Přímé náklady na vrácení zboží nese spotřebitel. Zboží vraťte pokud možno kompletní, vhodně zabalené a s číslem objednávky.',
        'Vrátíme všechny od vás přijaté platby včetně nákladů na nejlevnější nabízený běžný způsob dodání, bez zbytečného odkladu a nejpozději do 14 dnů od obdržení oznámení o odstoupení. Platbu můžeme pozastavit do obdržení vráceného zboží nebo dokud neprokážete, že jste je odeslali, podle toho, co nastane dříve. Použijeme stejný způsob platby, jaký jste použili vy, pokud se výslovně nedohodneme jinak; vzhledem k externí platbě můžeme potřebovat ověřit údaje pro vrácení. Za vrácení neúčtujeme poplatek.',
        'Odpovídáte pouze za snížení hodnoty zboží v důsledku nakládání s ním jiným způsobem, než jaký je nutný k seznámení se s jeho povahou, vlastnostmi a funkčností.',
        'Výběr standardně nabízené barvy samolepky sám o sobě není zbožím upraveným podle vašeho přání ani jiným důvodem k vyloučení práva na odstoupení. Případná zákonná výjimka se použije pouze tehdy, pokud skutečně splňuje podmínky zákona, například u skutečně individuálně vyrobeného zboží.',
        'Vzorový formulář musí obsahovat oznámení, že odstupujete od kupní smlouvy, číslo objednávky, datum objednání a převzetí, jméno a adresu spotřebitele, e-mail a datum. Při odstoupení v listinné podobě přidejte podpis.',
      ],
    },
    {
      id: 'conformity',
      heading: '6. Shoda s kupní smlouvou, záruka a reklamace',
      paragraphs: [
        'Odpovídáme za to, že zboží při převzetí odpovídá kupní smlouvě, zejména má popsané vlastnosti, je vhodné k obvyklému nebo sjednanému účelu a je dodáno ve sjednaném množství a kvalitě. Pro spotřebitele platí zákonný dvouletý rámec odpovědnosti za vady od převzetí zboží. Tím není omezena žádná případná delší zákonná lhůta nebo dobrovolná záruka.',
        'Vadu oznamte na {{email}} nebo na adrese {{address}} bez zbytečného odkladu poté, co ji zjistíte. Uveďte číslo objednávky, popis vady a preferovaný způsob řešení; fotografie nebo jiný doklad můžete připojit, pokud pomůže vadu prokázat. Reklamaci lze uplatnit poštou nebo e-mailem.',
        'Podle povahy vady a zákonných podmínek můžete požadovat bezplatné odstranění vady opravou nebo výměnou, přiměřenou slevu, případně odstoupit od smlouvy. Volbu způsobu a další postup posuzujeme podle občanského zákoníku tak, aby nedošlo k neoprávněnému omezení vašich práv.',
        'Přijetí reklamace potvrdíme e-mailem nebo písemně. Reklamaci včetně odstranění vady vyřídíme bez zbytečného odkladu, nejpozději do 30 dnů ode dne uplatnění, pokud se se spotřebitelem výslovně nedohodneme na delší lhůtě. Po vyřízení poskytneme potvrzení o datu a způsobu vyřízení, případně o odůvodnění zamítnutí.',
        'Práva z odpovědnosti za vady se nevztahují na opotřebení způsobené obvyklým používáním ani na vady způsobené nevhodným použitím, poškozením nebo neodborným zásahem, pokud existuje souvislost mezi takovým jednáním a vadou.',
      ],
    },
    {
      id: 'disputes',
      heading: '7. Mimosoudní řešení spotřebitelských sporů',
      paragraphs: [
        'Pokud nejste s vyřízením reklamace nebo naším postupem spokojeni, kontaktujte nás nejprve na {{email}}, abychom se pokusili spor vyřešit.',
        'K mimosoudnímu řešení spotřebitelského sporu z kupní smlouvy je příslušná Česká obchodní inspekce, se sídlem Štěpánská 567/15, 120 00 Praha 2, IČO 000 20 869, internetová adresa https://coi.gov.cz. Spotřebitel může využít také jiný subjekt mimosoudního řešení sporů, který je k danému sporu příslušný podle práva, nebo se obrátit na příslušný soud.',
        'Mimosoudní řešení není podmínkou uplatnění práv u soudu.',
      ],
    },
    {
      id: 'general',
      heading: '8. Odpovědnost, právní ujednání a verze podmínek',
      paragraphs: [
        'Obchod a jeho obsah používejte pouze zákonným způsobem. Nepokoušejte se narušit jeho bezpečnost, získat neoprávněný přístup k objednávkám nebo administraci, předávat škodlivý kód či zasahovat do provozu služeb dopravce a dalších poskytovatelů.',
        'Neneseme odpovědnost za škodu způsobenou nezákonným nebo nevhodným použitím zboží v rozporu s jeho určením a dostupnými pokyny. Žádné ustanovení nevylučuje ani neomezuje odpovědnost, kterou podle práva vyloučit nebo omezit nelze, zejména odpovědnost za újmu na životě či zdraví, úmyslné poškození nebo zákonná práva spotřebitele.',
        'Texty, grafika, 3D modely, programové vybavení a další obsah obchodu chrání autorská a další práva. Nákupem zboží nezískáváte licenci ke kopírování nebo komerčnímu využívání obsahu obchodu nad rámec zákona. Názvy MacBook a Apple mohou být ochrannými známkami společnosti Apple Inc. a používají se výhradně k označení kompatibility.',
        'Smlouva a tyto podmínky se řídí právem České republiky. Volba práva nezbavuje spotřebitele ochrany povinnými ustanoveními práva státu jeho obvyklého bydliště, pokud taková ochrana podle práva připadá v úvahu. Příslušné jsou soudy podle právních předpisů; právo spotřebitele obrátit se na soud podle zákona neomezuje.',
        'Je-li některé ustanovení neplatné nebo nevymahatelné, zbývající ustanovení zůstávají v platnosti a dotčené ustanovení se vyloží v souladu se zákonem a povinnými právy spotřebitele.',
        'Aktuální verze podmínek je uvedena na této stránce. Podstatnou změnu označíme novou verzí a použijeme ji pro budoucí objednávky. Pro již vytvořenou objednávku zůstává rozhodná verze přijatá při jejím odeslání, pokud zákon nebo vzájemná dohoda nevyžaduje jinak.',
        'Podporu a otázky k objednávkám, dodání, platbě, odstoupení nebo reklamacím zasílejte na {{email}}. Produktové a zákaznické informace poskytujeme v češtině a angličtině.',
      ],
    },
  ],
}
