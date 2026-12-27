/* ==========================================================
   My Account: profile + purchases (with validity & download limit).
   Load after auth.js (uses sb, getCurrentUser, escapeHTML).
   ========================================================== */

const purchaseList = document.getElementById("purchaseList");
const purchaseEmpty = document.getElementById("purchaseEmpty");
const purchaseMsg = document.getElementById("purchaseMsg");
const profileForm = document.getElementById("profileForm");
const profileMsg = document.getElementById("profileMsg");

const DAY_MS = 24 * 60 * 60 * 1000;
const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function showMessage(el, text, isError = false) {
  el.hidden = false;
  el.textContent = text;
  el.classList.toggle("order-form__msg--error", isError);
}

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function purchaseHTML(p) {
  const expires = new Date(p.expires_at).getTime();
  const expired = expires <= Date.now();
  const daysLeft = Math.max(0, Math.ceil((expires - Date.now()) / DAY_MS));
  const downloadsLeft = Math.max(0, p.max_downloads - p.download_count);
  const title = escapeHTML(p.products?.title ?? p.product_id);
  const isKit = (p.products?.type ?? "kit") === "kit";

  const status = expired
    ? '<span class="pill pill--expired">Expired</span>'
    : `<span class="pill pill--active">${daysLeft} day${daysLeft === 1 ? "" : "s"} left</span>`;

  let action;
  if (expired) {
    action = '<button class="btn btn--outline btn--sm" disabled>Access ended</button>';
  } else if (!isKit) {
    action = '<button class="btn btn--outline btn--sm" disabled><i class="fa-solid fa-check"></i> Enrolled</button>';
  } else if (downloadsLeft === 0) {
    action = '<button class="btn btn--outline btn--sm" disabled><i class="fa-solid fa-check"></i> Downloaded</button>';
  } else {
    action = `<button class="btn btn--primary btn--sm" data-download="${escapeHTML(p.id)}"><i class="fa-solid fa-download"></i> Download</button>`;
  }

  const detail = isKit
    ? `${downloadsLeft} of ${p.max_downloads} download left`
    : "We'll WhatsApp you the access details";

  return `
    <li class="purchase${expired ? " purchase--expired" : ""}">
      <span class="product-card__icon"><i class="fa-solid ${isKit ? "fa-file-arrow-down" : "fa-graduation-cap"}"></i></span>
      <div class="purchase__info">
        <h3>${title}</h3>
        <p>Bought ${formatDate(p.purchased_at)} · Valid until ${formatDate(p.expires_at)} · ${detail}</p>
      </div>
      <div class="purchase__actions">${status}${action}</div>
    </li>`;
}

async function loadPurchases() {
  const { data, error } = await sb
    .from("purchases")
    .select("id, product_id, purchased_at, expires_at, download_count, max_downloads, products(title, type)")
    .order("purchased_at", { ascending: false });

  if (error) {
    showMessage(purchaseMsg, "We couldn't load your purchases. Please refresh the page.", true);
    return;
  }
  purchaseList.innerHTML = data.map(purchaseHTML).join("");
  purchaseEmpty.hidden = data.length > 0;
}

async function loadAccount() {
  const user = await getCurrentUser();
  if (!user) return; // auth.js redirects to login

  const { data: profile } = await sb.from("profiles").select("full_name, phone").eq("id", user.id).single();
  const name = profile?.full_name || user.email.split("@")[0];

  document.getElementById("accountGreeting").textContent = `Welcome back, ${name}.`;
  document.getElementById("accountName").textContent = name;
  document.getElementById("accountEmail").textContent = user.email;
  document.getElementById("accountAvatar").textContent = initials(name) || "U";

  profileForm.full_name.value = profile?.full_name ?? "";
  profileForm.phone.value = profile?.phone ?? "";
  profileForm.email.value = user.email;

  const { data: isAdmin } = await sb.rpc("is_admin");
  if (isAdmin && !document.querySelector('.account__nav a[href="admin.html"]')) {
    document
      .querySelector(".account__nav [data-logout]")
      .insertAdjacentHTML("beforebegin", '<a href="admin.html"><i class="fa-solid fa-gauge-high"></i> Admin panel</a>');
  }

  await loadPurchases();

  if (new URLSearchParams(location.search).has("paid")) {
    showMessage(purchaseMsg, "Payment successful. Thank you! Your new purchases are listed above.");
    history.replaceState(null, "", "account.html");
  }
}

purchaseList.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-download]");
  if (!btn) return;

  const ok = confirm(
    "You can download this purchase only once.\n\nMake sure you're on the device where you want to keep the files. Continue?"
  );
  if (!ok) return;

  btn.disabled = true;
  // Server checks ownership, expiry and download limit, then returns a short-lived private link
  const { data, error } = await sb.functions.invoke("get-download-link", { body: { purchase_id: btn.dataset.download } });

  if (error || !data?.url) {
    btn.disabled = false;
    showMessage(purchaseMsg, data?.error || "Download isn't available right now. Please contact us on WhatsApp.", true);
    return;
  }
  location.href = data.url;
  await loadPurchases();
});

profileForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const user = await getCurrentUser();
  const { error } = await sb
    .from("profiles")
    .update({ full_name: profileForm.full_name.value.trim(), phone: profileForm.phone.value.trim() })
    .eq("id", user.id);

  if (error) return showMessage(profileMsg, "Couldn't save your changes. Please try again.", true);
  showMessage(profileMsg, "Profile updated.");
  loadAccount();
});

document.getElementById("changePasswordBtn").addEventListener("click", async () => {
  const user = await getCurrentUser();
  await sb.auth.resetPasswordForEmail(user.email, {
    redirectTo: new URL("reset-password.html", location.href).href,
  });
  showMessage(profileMsg, `We've sent a password reset link to ${user.email}.`);
});

if (sb) loadAccount();
