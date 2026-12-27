import type { InvoiceSnapshot } from '../../shared/types/api'

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[\u00b7\u22c5]/g, '-').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!)
}

function multiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br>')
}

function money(snapshot: InvoiceSnapshot, amountMinor: number): string {
  return new Intl.NumberFormat(snapshot.locale === 'cs' ? 'cs-CZ' : 'en-CZ', {
    style: 'currency',
    currency: snapshot.currency,
  }).format(amountMinor / 100)
}

function date(snapshot: InvoiceSnapshot, value: string): string {
  return new Intl.DateTimeFormat(snapshot.locale === 'cs' ? 'cs-CZ' : 'en-CZ', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(value))
}

function addressLines(address: InvoiceSnapshot['billingAddress']): string {
  return [
    `${address.street} ${address.houseNumber}`,
    address.addressLine2,
    `${address.postalCode} ${address.city}`,
    address.countryCode,
  ].filter(Boolean).join('\n')
}

export function renderInvoiceHtml(snapshot: InvoiceSnapshot): string {
  const cs = snapshot.locale === 'cs'
  const text = cs ? {
    title: 'Daňový doklad',
    invoice: 'Faktura',
    supplier: 'Dodavatel',
    customer: 'Odběratel',
    billing: 'Fakturační adresa',
    delivery: 'Dodací údaje',
    order: 'Objednávka',
    issued: 'Datum vystavení',
    taxable: 'Datum zdanitelného plnění',
    payment: 'Platební reference',
    companyId: 'IČO',
    vatId: 'DIČ',
    email: 'E-mail',
    phone: 'Telefon',
    description: 'Popis',
    quantity: 'Množství',
    unitGross: 'Jednotková cena s DPH',
    net: 'Základ daně',
    vatRate: 'Sazba DPH',
    vat: 'DPH',
    gross: 'Cena s DPH',
    subtotal: 'Mezisoučet',
    shipping: 'Doprava',
    total: 'Celkem',
    homeCarrier: 'Dopravce',
  } : {
    title: 'Tax document',
    invoice: 'Invoice',
    supplier: 'Supplier',
    customer: 'Customer',
    billing: 'Billing address',
    delivery: 'Delivery details',
    order: 'Order',
    issued: 'Issue date',
    taxable: 'Taxable supply date',
    payment: 'Payment reference',
    companyId: 'Company ID',
    vatId: 'VAT ID',
    email: 'Email',
    phone: 'Phone',
    description: 'Description',
    quantity: 'Quantity',
    unitGross: 'Unit price incl. VAT',
    net: 'Net amount',
    vatRate: 'VAT rate',
    vat: 'VAT',
    gross: 'Gross amount',
    subtotal: 'Subtotal',
    shipping: 'Shipping',
    total: 'Total',
    homeCarrier: 'Carrier',
  }
  const delivery = snapshot.delivery.point
    ? [
        snapshot.delivery.point.name,
        snapshot.delivery.point.street,
        `${snapshot.delivery.point.postalCode} ${snapshot.delivery.point.city}`,
        snapshot.delivery.countryCode,
      ]
    : snapshot.delivery.address
      ? [...addressLines(snapshot.delivery.address).split('\n'), snapshot.delivery.homeCarrier ? `${text.homeCarrier}: ${snapshot.delivery.homeCarrier.name}` : undefined]
      : [snapshot.delivery.destinationLabel]
  const customerName = [snapshot.customer.firstName, snapshot.customer.lastName].filter(Boolean).join(' ')
  const rows = snapshot.items.map((item) => `<tr>
    <td>${escapeHtml(item.description)}</td>
    <td class="number">${item.quantity}</td>
    <td class="number">${escapeHtml(money(snapshot, item.unitGrossMinor))}</td>
    <td class="number">${escapeHtml(money(snapshot, item.lineNetMinor))}</td>
    <td class="number">${item.vatRateBps / 100} %</td>
    <td class="number">${escapeHtml(money(snapshot, item.lineVatMinor))}</td>
    <td class="number">${escapeHtml(money(snapshot, item.lineGrossMinor))}</td>
  </tr>`).join('')

  return `<!doctype html>
<html lang="${snapshot.locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${text.invoice} ${escapeHtml(snapshot.number)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #171717; background: #fff; font: 11pt/1.45 Arial, sans-serif; }
    main { max-width: 178mm; margin: 0 auto; padding: 12mm 0; }
    h1 { margin: 0 0 10mm; font-size: 24pt; font-weight: 400; }
    h2 { margin: 0 0 3mm; font-size: 12pt; }
    p { margin: 1mm 0; }
    .meta, .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; margin-bottom: 8mm; }
    .meta { grid-template-columns: repeat(3, 1fr); }
    .label { color: #525252; font-size: 9pt; }
    table { width: 100%; border-collapse: collapse; margin: 6mm 0; font-size: 9pt; }
    th { padding: 2mm; border-top: 1px solid #171717; border-bottom: 1px solid #171717; text-align: left; }
    td { padding: 2mm; border-bottom: 1px solid #d4d4d4; vertical-align: top; }
    .number { text-align: right; white-space: nowrap; }
    .totals { width: min(100%, 90mm); margin-left: auto; }
    .totals td { border: 0; }
    .totals .grand { border-top: 2px solid #171717; font-size: 13pt; font-weight: 700; }
    .wording { margin-top: 10mm; }
    @media print { main { max-width: none; padding: 0; } }
    @media (max-width: 600px) { main { padding: 6mm; } .meta, .parties { grid-template-columns: 1fr; } table { font-size: 8pt; } th, td { padding: 1mm; } }
  </style>
</head>
<body>
<main>
  <h1>${text.invoice} ${escapeHtml(snapshot.number)}</h1>
  <section class="meta" aria-label="${text.title}">
    <div><div class="label">${text.order}</div><strong>${escapeHtml(snapshot.orderNumber)}</strong></div>
    <div><div class="label">${text.issued}</div>${escapeHtml(date(snapshot, snapshot.issuedAt))}</div>
    <div><div class="label">${text.taxable}</div>${escapeHtml(date(snapshot, `${snapshot.taxableSupplyDate}T00:00:00.000Z`))}</div>
  </section>
  <section class="parties">
    <div>
      <h2>${text.supplier}</h2>
      <p><strong>${escapeHtml(snapshot.supplier.legalName)}</strong></p>
      <p>${multiline(snapshot.supplier.address)}</p>
      <p>${text.companyId}: ${escapeHtml(snapshot.supplier.companyId)}</p>
      ${snapshot.supplier.vatId ? `<p>${text.vatId}: ${escapeHtml(snapshot.supplier.vatId)}</p>` : ''}
      <p>${text.email}: ${escapeHtml(snapshot.supplier.email)}</p>
    </div>
    <div>
      <h2>${text.customer}</h2>
      <p><strong>${escapeHtml(customerName)}</strong></p>
      ${snapshot.customer.companyName ? `<p>${escapeHtml(snapshot.customer.companyName)}</p>` : ''}
      ${snapshot.customer.companyId ? `<p>${text.companyId}: ${escapeHtml(snapshot.customer.companyId)}</p>` : ''}
      ${snapshot.customer.vatId ? `<p>${text.vatId}: ${escapeHtml(snapshot.customer.vatId)}</p>` : ''}
      <p>${text.email}: ${escapeHtml(snapshot.customer.email)}</p>
      <p>${text.phone}: ${escapeHtml(snapshot.customer.phone)}</p>
      <p class="label">${text.billing}</p>
      <p>${multiline(addressLines(snapshot.billingAddress))}</p>
    </div>
  </section>
  <section>
    <h2>${text.delivery}</h2>
    <p>${multiline(delivery.filter(Boolean).join('\n'))}</p>
    ${snapshot.paymentReference ? `<p>${text.payment}: ${escapeHtml(snapshot.paymentReference)}</p>` : ''}
  </section>
  <table>
    <thead><tr>
      <th scope="col">${text.description}</th>
      <th scope="col" class="number">${text.quantity}</th>
      <th scope="col" class="number">${text.unitGross}</th>
      <th scope="col" class="number">${text.net}</th>
      <th scope="col" class="number">${text.vatRate}</th>
      <th scope="col" class="number">${text.vat}</th>
      <th scope="col" class="number">${text.gross}</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <table class="totals">
    <tbody>
      <tr><td>${text.subtotal}</td><td class="number">${escapeHtml(money(snapshot, snapshot.subtotalMinor))}</td></tr>
      <tr><td>${text.shipping}</td><td class="number">${escapeHtml(money(snapshot, snapshot.shippingMinor))}</td></tr>
      <tr><td>${text.vat}</td><td class="number">${escapeHtml(money(snapshot, snapshot.vatMinor))}</td></tr>
      <tr class="grand"><td>${text.total}</td><td class="number">${escapeHtml(money(snapshot, snapshot.totalMinor))}</td></tr>
    </tbody>
  </table>
  ${snapshot.supplier.nonVatPayerWording ? `<p class="wording">${escapeHtml(snapshot.supplier.nonVatPayerWording)}</p>` : ''}
</main>
</body>
</html>`
}
