import { LEGAL_VERSIONS } from '../../../shared/content/legalVersions'

export const privacyCs = {
  version: LEGAL_VERSIONS.privacy,
  title: 'Zásady ochrany osobních údajů',
  description: 'Jak Pluto Labs zpracovává osobní údaje v obchodě Sololit, při objednávkách, doručení, e-mailové komunikaci a v prohlížeči.',
  sections: [
    {
      id: 'controller',
      heading: '1. Správce a rozsah zásad',
      paragraphs: [
        'Správcem osobních údajů je {{legalName}}, IČO {{companyId}}, se sídlem {{address}}. V otázkách soukromí, při uplatnění práv nebo nahlášení problému nás kontaktujte na {{email}}.',
        'Tyto zásady popisují zpracování v plně funkčním obchodě Sololit provozovaném na serveru Node.js na adrese shop.plutolabs.app a v souvisejících prohlížečových funkcích. Statický náhled obchodu slouží pouze k prohlížení katalogu, konfigurátoru, místního košíku a právních textů; nevytváří objednávky ani nepředává objednávkové údaje serveru.',
        'Neprodáváme osobní údaje, nepoužíváme je k marketingovým zásilkám bez samostatného právního titulu a neprovádíme automatizované rozhodování ani profilování s právními nebo podobně významnými účinky.',
      ],
    },
    {
      id: 'orders',
      heading: '2. Objednávky, databáze SQLite a zabezpečený přístup',
      paragraphs: [
        'Při objednávce zpracováváme jméno, příjmení, e-mail, telefon, fakturační a doručovací adresu a volitelně název firmy, IČO a DIČ. Ukládáme také vybrané zboží, varianty, množství, ceny v CZK, daňový režim, dopravu, stav externí platby, jazyk objednávky, čas vytvoření a verze obchodních podmínek a těchto zásad společně s časem jejich přijetí.',
        'Plný obchod běží na serveru Node.js u nasazeného hostingového poskytovatele. Objednávky, položky, faktury, záznamy o zásilkách, e-mailové úlohy a omezené bezpečnostní záznamy se ukládají do databáze SQLite na serveru. Vygenerované faktury a štítky se ukládají do soukromého úložiště mimo veřejné webové soubory.',
        'Pro doklad o přijetí právních textů a ochranu proti zneužití ukládáme po objednávce klíčovaný otisk HMAC IP adresy požadavku, nikoli samotnou IP adresu v tomto poli. Provozní server a hostingový poskytovatel mohou současně krátkodobě zpracovávat IP adresu, čas požadavku, identifikátor požadavku a technické údaje prohlížeče pro bezpečnost, omezení počtu požadavků a diagnostiku. Autorizační hlavičky, cookies, tokeny v adresách, adresy zákazníků a těla e-mailů se z provozních aplikačních záznamů odstraňují.',
        'Přístup k objednávce nevyžaduje zákaznický účet. Zabezpečený odkaz obsahuje náhodný token; server ukládá pouze jeho otisk SHA-256, verzi a dobu platnosti. Po otevření odkazu prohlížeč použije nezbytnou cookie objednávky. Tokeny a dřívější přístupy lze při obnovení nebo odvolání odkazu zneplatnit.',
        'Právním titulem je plnění smlouvy a kroky před jejím uzavřením podle čl. 6 odst. 1 písm. b) GDPR, plnění právních povinností podle písm. c), zejména účetních a daňových, a náš oprávněný zájem na bezpečném provozu, ochraně objednávek a vyřizování podpory podle písm. f).',
      ],
    },
    {
      id: 'payment',
      heading: '3. Zástupná platba a fakturace',
      paragraphs: [
        'Pokladna používá pouze zástupný platební proces. Nepřijímá údaje o platebních kartách, neprovádí online platbu a žádnou částku nestrhává. Nová objednávka čeká na externí platbu; platební pokyny zasíláme e-mailem a pracovník obchodu přijatou platbu zaznamená.',
        'U objednávky proto zpracováváme stav platby, částku, měnu a případnou externí referenci zadanou pracovníkem. Údaje potřebné k vrácení externí platby ověřujeme se zákazníkem pouze v rozsahu potřebném pro provedení vrácení a související právní povinnosti.',
        'Právním titulem je plnění smlouvy podle čl. 6 odst. 1 písm. b) GDPR a plnění účetních, daňových a dalších právních povinností podle písm. c).',
      ],
    },
    {
      id: 'packeta-email',
      heading: '4. Packeta a transakční e-maily',
      paragraphs: [
        'Pro nabídku výdejních míst a domácích dopravců získává server technická data z veřejných nebo autorizovaných zdrojů Packeta, dříve Zásilkovna. Samotné prohlížení výdejních míst nepředává Packetě vaši objednávku. Při zpracování zásilky předáváme Packetě nebo zvolenému domácímu dopravci jméno příjemce, e-mail, telefon, doručovací adresu nebo vybrané výdejní místo a potřebné údaje o zásilce. Dopravce je používá k dodání, oznámením o stavu a vyzvednutí a vyřizování nároků.',
        'Právním titulem předání údajů dopravci je plnění kupní smlouvy včetně dodání podle čl. 6 odst. 1 písm. b) GDPR a u souvisejících povinností také písm. c) nebo oprávněný zájem podle písm. f). Packeta a dopravci mohou zpracovávat údaje také jako samostatní správci podle vlastních zásad a právních povinností.',
        'Objednávkové potvrzení, platební pokyny, stav zásilky, obnovené odkazy a faktury zasíláme prostřednictvím SMTP poskytovatele nastaveného pro produkční provoz. Server předává tomuto poskytovateli adresu odesílatele a příjemce, předmět, obsah zprávy, přílohy a technické údaje potřebné k doručení. V databázi evidujeme typ a stav e-mailu, pokusy o odeslání, časy a identifikátor zprávy poskytovatele, pokud jej obdržíme.',
        'Právním titulem e-mailové komunikace je plnění smlouvy podle čl. 6 odst. 1 písm. b) GDPR, právní povinnosti podle písm. c) a oprávněný zájem na spolehlivém doručení a vyřizování podpory podle písm. f). Nepoužíváme sledovací pixely, vzdálené reklamní obrázky ani marketingové vložky.',
      ],
    },
    {
      id: 'google',
      heading: '5. Dobrovolné předvyplnění Google a oddělená administrace',
      paragraphs: [
        'Host může objednávku dokončit bez Google. Teprve po vaší výslovné akci může prohlížeč načíst Google Identity Services a požádat o přístup k základnímu profilu, jménu, e-mailu a uloženým adresám a telefonním číslům. Tyto údaje slouží pouze k editovatelnému předvyplnění pokladny. Přístupový token Google a odpovědi profilu zůstávají v sessionStorage prohlížeče a neposílají se jako přihlašovací údaj na objednávkové API.',
        'Google při této volbě zpracovává technické údaje, cookies a údaje účtu podle vlastních zásad. Oprávnění můžete odvolat odhlášením v obchodu nebo v nastavení účtu Google. Právním titulem je váš souhlas podle čl. 6 odst. 1 písm. a) GDPR; jeho odvolání nemá vliv na zákonnost předchozího zpracování. Údaje, které následně odešlete v objednávce, zpracováváme pro plnění smlouvy.',
        'Přihlášení zaměstnanců do administrace je samostatný proces a nepoužívá zákaznickou Google relaci jako důkaz oprávnění. Server ověří Google token, povolenou e-mailovou adresu a správné určení tokenu. Google přístupové tokeny se po ověření zahodí. V administraci uchováváme jméno a normalizovaný e-mail oprávněného pracovníka, otisk identifikátoru relace, časy platnosti a audit provedených úkonů. Právním titulem je oprávněný zájem na zabezpečení a správě obchodu podle čl. 6 odst. 1 písm. f) GDPR a plnění právních povinností podle písm. c).',
      ],
    },
    {
      id: 'storage',
      heading: '6. Cookies a úložiště prohlížeče',
      paragraphs: [
        'Používáme pouze nezbytné úložiště pro funkce obchodu a níže popsané dobrovolné předvyplnění. Nenastavujeme analytické, reklamní ani sledovací cookies. Pokud v budoucnu přidáme jiné než nezbytné služby, vyžádáme si před jejich aktivací samostatný souhlas, pokud jej zákon vyžaduje.',
      ],
      bullets: [
        '__Host-pluto_order je nezbytná cookie pro zabezpečený přístup k objednávce. Je Secure, HttpOnly, SameSite=Strict, s cestou / a platností sedm dnů. Obsahuje identifikátor a verzi přístupu a časy vydání a vypršení, ne platební ani adresní údaje.',
        '__Host-pluto_admin je nezbytná cookie pouze pro administraci. Má stejné bezpečnostní příznaky; relace vyprší po osmi hodinách nečinnosti a nejpozději po dvanácti hodinách.',
        'plutolabs.cart.v1 v localStorage uchovává verzi košíku, identifikátory variant a množství, aby košík přežil obnovení stránky. Zůstává v prohlížeči, dokud košík nevyprázdníte nebo úložiště nevymažete.',
        'plutolabs.locale.v1 v localStorage uchovává volbu češtiny nebo angličtiny a zůstává do vymazání úložiště.',
        'Formulář pokladny může být během vyplňování uložen v sessionStorage bez přístupových tokenů, aby přežil obnovení stránku nebo změnu jazyka. Po úspěšném vytvoření objednávky se smaže; sessionStorage se obvykle vymaže také po skončení relace karty prohlížeče.',
        'plutolabs.google.session v sessionStorage obsahuje pouze po vaší akci dočasný přístupový token Google, jeho expiraci, profil a vrácené adresy a telefony. Uložená relace se smaže při odhlášení, skončení relace karty nebo když pozdější čtení uložené relace zjisti její expiraci. V již otevřené kartě proto mohou údaje po expiraci zůstat v paměti do některé z těchto událostí. Expirovaný token nelze použít pro nová volání API.',
      ],
    },
    {
      id: 'recipients-transfers',
      heading: '7. Příjemci a předávání mimo EHP',
      paragraphs: [
        'Osobní údaje zpřístupňujeme pouze v potřebném rozsahu produkčnímu Node.js hostingovému poskytovateli, poskytovateli databázového a soukromého souborového úložiště v rámci nasazení, Packetě a zvoleným dopravcům, produkčnímu SMTP a e-mailovému poskytovateli a Google při dobrovolném předvyplnění nebo samostatném ověření administrátora. Údaje můžeme poskytnout také účetním, právním a IT poskytovatelům a orgánům veřejné moci, pokud to vyžaduje zákon nebo ochrana právních nároků.',
        'Někteří poskytovatelé, zejména Google nebo poskytovatelé hostingu a e-mailu, mohou zpracovávat údaje mimo Evropský hospodářský prostor, včetně Spojených států. Předávání se opírá o platný mechanismus podle GDPR, například rozhodnutí o odpovídající ochraně včetně rámce EU–USA pro ochranu osobních údajů u zapojeného poskytovatele, standardní smluvní doložky Evropské komise a potřebná doplňková opatření.',
      ],
    },
    {
      id: 'retention-security',
      heading: '8. Doby uchování, zabezpečení a narušení ochrany',
      paragraphs: [
        'Klíčovaný otisk IP adresy při přijetí právních textů a obsah předmětů a těl transakčních e-mailů uchováváme ve výchozím nastavení nejvýše 90 dnů. Po této době se otisk IP a obsah e-mailů při úklidu odstraní; omezená doručovací metadata a události objednávky mohou zůstat pro audit.',
        'Objednávky, daňové doklady, fakturační snímky a související účetní záznamy uchováváme po dobu plnění smlouvy a následně po příslušnou zákonnou dobu, u účetních a daňových dokladů podle aktuálních předpisů obvykle až 10 let. Údaje k reklamacím, sporům a dalším právním nárokům uchováváme jen po nezbytnou část příslušných lhůt.',
        'Tokeny správy objednávky mají platnost nejvýše 90 dnů a po expiraci se jejich záznamy odstraňují při úklidu. Cookie objednávky trvá sedm dnů. Administrační relace jsou omezené osmi hodinami nečinnosti a dvanácti hodinami celkově. Technické bezpečnostní a provozní záznamy uchováváme jen krátkodobě podle potřeby zabezpečení a provozu. Údaje v localStorage a sessionStorage řídíte nastavením prohlížeče a akcemi popsanými výše.',
        'Používáme šifrované připojení v produkci, omezený přístup k serveru, otisky tokenů a relací, cookies HttpOnly a SameSite, kontroly původu požadavků, omezení počtu požadavků, autorizaci chráněných souborů a zálohování soukromého úložiště.',
        'Při podezření na narušení ochrany osobních údajů případ vyšetříme, omezíme dopad a zdokumentujeme jej. Úřad pro ochranu osobních údajů informujeme bez zbytečného odkladu a pokud možno do 72 hodin, kde to GDPR vyžaduje. Dotčené osoby informujeme bez zbytečného odkladu, pokud narušení pravděpodobně vede k vysokému riziku pro jejich práva a svobody.',
      ],
    },
    {
      id: 'rights',
      heading: '9. Vaše práva a dozorový úřad',
      paragraphs: [
        'Za podmínek GDPR máte právo na přístup k údajům a jejich kopii, opravu nepřesných nebo neúplných údajů, výmaz, pokud neexistuje převažující zákonný důvod uchování, omezení zpracování, přenositelnost údajů poskytnutých pro smlouvu nebo souhlas a námitku proti zpracování založenému na oprávněném zájmu. Souhlas můžete kdykoli odvolat s účinkem do budoucna.',
        'Žádost zašlete na {{email}} a uveďte dostatek informací k nalezení objednávky a ověření, že údaje nezpřístupníme cizí osobě. Odpovíme bez zbytečného odkladu, zpravidla do jednoho měsíce. U složitých nebo početných žádostí může GDPR umožnit prodloužení o další dva měsíce; o něm vás informujeme.',
        'Máte také právo podat stížnost u Úřadu pro ochranu osobních údajů, Pplk. Sochora 27, 170 00 Praha 7, https://uoou.gov.cz, nebo u dozorového úřadu v členském státu EU svého obvyklého bydliště, pracoviště či místa údajného porušení.',
      ],
    },
    {
      id: 'changes',
      heading: '10. Změny a verze zásad',
      paragraphs: [
        'Při změně obchodu, poskytovatelů nebo právních požadavků můžeme tyto zásady aktualizovat. Na stránce zveřejníme aktuální verzi. Podstatné změny dostanou novou verzi pro budoucí objednávky; u existující objednávky ponecháme záznam verze a času přijetí platných při jejím odeslání.',
        'Otázky k těmto zásadám a zpracování osobních údajů zasílejte na {{email}}.',
      ],
    },
  ],
}
