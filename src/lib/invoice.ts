import { jsPDF } from "jspdf";
import { drawPulseLockup, drawPulseMark, drawQrPanel, trackingUrl } from "@/lib/pdf-logo";
import { PRODUCTS } from "@/data/products";

export type InvoiceItem = { id?: string | number; name: string; qty: number; price?: number };
export type InvoiceData = {
  id: string;
  createdAt: string | Date;
  total: number;
  subtotal?: number;
  shipping?: number;
  tax?: number;
  status?: string;
  paymentMethod?: string;
  items: InvoiceItem[];
  customer?: { name?: string; email?: string };
  shippingAddress?: Record<string, unknown> | null;
};

const inr = (n: number) =>
  "Rs. " + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Convert integer rupees to words (Indian numbering)
function amountInWords(num: number): string {
  const n = Math.round(num);
  if (n === 0) return "Zero Rupees Only";
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen"];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x: number): string =>
    x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? " " + a[x % 10] : "");
  const three = (x: number): string => {
    const h = Math.floor(x / 100);
    const r = x % 100;
    return (h ? a[h] + " Hundred" + (r ? " and " : "") : "") + (r ? two(r) : "");
  };
  let x = n;
  const parts: string[] = [];
  const crore = Math.floor(x / 10000000); x %= 10000000;
  const lakh = Math.floor(x / 100000); x %= 100000;
  const thousand = Math.floor(x / 1000); x %= 1000;
  const rest = x;
  if (crore) parts.push(three(crore) + " Crore");
  if (lakh) parts.push(three(lakh) + " Lakh");
  if (thousand) parts.push(three(thousand) + " Thousand");
  if (rest) parts.push(three(rest));
  return parts.join(" ") + " Rupees Only";
}

const ink: [number, number, number] = [17, 17, 19];
const sub: [number, number, number] = [60, 60, 68];
const muted: [number, number, number] = [120, 120, 128];
const hair: [number, number, number] = [225, 225, 230];
const accent: [number, number, number] = [225, 29, 47];
const accentDark: [number, number, number] = [170, 20, 36];
const tint: [number, number, number] = [250, 250, 252];
const success: [number, number, number] = [16, 128, 74];

/** Brand · category subtitle for an invoice line, resolved from the catalog. */
const productMeta = (it: InvoiceItem): string | null => {
  const p =
    (it.id !== undefined
      ? PRODUCTS.find((x) => String(x.id) === String(it.id))
      : undefined) ?? PRODUCTS.find((x) => x.name === it.name);
  return p ? `${p.brand} · ${p.category.replace(/_/g, " ")}` : null;
};


export function buildInvoicePdf(data: InvoiceData) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48; // page margin
  // Orders with up to five distinct products use a denser one-page invoice.
  const compactInvoice = data.items.length <= 5;

  const shortId = data.id.slice(0, 8).toUpperCase();
  const created = new Date(data.createdAt);
  const due = new Date(created.getTime() + 7 * 86400000);
  const dateFmt = (d: Date) =>
    d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  // ── HEADER BAND ──────────────────────────────────────────
  // Layered gradient effect using two rects
  doc.setFillColor(...ink);
  doc.rect(0, 0, W, 42, "F");
  doc.setFillColor(30, 30, 34);
  doc.rect(W / 2, 0, W / 2, 42, "F");
  doc.setFillColor(...accent);
  doc.rect(0, 42, W, 2, "F");
  doc.setFillColor(...accentDark);
  doc.rect(0, 44, W, 1, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  drawPulseMark(doc, M, 12, 18, true);
  doc.text("PULSE · AUDIO LABS · EST. 2021", M + 26, 26);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(220, 220, 224);
  doc.text("Experience Sound Beyond Reality · www.pulse.audio", W - M, 26, { align: "right" });

  // Vector logo mark + wordmark
  drawPulseLockup(doc, M, 58, "TAX INVOICE  ·  BILL OF SUPPLY");

  // Right side: invoice meta
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.setTextColor(...ink);
  doc.text("INVOICE", W - M, 80, { align: "right" });
  // meta pill
  const pillW = 168;
  doc.setFillColor(...tint);
  doc.roundedRect(W - M - pillW, 90, pillW, 46, 6, 6, "F");
  doc.setDrawColor(...hair);
  doc.roundedRect(W - M - pillW, 90, pillW, 46, 6, 6, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...muted);
  doc.text("INVOICE NO.", W - M - pillW + 10, 102);
  doc.text("ISSUED", W - M - pillW + 10, 118);
  doc.text("DUE", W - M - pillW + 10, 132);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...ink);
  doc.text(`INV-${shortId}`, W - M - 10, 102, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.text(dateFmt(created), W - M - 10, 118, { align: "right" });
  doc.text(dateFmt(due), W - M - 10, 132, { align: "right" });

  // Hairline rule
  doc.setDrawColor(...hair);
  doc.setLineWidth(0.6);
  doc.line(M, 148, W - M, 148);

  // ── PARTIES ──────────────────────────────────────────────
  let y = 170;
  const colW = (W - 2 * M) / 3;

  const labelStyle = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
  };
  const bodyStyle = () => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...ink);
  };

  labelStyle();
  doc.text("FROM", M, y);
  doc.text("BILLED TO", M + colW, y);
  doc.text("SHIPPED TO", M + colW * 2, y);

  bodyStyle();
  const fromLines = [
    "PULSE Audio Pvt. Ltd.",
    "12, Innovation Park",
    "Bengaluru, KA 560001",
    "GSTIN: 29ABCDE1234F1Z5",
    "support@pulse.audio",
  ];
  fromLines.forEach((l, i) => doc.text(l, M, y + 16 + i * 13));

  const addr = (data.shippingAddress || {}) as Record<string, string>;
  const customerName = data.customer?.name || (addr.name as string) || "Valued Customer";
  const customerEmail = data.customer?.email || "";
  const billLines = [customerName, customerEmail].filter(Boolean) as string[];
  billLines.forEach((l, i) => doc.text(l, M + colW, y + 16 + i * 13));

  const shipLines = [
    addr.name as string,
    addr.line1 as string,
    [addr.city, addr.state, addr.pincode].filter(Boolean).join(", "),
    addr.phone ? `Tel: ${addr.phone}` : "",
  ].filter(Boolean) as string[];
  if (shipLines.length === 0) shipLines.push("Same as billing");
  shipLines.forEach((l, i) => doc.text(l, M + colW * 2, y + 16 + i * 13));

  // ── ITEMS TABLE ──────────────────────────────────────────
  y = compactInvoice ? 252 : 260;
  const tableX = M;
  const tableW = W - 2 * M;
  const colHsn = M + 280;
  const colQty = M + 340;
  const colUnit = M + 410;
  const colAmt = W - M;

  // Header band
  doc.setFillColor(...ink);
  doc.rect(tableX, y, tableW, 26, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("DESCRIPTION", tableX + 12, y + 17);
  doc.text("HSN", colHsn, y + 17);
  doc.text("QTY", colQty, y + 17, { align: "right" });
  doc.text("UNIT PRICE", colUnit, y + 17, { align: "right" });
  doc.text("AMOUNT", colAmt - 12, y + 17, { align: "right" });

  y += 36;

  // Compute totals
  const explicitSubtotal = data.subtotal && data.subtotal > 0 ? data.subtotal : 0;
  const itemsTotal = data.items.reduce(
    (sum, it) => sum + (it.price ?? 0) * it.qty,
    0,
  );
  const subtotal = explicitSubtotal || itemsTotal || data.total / 1.18;
  const tax = data.tax ?? Math.max(0, data.total - subtotal - (data.shipping ?? 0));
  const cgst = tax / 2;
  const sgst = tax / 2;
  const shipFee = data.shipping ?? 0;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);

  data.items.forEach((it, idx) => {
    const unit = it.price ?? subtotal / Math.max(1, data.items.reduce((a, b) => a + b.qty, 0));
    const amt = unit * it.qty;

    const meta = productMeta(it);
    const nameLines = doc.splitTextToSize(it.name, 260) as string[];
    const rowH = compactInvoice
      ? Math.max(26, 11 + nameLines.length * 11 + (meta ? 8 : 0))
      : Math.max(24, 14 + nameLines.length * 12 + (meta ? 10 : 0));

    // Page-break guard so long orders don't crash into the footer/totals
    if (!compactInvoice && y + rowH > H - 320) {
      doc.addPage();
      y = M + 20;
      doc.setFillColor(...ink);
      doc.rect(tableX, y - 20, tableW, 26, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text("DESCRIPTION (contd.)", tableX + 12, y - 3);
      doc.text("AMOUNT", colAmt - 12, y - 3, { align: "right" });
      y += 16;
    }

    if (idx % 2 === 1) {
      doc.setFillColor(...tint);
      doc.rect(tableX, y - (compactInvoice ? 12 : 14), tableW, rowH, "F");
    }
    doc.setTextColor(...ink);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(compactInvoice ? 9.5 : 10);
    nameLines.forEach((ln, li) => doc.text(ln, tableX + 12, y + li * (compactInvoice ? 11 : 12)));
    if (meta) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(compactInvoice ? 7.5 : 8);
      doc.setTextColor(...muted);
      doc.text(meta, tableX + 12, y + nameLines.length * (compactInvoice ? 11 : 12));
      doc.setFont("helvetica", "normal");
    }
    doc.setTextColor(...sub);
    doc.setFontSize(9);
    doc.text("8518", colHsn, y);
    doc.text(String(it.qty), colQty, y, { align: "right" });
    doc.text(inr(unit), colUnit, y, { align: "right" });
    doc.setTextColor(...ink);
    doc.setFontSize(10);
    doc.text(inr(amt), colAmt - 12, y, { align: "right" });
    y += rowH;
  });

  // hairline under last row
  doc.setDrawColor(...hair);
  doc.setLineWidth(0.5);
  doc.line(tableX, y - 8, tableX + tableW, y - 8);


  // ── TOTALS ───────────────────────────────────────────────
  y += 14;
  const labelX = W - M - 200;
  const valueX = W - M;

  // Bordered totals card behind the summary rows
  const totalCardH = 4 * 16 + 22 + 26;
  const totalsCardY = y - 12;
  doc.setFillColor(...tint);
  doc.roundedRect(labelX - 20, totalsCardY, valueX - labelX + 40, totalCardH, 8, 8, "F");
  doc.setDrawColor(...hair);
  doc.roundedRect(labelX - 20, totalsCardY, valueX - labelX + 40, totalCardH, 8, 8, "S");

  const row = (label: string, value: string, opts: { bold?: boolean; rule?: boolean } = {}) => {
    if (opts.rule) {
      doc.setDrawColor(...ink);
      doc.setLineWidth(0.8);
      doc.line(labelX, y - 10, valueX, y - 10);
    }
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(opts.bold ? 12 : 10);
    doc.setTextColor(...(opts.bold ? ink : sub));
    doc.text(label, labelX, y);
    doc.setTextColor(...ink);
    doc.text(value, valueX, y, { align: "right" });
    y += opts.bold ? 22 : 16;
  };

  // QR panel — links straight to this order's live tracking timeline
  const qrPanelY = y - 12;
  const qrPanel = drawQrPanel(
    doc,
    M,
    qrPanelY,
    trackingUrl(data.id),
    "SCAN TO TRACK",
    `Order #${shortId} - live delivery timeline, invoice copy and support.`,
  );

  const qrBottom = qrPanelY + qrPanel.h;

  row("Subtotal", inr(subtotal));
  row("CGST (9%)", inr(cgst));
  row("SGST (9%)", inr(sgst));
  row("Shipping", shipFee === 0 ? "FREE" : inr(shipFee));
  row("Total (INR)", inr(data.total), { bold: true, rule: true });

  // Keep the amount-in-words band clear of the QR panel
  const totalsBottom = totalsCardY + totalCardH;
  y = Math.max(y, qrBottom + 12, totalsBottom + 10);

  // Amount in words
  doc.setFillColor(...tint);
  doc.rect(M, y, W - 2 * M, 26, "F");
  doc.setDrawColor(...hair);
  doc.rect(M, y, W - 2 * M, 26, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...muted);
  doc.text("AMOUNT IN WORDS", M + 12, y + 11);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...ink);
  doc.text(amountInWords(data.total), M + 12, y + 22);
  y += 34;

  // ── ORDER SNAPSHOT (three quick-read cells) ──────────────
  const units = data.items.reduce((s, it) => s + Number(it.qty ?? 1), 0);
  const snapCells: [string, string, string][] = [
    ["LINE ITEMS", String(data.items.length), `${units} unit${units === 1 ? "" : "s"} total`],
    [
      "TAX (GST)",
      inr(data.tax ?? 0),
      "Inclusive · CGST + SGST split as applicable",
    ],
    [
      "SHIPPING",
      (data.shipping ?? 0) === 0 ? "FREE" : inr(data.shipping ?? 0),
      "Insured courier · signature on delivery",
    ],
  ];
  if (!compactInvoice) {
    const snapW = (W - 2 * M - 16) / 3;
    snapCells.forEach(([k, v, note], i) => {
      const x = M + i * (snapW + 8);
      doc.setFillColor(...tint);
      doc.rect(x, y, snapW, 54, "F");
      doc.setDrawColor(...hair);
      doc.rect(x, y, snapW, 54, "S");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(...muted);
      doc.text(k, x + 10, y + 15);
      doc.setFontSize(13);
      doc.setTextColor(...ink);
      doc.text(v, x + 10, y + 33);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      doc.setTextColor(...muted);
      (doc.splitTextToSize(note, snapW - 20) as string[])
        .slice(0, 2)
        .forEach((ln, li) => doc.text(ln, x + 10, y + 44 + li * 8));
    });
    y += 66;
  }



  // Page-break guard before payment summary block
  if (!compactInvoice && y + 220 > H - 60) {
    doc.addPage();
    y = M + 20;
  }

  // ── PAYMENT SUMMARY ──────────────────────────────────────
  const isPaid =
    (data.paymentMethod || "").toLowerCase() !== "cod" &&
    (data.status || "confirmed").toLowerCase() !== "pending";
  doc.setFillColor(...tint);
  const paymentBlockH = compactInvoice ? 54 : 64;
  doc.rect(M, y, W - 2 * M, paymentBlockH, "F");

  doc.setDrawColor(...hair);
  doc.rect(M, y, W - 2 * M, paymentBlockH, "S");

  const blockW = (W - 2 * M - 92) / 4;
  const blocks: [string, string][] = [
    ["ORDER ID", `#${shortId}`],
    ["STATUS", (data.status || "confirmed").replace(/_/g, " ").toUpperCase()],
    ["PAYMENT", (data.paymentMethod || "Prepaid").toUpperCase()],
    [isPaid ? "AMOUNT PAID" : "AMOUNT DUE", inr(data.total)],
  ];
  blocks.forEach(([k, v], i) => {
    const bx = M + i * blockW + 14;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(compactInvoice ? 7 : 7.5);
    doc.setTextColor(...muted);
    doc.text(k, bx, y + (compactInvoice ? 18 : 22));
    doc.setFont("helvetica", "bold");
    doc.setFontSize(compactInvoice ? 10 : 12);
    doc.setTextColor(...ink);
    doc.text(v, bx, y + (compactInvoice ? 37 : 44));
  });

  // PAID / COD stamp — rotated
  const stampX = W - M - 60;
  const stampY = y + (compactInvoice ? 6 : 8);
  const stampCol = isPaid ? success : accent;
  doc.setDrawColor(...stampCol);
  doc.setLineWidth(1.8);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(compactInvoice ? 17 : 20);
  doc.setTextColor(...stampCol);
  const label = isPaid ? "PAID" : "DUE";
  // faux rotated stamp: draw double border + label
  doc.roundedRect(stampX - 4, stampY - 4, 68, compactInvoice ? 34 : 40, 4, 4, "S");
  doc.setLineWidth(0.6);
  doc.roundedRect(stampX - 1, stampY - 1, 62, compactInvoice ? 28 : 34, 3, 3, "S");
  doc.text(label, stampX + 30, stampY + (compactInvoice ? 19 : 22), { align: "center" });

  // Accent strip
  doc.setFillColor(...accent);
  doc.rect(M, y + paymentBlockH - 4, W - 2 * M, 4, "F");

  // ── VALUE-ADD BENEFITS BAR ───────────────────────────────
  y += compactInvoice ? 62 : 78;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...accent);
  doc.text("INCLUDED WITH YOUR ORDER", M, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...sub);
  const eta = new Date(created.getTime() + 5 * 86400000);
  doc.text(`ESTIMATED DELIVERY · ${dateFmt(eta)}`, W - M, y, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const perks = [
    "2-year manufacturer warranty (auto-registered to this invoice)",
    "30-day no-questions returns, free reverse pickup",
    "Free doorstep replacement within the first 10 days",
    "Priority customer care - 1800-PULSE-IN, 8am to 11pm IST",
  ];
  if (compactInvoice && data.items.length > 3) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...sub);
    doc.text("2-year warranty  ·  30-day returns  ·  priority customer care", M, y + 15);
    y += 25;
  } else perks.forEach((p, i) => {
    const col = i % 2;
    const rowIdx = Math.floor(i / 2);
    const px = M + col * ((W - 2 * M) / 2);
    const py = y + 14 + rowIdx * 13;
    // vector check mark (font glyphs like U+2713 are not in the PDF core fonts)
    doc.setDrawColor(...success);
    doc.setLineWidth(1.1);
    doc.line(px, py - 3, px + 2.6, py - 0.4);
    doc.line(px + 2.6, py - 0.4, px + 7, py - 7);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...sub);
    doc.text(p, px + 12, py);
  });


  // ── TERMS & SIGNATURE ────────────────────────────────────
  y += compactInvoice ? (data.items.length > 3 ? 4 : 40) : 46;
  if (!compactInvoice && y + 120 > H - 60) {
    doc.addPage();
    y = M + 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(compactInvoice ? 7.5 : 8);
  doc.setTextColor(...ink);
  doc.text("TERMS & CONDITIONS", M, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(compactInvoice ? 7 : 8);
  doc.setTextColor(...sub);
  const terms = compactInvoice && data.items.length > 3 ? [
    "Returns within 30 days in original condition. Warranty covers manufacturing defects.",
    "Prices include applicable GST. Computer-generated invoice; E. & O. E.",
  ] : [
    "1. Returns accepted within 30 days of delivery in original, unopened condition with all accessories.",
    "2. Warranty: 2 years on all PULSE audio products against manufacturing defects (accidental damage excluded).",
    "3. Prices are inclusive of all taxes. CGST + SGST as applicable under GST Act, 2017.",
    "4. Any dispute is subject to the exclusive jurisdiction of courts in Bengaluru, Karnataka.",
    "5. This is a computer-generated invoice; a digital signature is affixed in lieu of a physical one. E. & O. E.",
  ];
  terms.forEach((t, i) => doc.text(t, M, y + (compactInvoice ? 13 + i * 10 : 14 + i * 11)));

  // Signature box
  const sigX = W - M - 160;
  const sigY = y + (compactInvoice ? 0 : 6);
  doc.setDrawColor(...hair);
  doc.setLineWidth(0.5);
  doc.line(sigX, sigY + (compactInvoice ? 27 : 44), W - M, sigY + (compactInvoice ? 27 : 44));
  doc.setFont("helvetica", "normal");
  doc.setFontSize(compactInvoice ? 6.5 : 7.5);
  doc.setTextColor(...muted);
  doc.text("For PULSE Audio Pvt. Ltd.", sigX + 80, sigY + (compactInvoice ? 37 : 56), { align: "center" });
  if (!compactInvoice) doc.text("Authorised Signatory · Digitally signed", sigX + 80, sigY + 66, { align: "center" });
  doc.setFont("helvetica", "italic");
  doc.setFontSize(compactInvoice ? 11 : 14);
  doc.setTextColor(...accent);
  doc.text("PULSE", sigX + 80, sigY + (compactInvoice ? 24 : 38), { align: "center" });

  // ── FOOTER (with page numbers + watermark) ───────────────
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);

    // Diagonal watermark
    doc.saveGraphicsState?.();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(90);
    const GS = (doc as unknown as { GState?: new (o: { opacity: number }) => unknown; setGState?: (s: unknown) => void });
    if (GS.GState && GS.setGState) GS.setGState(new GS.GState({ opacity: 0.04 }));
    doc.setTextColor(...ink);
    doc.text("PULSE", W / 2, H / 2, { align: "center", angle: -28 });
    if (GS.GState && GS.setGState) GS.setGState(new GS.GState({ opacity: 1 }));
    doc.restoreGraphicsState?.();

    doc.setDrawColor(...hair);
    doc.line(M, H - 58, W - M, H - 58);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...ink);
    drawPulseMark(doc, M, H - 52, 14);
    doc.text("Thank you for choosing PULSE — where every beat matters.", M + 20, H - 44);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text(
      "Support · care@pulse.audio · 1800-PULSE-IN (toll-free)  ·  Track order at pulse.audio/track/" + shortId,
      M + 20,
      H - 30,
    );
    doc.text(
      "PULSE Audio Pvt. Ltd. · CIN: U74999KA2021PTC145678 · GSTIN: 29ABCDE1234F1Z5",
      M + 20,
      H - 20,
    );
    doc.setTextColor(...accent);
    doc.text("www.pulse.audio", W - M, H - 30, { align: "right" });
    doc.setTextColor(...muted);
    doc.text(`Page ${p} of ${pageCount}`, W - M, H - 20, { align: "right" });
  }

  return doc;
}

export function downloadInvoice(data: InvoiceData) {
  const shortId = data.id.slice(0, 8).toUpperCase();
  buildInvoicePdf(data).save(`PULSE-Invoice-${shortId}.pdf`);
}

