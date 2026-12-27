/* ==========================================================
   Pro Toolkit: kit catalogue + card helpers (shared with cart.html)
   and the store UI (runs only on toolkit.html).
   Load BEFORE main.js on toolkit.html so cart + WhatsApp handlers see the cards.
   ========================================================== */

// price: null = "price on request" (shows Enquire instead of Buy Now)
const KITS = [
  {
    id: "excel-sheets-38",
    title: "38+ Civil Engineer Excel Sheets",
    cat: "excel",
    audience: "civil",
    icon: "fa-file-excel",
    badge: "Best Value",
    desc: "Ready-to-use Excel sheets for estimation, quantity calculation, BBS and planning, with auto-calculation.",
    includes: [
      "Estimation & costing sheets (15)",
      "Quantity calculation sheets (15)",
      "BBS & structure sheets (7)",
      "Planning & misc sheets (5)",
      "PDF usage guide",
      "Bonus sheets",
    ],
    formats: ["Excel", "PDF"],
    price: 500,
    mrp: 5000,
  },
  {
    id: "bbs-excel",
    title: "BBS – Bar Bending Schedule Excel Sheets",
    cat: "excel",
    audience: "civil",
    icon: "fa-bars-staggered",
    desc: "Bar bending schedules for every structural member, with cutting lengths and steel summary.",
    includes: [
      "Column, beam, slab & footing BBS",
      "Staircase, lintel & retaining wall BBS",
      "Shear wall, septic tank, OHT & sump BBS",
      "Cutting length calculator",
      "Shape code library",
      "Steel quantity summary & rate analysis",
      "Sample drawings",
    ],
    formats: ["Excel", "PDF", "User Guide"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "fee-guide",
    title: "Architecture & Engineers Fee Guide",
    cat: "agreements",
    audience: "both",
    icon: "fa-indian-rupee-sign",
    desc: "Editable fee guides to quote design and engineering services with confidence.",
    includes: [
      "Architect fees: concept, drawings, 3D elevation, working drawings",
      "Site supervision, interior & renovation fees",
      "Engineer fees: structural, QS, MEP, planning & estimation",
      "Tender documents & project management fees",
      "Terms & conditions",
    ],
    formats: ["PDF", "Word", "Canva"],
    price: 500,
    mrp: null,
  },
  {
    id: "architect-proposals",
    title: "05 Architect Fees Proposal Bundle",
    cat: "agreements",
    audience: "both",
    icon: "fa-file-signature",
    desc: "Five ready proposals for houses, commercial, interior, turnkey and renovation projects.",
    includes: [
      "Architectural design – house / villa",
      "Architecture service – commercial",
      "Interior design – home / office / retail",
      "Turnkey – design + construction",
      "Renovation & alteration",
      "Each with scope, fee table, T&C, payment schedule & client acceptance",
    ],
    formats: ["Canva", "Word", "PDF"],
    price: 500,
    mrp: null,
  },
  {
    id: "construction-agreement",
    title: "Construction Agreement (2 Types)",
    cat: "agreements",
    audience: "civil",
    icon: "fa-handshake",
    desc: "Residential house and labour contract agreements with all the key clauses.",
    includes: [
      "Residential / individual house agreement",
      "Labour contract agreement",
      "Scope, payment schedule & penalty clauses",
      "Termination & witness sections",
    ],
    formats: ["Word", "Canva", "PDF"],
    price: 500,
    mrp: null,
  },
  {
    id: "interior-contract",
    title: "Interior Designer Contract Agreement",
    cat: "agreements",
    audience: "interior",
    icon: "fa-file-contract",
    desc: "Service and consultation agreements for interior design projects.",
    includes: [
      "Service agreement (design & execution)",
      "Consultation agreement (design only)",
      "Scope, fees, revisions & payment terms",
    ],
    formats: ["Word", "Canva", "PDF"],
    price: 500,
    mrp: null,
  },
  {
    id: "false-ceiling-contract",
    title: "False Ceiling Contract Agreement",
    cat: "agreements",
    audience: "interior",
    icon: "fa-layer-group",
    desc: "Supply + installation and labour contracts for gypsum, POP, PVC and grid ceilings.",
    includes: [
      "Supply + installation contract",
      "Labour-only contract",
      "Covers gypsum, POP, PVC, aluminium & grid ceilings",
    ],
    formats: ["Word", "Canva", "PDF"],
    price: 500,
    mrp: null,
  },
  {
    id: "material-labour-agreement",
    title: "Material Specification & Labour Agreement",
    cat: "agreements",
    audience: "civil",
    icon: "fa-clipboard-list",
    desc: "Lock in material brands, IS standards and labour scope before work starts.",
    includes: [
      "Material specification agreement with brands & IS standards",
      "Labour agreement covering 14 labour categories",
      "Hardware & accessories specifications",
    ],
    formats: ["Word", "Canva", "PDF"],
    price: 500,
    mrp: null,
  },
  {
    id: "turnkey-interior",
    title: "Turnkey Interior Contract Package",
    cat: "agreements",
    audience: "interior",
    icon: "fa-key",
    desc: "A complete 19-document contract package for turnkey interior projects.",
    includes: [
      "Contract, scope of work & specifications",
      "BOQ & payment schedule",
      "Material selection & vendor formats",
      "Timeline, warranty & change orders",
      "Handover certificate, inspection & approvals",
      "RFQ, progress report & defect liability",
    ],
    formats: ["Word", "PDF", "Canva", "Excel"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "pmc-proposal",
    title: "Project Management Consultancy Fee Proposal",
    cat: "agreements",
    audience: "civil",
    icon: "fa-briefcase",
    desc: "Fee structures, fee models and a ready sample proposal for PMC services.",
    includes: [
      "Fee structure for 8 project types",
      "4 fee models",
      "Sample payment schedule",
      "Ready sample proposal",
    ],
    formats: ["Editable"],
    price: 500,
    mrp: null,
  },
  {
    id: "civil-checklist",
    title: "Civil Site Checklists (12+)",
    cat: "guides",
    audience: "civil",
    icon: "fa-list-check",
    desc: "Stage-wise quality checklists from site preparation to painting and site safety.",
    includes: [
      "Site preparation & foundation",
      "Column, beam & slab",
      "Brickwork & plastering",
      "Flooring & waterproofing",
      "Doors, windows & painting",
      "Electrical, plumbing & site safety",
    ],
    formats: ["Excel", "PDF"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "mivan-guide",
    title: "MIVAN Shuttering Complete Guide",
    cat: "guides",
    audience: "civil",
    icon: "fa-building",
    desc: "Everything about aluminium formwork: layouts, cycle time, manpower and costing.",
    includes: [
      "MIVAN overview, components & panel sizes",
      "Panel layouts",
      "Erection & dismantling procedure",
      "Manpower & cycle time",
      "Cost sheet & QC checklist",
      "Safety, method statement & case study",
    ],
    formats: ["Excel", "PDF"],
    price: 500,
    mrp: 2399,
  },
  {
    id: "billing-engineer",
    title: "Billing Engineer Practical Guide",
    cat: "guides",
    audience: "civil",
    icon: "fa-file-invoice",
    desc: "Practical billing from BOQ and measurements to RA bills and final bills.",
    includes: [
      "BOQ & quantity takeoff",
      "Measurement sheets",
      "Rate analysis",
      "RA bill & final bill",
      "Extra items & comparative statements",
      "Subcontractor bills & formats",
    ],
    formats: ["Excel", "PDF", "User Guide"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "qa-qc",
    title: "QA & QC Complete Guide",
    cat: "guides",
    audience: "civil",
    icon: "fa-clipboard-check",
    desc: "Quality formats and site tests for concrete, steel, masonry and more.",
    includes: [
      "Inspection & test plans (ITP)",
      "Material testing formats",
      "Concrete, steel & masonry QC",
      "Slump, cube & compaction tests",
      "NCR & quality audit formats",
      "23 QA/QC documents in total",
    ],
    formats: ["Excel", "PDF", "User Guide"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "site-documents",
    title: "Site Documents Guide & Formats",
    cat: "guides",
    audience: "civil",
    icon: "fa-folder-open",
    desc: "Daily site registers, reports and certificates every site engineer needs.",
    includes: [
      "Daily site report & material inspection",
      "Concrete test & BBS records",
      "RA measurement & bill certificate",
      "Labour, machinery & expense registers",
      "Work order, vendor approval & handover",
      "Bonus: filled samples & folder structure",
    ],
    formats: ["Excel", "Word", "PDF", "Canva"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "interior-checklist",
    title: "Interior Checklist Complete Guide",
    cat: "guides",
    audience: "interior",
    icon: "fa-square-check",
    desc: "22 checklists covering every stage from pre-design to handover.",
    includes: [
      "Pre-design & site measurement",
      "Carpentry & false ceiling",
      "Kitchen, wardrobe & pooja unit",
      "Electrical, plumbing & painting",
      "Handover & maintenance",
    ],
    formats: ["Excel", "PDF", "User Guide"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "dimensions-handbook",
    title: "Interior Design Dimensions Handbook",
    cat: "guides",
    audience: "interior",
    icon: "fa-ruler-combined",
    badge: "Featured",
    featured: true,
    desc: "A 38+ page handbook of standard room, furniture and fixture dimensions.",
    includes: [
      "Room-wise standard dimensions",
      "Furniture sizes",
      "Kitchen, bedroom, living & bathroom",
      "Wardrobe, false ceiling & lighting",
      "Materials & space planning",
    ],
    formats: ["PDF"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "marble-polish",
    title: "Marble Polish Complete Guide",
    cat: "guides",
    audience: "interior",
    icon: "fa-gem",
    desc: "Step-by-step marble polishing process with rate analysis and a ready quotation.",
    includes: [
      "6-step polishing procedure",
      "Tools, machinery & chemicals",
      "Rate analysis & BOQ",
      "Ready quotation format",
      "Finishes: matte, glossy, Italian & crystallization",
    ],
    formats: ["Word", "Canva", "PDF"],
    price: 500,
    mrp: null,
  },
  {
    id: "carpenter-rates",
    title: "Carpenter Labour Rates",
    cat: "rates",
    audience: "interior",
    icon: "fa-hammer",
    desc: "Latest market labour rates for 10 categories of carpentry work.",
    includes: [
      "Doors, windows & frames",
      "Modular kitchen & wardrobes",
      "TV unit & false ceiling",
      "Furniture, staircase & railing",
      "Plywood work, repairs & finishing",
      "Material + labour options",
    ],
    formats: ["PDF", "Excel", "Word", "Canva"],
    price: 500,
    mrp: null,
  },
  {
    id: "plumbing-pricing",
    title: "Plumbing Pricing Guidelines",
    cat: "rates",
    audience: "both",
    icon: "fa-faucet-drip",
    desc: "Material and labour rates for complete plumbing work, with BOQ.",
    includes: [
      "Water supply",
      "Sanitary fixtures",
      "Drainage",
      "Hot & cold water",
      "Labour-only rates",
      "Pumps, tanks & RO",
    ],
    formats: ["PDF", "Word", "Canva"],
    price: 500,
    mrp: null,
  },
  {
    id: "demolition-quotation",
    title: "Interior Demolition Quotation & Rate List",
    cat: "rates",
    audience: "interior",
    icon: "fa-person-digging",
    desc: "A ready quotation format with a detailed demolition rate list.",
    includes: [
      "Quotation format",
      "Wall & flooring demolition rates",
      "False ceiling & woodwork removal",
      "Electrical & plumbing removal",
      "Miscellaneous items",
    ],
    formats: ["Word", "Canva", "PDF"],
    price: 500,
    mrp: null,
  },
  {
    id: "interior-drawings",
    title: "Interior Design Detail Drawings (40+)",
    cat: "cad3d",
    audience: "interior",
    icon: "fa-compass-drafting",
    desc: "40+ editable working drawings for complete interior projects.",
    includes: [
      "Floor plan & ceiling plan",
      "TV unit & kitchen details",
      "Wardrobe, bed, doors & windows",
      "3D views",
      "Electrical & lighting details",
      "Material specifications",
    ],
    formats: ["DWG", "PDF", "Word", "Canva"],
    price: 500,
    mrp: null,
  },
  {
    id: "autocad-blocks",
    title: "AutoCAD Block Library",
    cat: "cad3d",
    audience: "both",
    icon: "fa-shapes",
    desc: "Editable CAD blocks across 12 categories to speed up every drawing.",
    includes: [
      "Furniture, doors & windows",
      "Kitchen & bathroom",
      "Electrical & plumbing",
      "Landscape, vehicles & people",
      "Structural blocks",
      "Symbols, annotations & elevations",
    ],
    formats: ["DWG", "DXF", "PDF"],
    price: 500,
    mrp: null,
  },
  {
    id: "sketchup-1000",
    title: "SketchUp 3D Model Library (1000+)",
    cat: "cad3d",
    audience: "interior",
    icon: "fa-cube",
    desc: "1000+ SketchUp models in 15 categories for interiors and elevations.",
    includes: [
      "Wardrobes, kitchens & pooja units",
      "TV units, false ceilings & beds",
      "Sofas, doors, windows & staircases",
      "Office, bathroom & modular furniture",
      "CNC partitions & exterior elevations",
      "Textures, renders & PDF catalogue",
    ],
    formats: ["SKP", "PDF"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "sketchup-2000",
    title: "SketchUp Interior Residential Models (2000+)",
    cat: "cad3d",
    audience: "interior",
    icon: "fa-house",
    desc: "2000+ residential interior models in 25 categories, including 2BHK, 3BHK and villa sets.",
    includes: [
      "2000+ SketchUp models",
      "25 categories",
      "2BHK, 3BHK & villa sets",
      "Bonus material library",
    ],
    formats: ["SKP"],
    price: 500,
    mrp: null,
  },
  {
    id: "laminates",
    title: "Laminates Catalogue (115+)",
    cat: "cad3d",
    audience: "interior",
    icon: "fa-swatchbook",
    desc: "115+ high-resolution laminate designs with colour codes.",
    includes: [
      "Woodgrain & marble / stone",
      "Solid colours & fabric",
      "Metallic & designer finishes",
      "Colour codes",
    ],
    formats: ["PDF", "Canva"],
    price: 500,
    mrp: 2999,
  },
  {
    id: "construction-kit",
    title: "Construction Complete Kit",
    cat: "bundle",
    audience: "civil",
    icon: "fa-toolbox",
    badge: "Bundle",
    desc: "Drawings, estimation, checklists, documents and Excel tools in one professional bundle.",
    includes: [
      "CAD drawing set",
      "Estimation, BOQ & rate analysis",
      "45+ construction checklists",
      "100+ site documents & formats",
      "BBS, planning & scheduling tools",
      "QA/QC, safety & contracts",
      "Material, quantity & cost calculators",
    ],
    formats: ["Bundle"],
    price: 500,
    mrp: null,
  },
];

// Every ₹500 kit shows ₹3,000 as its struck-out original price
KITS.forEach((kit) => {
  if (kit.price === 500) kit.mrp = 3000;
});

const CATEGORIES = [
  { id: "all", label: "All Kits" },
  { id: "excel", label: "Excel Sheets" },
  { id: "agreements", label: "Agreements & Proposals" },
  { id: "guides", label: "Guides & Checklists" },
  { id: "rates", label: "Rates & Quotations" },
  { id: "cad3d", label: "CAD & 3D Libraries" },
  { id: "bundle", label: "Bundles" },
];

const grid = document.getElementById("kitGrid");
const chipsWrap = document.getElementById("kitChips");
const searchInput = document.getElementById("kitSearch");
const sortSelect = document.getElementById("kitSort");
const audienceSelect = document.getElementById("kitAudience");
const countEl = document.getElementById("kitCount");
const emptyEl = document.getElementById("kitEmpty");
const resetBtn = document.getElementById("kitReset");
const dialog = document.getElementById("kitDialog");
const dialogBody = document.getElementById("kitDialogBody");

const params = new URLSearchParams(location.search);
const state = {
  cat: CATEGORIES.some((c) => c.id === params.get("cat")) ? params.get("cat") : "all",
  q: params.get("q") || "",
  audience: "all",
  sort: "featured",
};

const rupee = (n) => "₹" + n.toLocaleString("en-IN");
const catLabel = (id) => CATEGORIES.find((c) => c.id === id).label;

function priceHTML(kit) {
  if (kit.price == null) {
    return `<div class="price__enquire product-card__price"><small>Price</small><strong>On request</strong></div>`;
  }
  const discount = kit.mrp ? Math.round((1 - kit.price / kit.mrp) * 100) : 0;
  const strike = kit.mrp ? ` <del>${rupee(kit.mrp)}</del> <span class="price__off">${discount}% off</span>` : "";
  return `<div class="price product-card__price"><strong>${rupee(kit.price)}</strong>${strike}</div>`;
}

function buyButtonHTML(kit) {
  if (kit.price == null) {
    return `<a href="mailto:civilcadacademy2026@gmail.com" class="btn btn--whatsapp" data-wa="Hi Civil CAD Academy, I'd like the price for the ${kit.title}."><i class="fa-brands fa-whatsapp"></i> Enquire</a>`;
  }
  return `<button class="btn btn--primary add-to-cart" data-id="${kit.id}" data-name="${kit.title}"><i class="fa-solid fa-bag-shopping"></i> Buy Now</button>`;
}

function cardHTML(kit) {
  const featured = kit.featured ? " product-card--featured" : "";
  const ribbon = kit.badge
    ? `<span class="product-card__ribbon${kit.badge === "Bundle" ? " product-card__ribbon--new" : ""}">${kit.badge}</span>`
    : "";

  return `
    <article class="product-card${featured}">
      <img class="product-card__media" src="images/toolkit/thumbs/${kit.id}.jpg" alt="" width="640" height="262" loading="lazy" data-details="${kit.id}">
      ${ribbon}
      <div class="product-card__head">
        <span class="product-card__icon"><i class="fa-solid ${kit.icon}"></i></span>
        <div>
          <span class="product-card__cat">${catLabel(kit.cat)}</span>
          <h3>${kit.title}</h3>
        </div>
      </div>
      <p class="product-card__desc">${kit.desc}</p>
      <ul class="product-card__features">
        ${kit.includes.slice(0, 3).map((item) => `<li><i class="fa-solid fa-check"></i> ${item}</li>`).join("")}
      </ul>
      <div class="product-card__info">
        <span class="license license--lifetime"><i class="fa-solid fa-infinity"></i> Lifetime access</span>
        <span class="platform"><i class="fa-regular fa-file"></i> ${kit.formats.join(" · ")}</span>
      </div>
      ${priceHTML(kit)}
      <div class="product-card__actions">
        ${buyButtonHTML(kit)}
        <button class="btn btn--outline" data-details="${kit.id}">Details</button>
      </div>
    </article>`;
}

function renderChips() {
  chipsWrap.innerHTML = CATEGORIES.map((c) => {
    const count = c.id === "all" ? KITS.length : KITS.filter((k) => k.cat === c.id).length;
    const active = c.id === state.cat;
    return `<button class="chip${active ? " is-active" : ""}" data-cat="${c.id}" aria-pressed="${active}">${c.label} <span>${count}</span></button>`;
  }).join("");
}

function render() {
  const q = state.q.trim().toLowerCase();

  let list = KITS.filter(
    (k) =>
      (state.cat === "all" || k.cat === state.cat) &&
      (state.audience === "all" || k.audience === state.audience || k.audience === "both") &&
      (!q || [k.title, k.desc, ...k.includes, ...k.formats].join(" ").toLowerCase().includes(q))
  );

  if (state.sort === "featured") list = [...list].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  if (state.sort === "price-asc") list = [...list].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  if (state.sort === "price-desc") list = [...list].sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  if (state.sort === "name") list = [...list].sort((a, b) => a.title.localeCompare(b.title));

  grid.innerHTML = list.map(cardHTML).join("");
  countEl.textContent = `Showing ${list.length} of ${KITS.length} kits`;
  emptyEl.hidden = list.length > 0;
  document.dispatchEvent(new CustomEvent("kits:rendered"));
}

function openDialog(kit) {
  dialogBody.innerHTML = `
    <img class="kit-dialog__banner" src="images/toolkit/${kit.id}.jpg" alt="${kit.title}: what's included" width="1400" height="574">
    <div class="kit-dialog__head">
      <span class="product-card__icon"><i class="fa-solid ${kit.icon}"></i></span>
      <div>
        <span class="product-card__cat">${catLabel(kit.cat)}</span>
        <h2 id="kitDialogTitle">${kit.title}</h2>
      </div>
    </div>
    <p>${kit.desc}</p>
    <h3 class="kit-dialog__label">What's included</h3>
    <ul class="kit-dialog__includes">
      ${kit.includes.map((item) => `<li><i class="fa-solid fa-check"></i> ${item}</li>`).join("")}
    </ul>
    <h3 class="kit-dialog__label">Formats</h3>
    <div class="program-card__tags">${kit.formats.map((f) => `<span>${f}</span>`).join("")}</div>
    <ul class="kit-dialog__perks">
      <li><i class="fa-solid fa-link"></i> Download link after purchase</li>
      <li><i class="fa-solid fa-infinity"></i> Lifetime access</li>
    </ul>
    <div class="kit-dialog__footer">
      ${priceHTML(kit)}
      ${buyButtonHTML(kit)}
    </div>`;
  document.dispatchEvent(new CustomEvent("kits:rendered"));
  dialog.showModal();
}

chipsWrap?.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  state.cat = chip.dataset.cat;
  const url = new URL(location.href);
  if (state.cat === "all") url.searchParams.delete("cat");
  else url.searchParams.set("cat", state.cat);
  history.replaceState(null, "", url);
  renderChips();
  render();
});

searchInput?.addEventListener("input", () => {
  state.q = searchInput.value;
  render();
});

sortSelect?.addEventListener("change", () => {
  state.sort = sortSelect.value;
  render();
});

audienceSelect?.addEventListener("change", () => {
  state.audience = audienceSelect.value;
  render();
});

resetBtn?.addEventListener("click", () => {
  Object.assign(state, { cat: "all", q: "", audience: "all", sort: "featured" });
  searchInput.value = "";
  sortSelect.value = "featured";
  audienceSelect.value = "all";
  history.replaceState(null, "", location.pathname);
  renderChips();
  render();
});

grid?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-details]");
  if (!btn) return;
  openDialog(KITS.find((k) => k.id === btn.dataset.details));
});

// Close when clicking the backdrop (outside the dialog box)
dialog?.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});

// Store UI only exists on toolkit.html
if (grid) {
  searchInput.value = state.q;
  renderChips();
  render();

  // toolkit.html?kit=<id> opens that kit's details directly
  const linkedKit = KITS.find((k) => k.id === params.get("kit"));
  if (linkedKit) openDialog(linkedKit);
}
