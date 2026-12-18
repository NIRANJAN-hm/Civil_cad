/* ==========================================================
   Login state shared by every page.
   Load order: Supabase CDN -> js/config.js -> js/auth.js -> js/main.js
   ========================================================== */

const authEnabled = SUPABASE_URL.startsWith("https://") && typeof supabase !== "undefined";
const sb = authEnabled ? supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

async function getCurrentUser() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

// Header "Log in" links become "My Account" + "Log out" when signed in
function renderAuthLinks(user) {
  document.querySelectorAll("[data-logout-extra]").forEach((el) => el.remove());

  document.querySelectorAll("[data-auth-link]").forEach((link) => {
    if (!user) {
      link.href = "login.html";
      link.textContent = "Log in";
      return;
    }

    link.href = "account.html";
    link.innerHTML = '<i class="fa-regular fa-user"></i> <span class="auth-link__text">My Account</span>';

    const logout = document.createElement("button");
    logout.type = "button";
    logout.dataset.logout = "";
    logout.dataset.logoutExtra = "";
    if (link.closest(".header__actions")) {
      logout.className = "icon-btn header__logout";
      logout.setAttribute("aria-label", "Log out");
      logout.title = "Log out";
      logout.innerHTML = '<i class="fa-solid fa-arrow-right-from-bracket"></i>';
    } else {
      logout.className = "btn btn--text";
      logout.innerHTML = '<i class="fa-solid fa-arrow-right-from-bracket"></i> Log out';
    }
    link.after(logout);
  });
}

async function signOut() {
  if (sb) await sb.auth.signOut();
  location.href = "index.html";
}

// Only allow redirects to our own pages (prevents open-redirect abuse via ?next=)
function safeNextPage(value, fallback = "account.html") {
  return /^[a-z0-9-]+\.html$/.test(value || "") ? value : fallback;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-logout]")) return;
  e.preventDefault();
  signOut();
});

if (sb) {
  sb.auth.onAuthStateChange((_event, session) => renderAuthLinks(session?.user ?? null));
}

getCurrentUser().then((user) => {
  renderAuthLinks(user);

  // <body data-require-auth> pages send logged-out visitors to login
  if (!user && document.body.hasAttribute("data-require-auth")) {
    const page = location.pathname.split("/").pop();
    location.replace(`login.html?next=${encodeURIComponent(page)}`);
  }
});
