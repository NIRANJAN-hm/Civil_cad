/* ==========================================================
   Cart page: item list, totals, remove, recommendations and
   WhatsApp order. Load AFTER toolkit.js (KITS, cardHTML) and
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
const recommendGrid = document.getElementById("recommendGrid");

const getCartKits = () =>
  readCart()
    .map((id) => KITS.find((k) => k.id === id))
    .filter((k) => k && k.price != null);

const totals = (kits) => {
  const total = kits.reduce((sum, k) => sum + k.price, 0);
  const original = kits.reduce((sum, k) => sum + (k.mrp ?? k.price), 0);
  return { total, original, discount: original - total };
};

function cartItemHTML(kit) {
  return `
    <li class="cart-item">
      <span class="product-card__icon"><i class="fa-solid ${kit.icon}"></i></span>
      <div class="cart-item__info">
        <span class="product-card__cat">${catLabel(kit.cat)}</span>
        <h3><a href="toolkit.html?kit=${kit.id}">${kit.title}</a></h3>
        <p>${kit.formats.join(" · ")} · Lifetime access</p>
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
  const cartCats = new Set(cartKits.map((k) => k.cat));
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

orderForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const kits = getCartKits();
  if (!kits.length) return;

  const data = new FormData(orderForm);
  const { total } = totals(kits);
  const message = [
    "Hi Civil CAD Academy, I'd like to order these Pro Toolkit kits:",
    "",
    ...kits.map((k, i) => `${i + 1}. ${k.title} – ${rupee(k.price)}`),
    "",
    `Total: ${rupee(total)}`,
    "",
    `Name: ${data.get("name").trim()}`,
    `Email: ${data.get("email").trim()}`,
    `Phone: ${data.get("phone").trim()}`,
  ].join("\n");

  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener");

  orderMsg.hidden = false;
  orderMsg.textContent =
    "Your order is ready in WhatsApp. Send the message and we'll reply with payment details and your download links.";
});

document.addEventListener("cart:changed", renderCart);

renderCart();
