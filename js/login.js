/* ==========================================================
   Login page: log in, create account, forgot password.
   Load after auth.js (uses sb, getCurrentUser, safeNextPage).
   ========================================================== */

const authNotice = document.getElementById("authNotice");
const authPanels = document.querySelectorAll("[data-panel]");
const authTabs = document.querySelectorAll(".auth__tab");
const loginParams = new URLSearchParams(location.search);
const nextPage = safeNextPage(loginParams.get("next"));

function showNotice(text, type = "error") {
  authNotice.hidden = false;
  authNotice.textContent = text;
  authNotice.className = `auth__notice auth__notice--${type}`;
}

function showPanel(name) {
  authPanels.forEach((panel) => {
    panel.hidden = panel.dataset.panel !== name;
  });
  authTabs.forEach((tab) => {
    const active = tab.dataset.tab === name;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  authNotice.hidden = true;
}

function setBusy(form, busy) {
  const button = form.querySelector("[type=submit]");
  button.disabled = busy;
  button.classList.toggle("is-loading", busy);
}

function friendlyError(error) {
  const msg = error?.message || "";
  if (/invalid login credentials/i.test(msg)) return "Incorrect email or password.";
  if (/email not confirmed/i.test(msg)) return "Please confirm your email first. Check your inbox for the confirmation link.";
  if (/already registered/i.test(msg)) return "An account with this email already exists. Try logging in instead.";
  if (/rate limit/i.test(msg)) return "Too many attempts. Please wait a minute and try again.";
  return msg || "Something went wrong. Please try again.";
}

document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-tab]");
  if (!trigger) return;
  e.preventDefault();
  showPanel(trigger.dataset.tab);
});

if (loginParams.get("tab") === "signup") showPanel("signup");

if (!sb) {
  showNotice("Login isn't connected yet. Add your Supabase project details in js/config.js.", "info");
  document.querySelectorAll(".auth__form [type=submit]").forEach((button) => {
    button.disabled = true;
  });
} else {
  getCurrentUser().then((user) => {
    if (user) location.replace(nextPage);
  });
}

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  setBusy(form, true);
  const { error } = await sb.auth.signInWithPassword({
    email: form.email.value.trim(),
    password: form.password.value,
  });
  setBusy(form, false);
  if (error) return showNotice(friendlyError(error));
  location.href = nextPage;
});

document.getElementById("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  setBusy(form, true);
  const { data, error } = await sb.auth.signUp({
    email: form.email.value.trim(),
    password: form.password.value,
    options: {
      data: { full_name: form.full_name.value.trim(), phone: form.phone.value.trim() },
      emailRedirectTo: new URL("account.html", location.href).href,
    },
  });
  setBusy(form, false);
  if (error) return showNotice(friendlyError(error));
  if (data.session) {
    location.href = nextPage;
    return;
  }
  form.reset();
  showPanel("login");
  showNotice("Account created! Check your email and click the confirmation link, then log in.", "success");
});

document.getElementById("forgotForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  setBusy(form, true);
  await sb.auth.resetPasswordForEmail(form.email.value.trim(), {
    redirectTo: new URL("reset-password.html", location.href).href,
  });
  setBusy(form, false);
  // Same message either way so the form can't be used to check which emails have accounts
  showNotice("If an account exists for that email, we've sent a password reset link.", "success");
});
