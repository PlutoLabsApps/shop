import { LEGAL_VERSIONS } from '../../../shared/content/legalVersions'

export const privacyEn = {
  version: LEGAL_VERSIONS.privacy,
  title: 'Privacy policy',
  description: 'How Pluto Labs processes personal data in the Sololit shop, orders, delivery, email communication, and browser storage.',
  sections: [
    {
      id: 'controller',
      heading: '1. Controller and scope',
      paragraphs: [
        'The personal data controller is {{legalName}}, company ID {{companyId}}, registered office {{address}}. Contact us at {{email}} with privacy questions, rights requests, or concerns.',
        'This policy describes processing in the operational Sololit shop running on a Node.js server at shop.plutolabs.app and in related browser features. The static shop preview only supports catalogue browsing, the configurator, local cart, and legal documents; it does not create orders or submit order data to a server.',
        'We do not sell personal data, use it for marketing without a separate lawful basis, or carry out automated decision-making or profiling with legal or similarly significant effects.',
      ],
    },
    {
      id: 'orders',
      heading: '2. Orders, SQLite database, and secure access',
      paragraphs: [
        'When you order, we process your first name, last name, email, telephone number, billing and delivery address, and optionally company name, company ID, and VAT ID. We also store selected products, variants, quantities, CZK prices, tax treatment, delivery, external payment status, order language, creation time, and the terms and privacy versions together with their acceptance time.',
        'The full shop runs on a Node.js server with the deployment hosting provider. Orders, items, invoices, shipment records, email jobs, and limited security records are stored in a SQLite database on the server. Generated invoices and labels are kept in private storage outside the public web files.',
        'To evidence legal-text acceptance and protect against abuse, we store a keyed HMAC of the request IP address after ordering, rather than the plain IP address in this field. The production server and hosting provider may also briefly process the IP address, request time, request ID, and browser technical data for security, rate limiting, and diagnostics. Authorization headers, cookies, query tokens, customer addresses, and email bodies are redacted from operational application records.',
        'Order access does not require a customer account. A secure link contains a random token; the server stores only its SHA-256 hash, version, and validity period. Opening the link gives the browser an essential order cookie. Tokens and earlier access can be invalidated when a link is recovered or revoked.',
        'The legal bases are steps before and performance of a contract under GDPR Article 6(1)(b), legal obligations under point (c), particularly accounting and tax, and our legitimate interests in secure operation, order protection, and support under point (f).',
      ],
    },
    {
      id: 'payment',
      heading: '3. Placeholder payment and invoicing',
      paragraphs: [
        'Checkout uses only a placeholder payment process. It accepts no payment-card details, takes no online payment, and charges no amount. A new order awaits external payment; payment instructions are emailed and staff record payment after receipt.',
        'We therefore process the order’s payment status, amount, currency, and any external reference entered by staff. Details needed to refund an external payment are verified with the customer only to the extent necessary for the refund and related legal obligations.',
        'The legal bases are contract performance under GDPR Article 6(1)(b) and accounting, tax, and other legal obligations under point (c).',
      ],
    },
    {
      id: 'packeta-email',
      heading: '4. Packeta and transactional email',
      paragraphs: [
        'To offer pickup locations and home carriers, the server obtains technical data from Packeta, formerly Zásilkovna, through public or authorized sources. Browsing pickup locations does not itself send your order to Packeta. To process a parcel, we give Packeta or the selected home carrier the recipient’s name, email, telephone number, delivery address or selected pickup point, and necessary parcel details. The carrier uses them for delivery, status and pickup notices, and claims.',
        'The legal basis for giving data to the carrier is performance of the purchase contract, including delivery, under GDPR Article 6(1)(b), and for related obligations points (c) or legitimate interests under point (f). Packeta and carriers may also process data as independent controllers under their own policies and legal obligations.',
        'Order confirmations, payment instructions, shipment status, recovered links, and invoices are sent through the SMTP provider configured for production. The server gives that provider sender and recipient addresses, subject, message content, attachments, and technical delivery data. The database records the email type and status, sending attempts, timestamps, and the provider message ID where received.',
        'The legal bases for email communication are contract performance under GDPR Article 6(1)(b), legal obligations under point (c), and our legitimate interests in reliable delivery and support under point (f). We use no tracking pixels, remote advertising images, or marketing inserts.',
      ],
    },
    {
      id: 'google',
      heading: '5. Optional Google prefill and separate administration',
      paragraphs: [
        'Guests can complete an order without Google. Only after your explicit action can the browser load Google Identity Services and request access to your basic profile, name, email, and saved addresses and telephone numbers. These details only provide editable checkout prefill. The Google access token and profile responses remain in browser sessionStorage and are not sent as credentials to the order API.',
        'When you choose this feature, Google processes technical data, cookies, and account data under its own policies. You can revoke access by signing out in the shop or in your Google account settings. The legal basis is your consent under GDPR Article 6(1)(a); withdrawal does not affect earlier lawful processing. Details you then submit in an order are processed to perform the contract.',
        'Staff administration sign-in is separate and never uses the customer Google session as proof of authorization. The server verifies the Google token, allowlisted email address, and correct token audience. Google access tokens are discarded after verification. Administration retains the authorized staff member’s name and normalized email, a hash of the session ID, validity timestamps, and an audit trail. The legal bases are our legitimate interests in shop security and administration under GDPR Article 6(1)(f) and legal obligations under point (c).',
      ],
    },
    {
      id: 'storage',
      heading: '6. Cookies and browser storage',
      paragraphs: [
        'We use only essential storage for shop functions and the optional prefill described below. We set no analytics, advertising, or tracking cookies. If we introduce nonessential services in the future, we will request separate consent before activation where law requires it.',
      ],
      bullets: [
        '__Host-pluto_order is an essential cookie for secure order access. It is Secure, HttpOnly, SameSite=Strict, Path=/, and lasts seven days. It contains an access ID and version and issue and expiry times, not payment or address details.',
        '__Host-pluto_admin is an essential administration-only cookie with the same security flags; sessions expire after eight idle hours and no later than twelve total hours.',
        'plutolabs.cart.v1 in localStorage stores the cart version, variant IDs, and quantities so the cart survives reloads. It stays in the browser until you empty the cart or clear storage.',
        'plutolabs.locale.v1 in localStorage stores the Czech or English language choice until storage is cleared.',
        'Checkout form state may be kept in sessionStorage without access tokens while you complete it so it survives reloads or a language switch. It is deleted after successful order creation; sessionStorage is also normally cleared when the browser tab session ends.',
        'plutolabs.google.session in sessionStorage contains, only after your action, the temporary Google access token, expiry, profile, and returned addresses and telephone numbers. The stored session is deleted on sign-out, when the tab session ends, or when a later stored-session read finds it expired. Data already restored in an open tab can therefore remain in memory after expiry until one of those events. An expired token cannot be used for new API calls.',
      ],
    },
    {
      id: 'recipients-transfers',
      heading: '7. Recipients and transfers outside the EEA',
      paragraphs: [
        'Personal data is made available only as needed to the production Node.js hosting provider, database and private file-storage providers within the deployment, Packeta and selected carriers, the production SMTP and email provider, and Google for optional prefill or separate administrator verification. We may also provide data to accounting, legal, and IT providers and public authorities where required by law or necessary to protect legal claims.',
        'Some providers, particularly Google or hosting and email providers, may process data outside the European Economic Area, including the United States. Transfers rely on a valid GDPR mechanism, such as an adequacy decision including the EU–US Data Privacy Framework for a participating provider, European Commission Standard Contractual Clauses, and any necessary supplementary safeguards.',
      ],
    },
    {
      id: 'retention-security',
      heading: '8. Retention, security, and breach response',
      paragraphs: [
        'The keyed IP-address hash for legal acceptance and the subject and body content of transactional emails are retained for a default maximum of 90 days. Cleanup then removes the IP hash and email content; limited delivery metadata and order events may remain for audit.',
        'Orders, tax documents, invoice snapshots, and related accounting records are kept for contract performance and then for the applicable statutory period, generally up to 10 years for accounting and tax documents under current rules. Data for complaints, disputes, and other legal claims is kept only for the necessary part of the applicable periods.',
        'Order management tokens last no more than 90 days and expired token records are removed during cleanup. The order cookie lasts seven days. Administration sessions are limited to eight idle hours and twelve total hours. Technical security and operational records are retained only briefly according to security and operational needs. You control localStorage and sessionStorage through the browser settings and actions described above.',
        'Production uses encrypted connections, restricted server access, token and session hashes, HttpOnly and SameSite cookies, request-origin checks, rate limits, protected-file authorization, and private-storage backups.',
        'If we suspect a personal data breach, we investigate, limit its impact, and document it. We notify the Office for Personal Data Protection without undue delay and where feasible within 72 hours where GDPR requires it. We inform affected people without undue delay where the breach is likely to create a high risk to their rights and freedoms.',
      ],
    },
    {
      id: 'rights',
      heading: '9. Your rights and supervisory authority',
      paragraphs: [
        'Subject to GDPR conditions, you have the right to access and copy your data, correct inaccurate or incomplete data, request deletion where no overriding lawful retention applies, restrict processing, receive data supplied for a contract or consent in a portable format, and object to processing based on legitimate interests. You may withdraw consent at any time with future effect.',
        'Send requests to {{email}} with enough information to locate the order and verify that we will not disclose data to another person. We respond without undue delay, normally within one month. GDPR may allow two additional months for complex or numerous requests; we will tell you if that applies.',
        'You may complain to the Office for Personal Data Protection, Pplk. Sochora 27, 170 00 Praha 7, Czech Republic, https://uoou.gov.cz, or the supervisory authority in the EU member state of your habitual residence, workplace, or the alleged infringement.',
      ],
    },
    {
      id: 'changes',
      heading: '10. Changes and policy versions',
      paragraphs: [
        'We may update this policy when the shop, providers, or legal requirements change. The current version is published on this page. Material changes receive a new version for future orders; each existing order retains the version and acceptance timestamp recorded when it was submitted.',
        'Send questions about this policy and personal data processing to {{email}}.',
      ],
    },
  ],
}
