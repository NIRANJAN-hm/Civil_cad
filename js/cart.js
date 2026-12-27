/* ==========================================================
   Cart page: item list, totals, remove, recommendations and
   Razorpay checkout (WhatsApp order as a fallback). Load AFTER
   toolkit.js (KITS, cardHTML), auth.js (sb, getCurrentUser) and
   main.js (readCart, CART_KEY, WHATSAPP_NUMBER).
   ========================================================== */

const checkoutGrid = document.getElementById("checkoutGrid");
const cartList = document.getElementById("cartList");
const cartEmpty = document.getElementById("cartEmpty");
const cartItemsCount = document.getElementById("cartItemsCount");
const sumMrp = document.getElementById("sumMrp");
const sumDiscount = document.getElementById("sumDiscount");
const sumTotal = document.getElementById("sumTotal");
const orderTotalBtn = document.getElementById("orderTotalBtn");
const orderForm = document.getElementById("orderForm");
const orderMsg = document.getElementById("orderMsg");
const payBtn = document.getElementById("payBtn");
const payLabel = document.getElementById("payLabel");
const whatsappOrder = document.getElementById("whatsappOrder");
const recommendGrid = document.getElementById("recommendGrid");

// ETABS, STAAD.Pro and Primavera P6 are "coming soon" and not sold yet
const COURSES = [
  { id: "course-autocad", title: "AutoCAD Course", icon: "fa-compass-drafting", price: 1500, mrp: 10000 },
  { id: "course-sketchup", title: "SketchUp Pro Course", icon: "fa-cube", price: 1500, mrp: 10000 },
  { id: "course-enscape", title: "Enscape Course", icon: "fa-eye", price: 1500, mrp: 10000 },
  { id: "course-lumion", title: "Lumion Course", icon: "fa-sun", price: 1500, mrp: 10000 },
  { id: "course-tekla", title: "Tekla Structures Course", icon: "fa-industry", price: 3000 },
  // TODO: placeholder price until the real diploma fee is confirmed
  { id: "course-diploma", title: "Master Diploma in Interior & Architecture Design", icon: "fa-graduation-cap", price: 7999, details: "Live / pre-recorded · 8 software" },
].map((c) => ({ mrp: null, ...c, course: true }));

// Offline / online training programs (BIM is "coming soon" and not sold yet)
const PROGRAMS = [
  { slug: "interior-design", title: "Interior Design Training Program", icon: "fa-couch", price: 20000, mode: "Offline / online" },
  { slug: "building-mastery", title: "Building Mastery Program", icon: "fa-helmet-safety", price: 25000, mode: "Offline / online" },
  { slug: "estimation", title: "Quantity Estimation & BOQ Preparation", icon: "fa-calculator", price: 15000, mode: "Offline / online" },
  { slug: "quantity-surveying", title: "Quantity Surveying Training Program", icon: "fa-ruler-combined", price: 25000, mode: "Offline / online" },
  { slug: "total-station", title: "Total Station Training Program", icon: "fa-location-crosshairs", price: 20000, mode: "Offline only · Ballari" },
  { slug: "dgps", title: "DGPS Training Program", icon: "fa-satellite-dish", price: 20000, mode: "Offline only · Ballari" },
  { slug: "project-management", title: "Construction Project Management", icon: "fa-diagram-project", price: 24000, mode: "Offline only · Ballari" },
].map((p) => ({
  id: `program-${p.slug}`,
  title: p.title,
  icon: p.icon,
  price: p.price,
  mrp: 30000,
  course: true,
  label: "Training Program",
  url: `programs.html#${p.slug}`,
  details: p.mode,
  access: "3 months validity",
}));

const CATALOG = [...KITS, ...COURSES, ...PROGRAMS];

const getCartKits = () =>
  readCart()
    .map((id) => CATALOG.find((k) => k.id === id))
    .filter((k) => k && k.price != null);

const totals = (kits) => {
  const total = kits.reduce((sum, k) => sum + k.price, 0);
  const original = kits.reduce((sum, k) => sum + (k.mrp ?? k.price), 0);
  return { total, original, discount: original - total };
};

function cartItemHTML(kit) {
  const label = kit.course ? kit.label || "Recorded Course" : catLabel(kit.cat);
  const url = kit.url || (kit.course ? `courses.html#${kit.id.replace("course-", "")}` : `toolkit.html?kit=${kit.id}`);
  const details = kit.course ? kit.details || "Recorded videos · Kannada &amp; English" : kit.formats.join(" · ");
  return `
    <li class="cart-item">
      <span class="product-card__icon"><i class="fa-solid ${kit.icon}"></i></span>
      <div class="cart-item__info">
        <span class="product-card__cat">${label}</span>
        <h3><a href="${url}">${kit.title}</a></h3>
        <p>${details} · ${kit.access || (kit.course ? "6 months access" : "Lifetime access")}</p>
      </div>
      <div class="cart-item__price">
        <strong>${rupee(kit.price)}</strong>
        ${kit.mrp ? `<del>${rupee(kit.mrp)}</del>` : ""}
      </div>
      <button class="cart-item__remove" data-remove="${kit.id}" aria-label="Remove ${kit.title}">
        <i class="fa-regular fa-trash-can"></i>
      </button>
    </li>`;
}

function renderRecommendations(cartKits) {
  const inCart = new Set(cartKits.map((k) => k.id));
  const cartCats = new Set(cartKits.map((k) => k.cat).filter(Boolean));
  const candidates = KITS.filter((k) => k.price != null && !inCart.has(k.id));
  // Prefer kits from the same categories as the cart
  const picks = [
    ...candidates.filter((k) => cartCats.has(k.cat)),
    ...candidates.filter((k) => !cartCats.has(k.cat)),
  ].slice(0, 3);
  recommendGrid.innerHTML = picks.map(cardHTML).join("");
}

function renderCart() {
  const kits = getCartKits();
  const { total, original, discount } = totals(kits);

  // Drop ids that no longer match a buyable kit so the header count stays accurate
  if (kits.length !== readCart().length) {
    localStorage.setItem(CART_KEY, JSON.stringify(kits.map((k) => k.id)));
    syncCartUI();
  }

  cartItemsCount.textContent = `(${kits.length})`;
  cartList.innerHTML = kits.map(cartItemHTML).join("");
  cartEmpty.hidden = kits.length > 0;
  checkoutGrid.classList.toggle("is-empty", kits.length === 0);

  sumMrp.textContent = rupee(original);
  sumDiscount.textContent = discount > 0 ? `− ${rupee(discount)}` : rupee(0);
  sumTotal.textContent = rupee(total);
  orderTotalBtn.textContent = rupee(total);

  renderRecommendations(kits);
  document.dispatchEvent(new CustomEvent("kits:rendered"));
}

cartList.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-remove]");
  if (!btn) return;
  const cart = readCart().filter((id) => id !== btn.dataset.remove);
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  document.dispatchEvent(new CustomEvent("cart:changed"));
});

// Recommended cards: "Details" opens the kit on the toolkit page
recommendGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-details]");
  if (btn) location.href = `toolkit.html?kit=${btn.dataset.details}`;
});

function showOrderMsg(text, isError = false) {
  orderMsg.hidden = false;
  orderMsg.textContent = text;
  orderMsg.classList.toggle("order-form__msg--error", isError);
}

function setPaying(paying) {
  payBtn.disabled = paying;
  payLabel.textContent = paying ? "Please wait…" : "Pay securely";
}

async function startPayment(kits) {
  const user = await getCurrentUser();
  if (!user) {
    location.href = "login.html?next=cart.html";
    return;
  }
  if (typeof Razorpay === "undefined") {
    showOrderMsg("Payment couldn't load. Check your internet connection and refresh the page.", true);
    return;
  }

  setPaying(true);
  orderMsg.hidden = true;
  // The server prices the order from the database; the browser only sends product ids
  const { data, error } = await sb.functions.invoke("payments", {
    body: { action: "create", items: kits.map((k) => k.id) },
  });
  if (error || !data?.order_id) {
    setPaying(false);
    showOrderMsg(data?.error || "Payment couldn't be started. Please try again.", true);
    return;
  }

  const checkout = new Razorpay({
    key: data.key_id,
    order_id: data.order_id,
    amount: data.amount,
    currency: data.currency,
    name: "Civil CAD Academy",
    description: data.description,
    image: new URL("images/logo.jpg", location.href).href,
    prefill: data.prefill,
    theme: { color: "#ea580c" },
    modal: { ondismiss: () => setPaying(false) },
    handler: async (response) => {
      showOrderMsg("Payment received. Adding your purchases…");
      const { data: result } = await sb.functions.invoke("payments", { body: { action: "verify", ...response } });
      if (!result?.ok) {
        setPaying(false);
        showOrderMsg(
          `We received your payment, but couldn't confirm it yet. It will appear in My Account within a few minutes. ` +
            `If it doesn't, WhatsApp us with payment ID ${response.razorpay_payment_id}.`,
          true
        );
        return;
      }
      localStorage.setItem(CART_KEY, "[]");
      location.href = "account.html?paid=1";
    },
  });
  checkout.on("payment.failed", (res) => {
    showOrderMsg(`Payment failed: ${res.error?.description || "please try again"}. No money was taken for this attempt.`, true);
  });
  checkout.open();
}

orderForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const kits = getCartKits();
  if (kits.length) startPayment(kits);
});

whatsappOrder.addEventListener("click", () => {
  const kits = getCartKits();
  if (!kits.length) return;

  const { total } = totals(kits);
  const message = [
    "Hi Civil CAD Academy, I'd like to order:",
    "",
    ...kits.map((k, i) => `${i + 1}. ${k.title} – ${rupee(k.price)}`),
    "",
    `Total: ${rupee(total)}`,
  ].join("\n");

  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
});

document.addEventListener("cart:changed", renderCart);

renderCart();
