/* ==========================================================
   Admin panel.
   Reads data through admin-only RLS policies; every change goes
   through admin_* SQL functions (supabase/schema.sql) that re-check
   admin rights on the server and record the action in admin_log.
   Load after auth.js (uses sb, getCurrentUser, escapeHTML).
   ========================================================== */

const h = escapeHTML;
const $ = (id) => document.getElementById(id);
const DAY_MS = 24 * 60 * 60 * 1000;
const ROW_LIMIT = 1000;

const TITLES = {
  dashboard: "Dashboard",
  orders: "Orders",
  customers: "Customers",
  purchases: "Purchases & access",
  products: "Products",
  downloads: "Download log",
  activity: "Admin activity",
};

const state = {
  stats: null,
  profiles: new Map(),
  products: new Map(),
  orders: [],
  purchases: [],
  downloads: [],
  activity: [],
  openCustomer: null,
};

/* ---------- formatting ---------- */
const rupee = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "–";
const fmtDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "–";
const shortId = (id) => String(id ?? "").slice(0, 8);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function groupBy(list, key) {
  const map = new Map();
  list.forEach((item) => map.set(item[key], [...(map.get(item[key]) || []), item]));
  return map;
}

let toastTimer;
function toast(message, isError = false) {
  const el = $("adminToast");
  el.textContent = message;
  el.classList.toggle("admin-toast--error", isError);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 4500);
}

/* ---------- data ---------- */
async function selectAll(table, columns, orderBy, ascending = false) {
  const { data, error } = await sb.from(table).select(columns).order(orderBy, { ascending }).limit(ROW_LIMIT);
  if (error) throw error;
  return data;
}

async function loadAll() {
  const [stats, profiles, products, orders, purchases, downloads, activity] = await Promise.all([
    sb.rpc("admin_stats").then(({ data, error }) => {
      if (error) throw error;
      return data;
    }),
    selectAll("profiles", "id, full_name, email, phone, created_at", "created_at"),
    selectAll("products", "*", "id", true),
    selectAll("orders", "*", "created_at"),
    selectAll("purchases", "*", "purchased_at"),
    selectAll("download_log", "*", "created_at"),
    selectAll("admin_log", "*", "created_at"),
  ]);

  state.stats = stats;
  state.profiles = new Map(profiles.map((p) => [p.id, p]));
  state.products = new Map(products.map((p) => [p.id, p]));
  Object.assign(state, { orders, purchases, downloads, activity });
}

async function refresh() {
  const btn = $("adminRefresh");
  btn.disabled = true;
  try {
    await loadAll();
    renderAll();
  } catch (err) {
    toast(`Couldn't load data: ${err.message || "please try again."}`, true);
  } finally {
    btn.disabled = false;
  }
}

// Runs an admin_* function; returns true on success
async function runAction(name, args, successMessage) {
  const { error } = await sb.rpc(name, args);
  if (error) {
    toast(error.message || "Something went wrong. Please try again.", true);
    return false;
  }
  toast(successMessage);
  await refresh();
  return true;
}

/* ---------- shared bits ---------- */
const customer = (id) => state.profiles.get(id) || { id, full_name: "Deleted user", email: "", phone: "" };
const customerName = (id) => {
  const c = customer(id);
  return c.full_name || c.email || "No name";
};
const productTitle = (id) => state.products.get(id)?.title || id || "–";

function customerCell(id) {
  const c = customer(id);
  const contact = [c.email, c.phone].filter(Boolean).map(h).join(" · ");
  return `<strong>${h(customerName(id))}</strong><small>${contact || "–"}</small>`;
}

function purchaseStatus(p) {
  if (new Date(p.expires_at).getTime() <= Date.now()) return { key: "expired", html: '<span class="pill pill--expired">Expired</span>' };
  if (p.download_count >= p.max_downloads) return { key: "used", html: '<span class="pill pill--muted">Downloaded</span>' };
  return { key: "active", html: '<span class="pill pill--active">Active</span>' };
}

const ORDER_STATUS = {
  paid: ["pill--active", "Paid"],
  created: ["pill--warn", "Pending"],
  failed: ["pill--expired", "Failed"],
  refunded: ["pill--muted", "Refunded"],
};
function orderPill(status) {
  const [cls, label] = ORDER_STATUS[status] || ["pill--muted", status];
  return `<span class="pill ${cls}">${h(label)}</span>`;
}

function tableHTML(head, rows, emptyText) {
  const body = rows.length ? rows.join("") : `<tr class="admin-empty"><td colspan="${head.length}">${emptyText}</td></tr>`;
  return `<thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${body}</tbody>`;
}

const searchValue = (id) => $(id).value.trim().toLowerCase();
const matches = (query, ...fields) => !query || fields.some((f) => String(f ?? "").toLowerCase().includes(query));

const actionBtn = (action, id, icon, label, danger = false) =>
  `<button type="button" class="admin-btn${danger ? " admin-btn--danger" : ""}" data-action="${action}" data-id="${h(id)}"><i class="fa-solid ${icon}"></i> ${label}</button>`;

/* ---------- dashboard ---------- */
function renderDashboard() {
  const s = state.stats || {};
  const products = [...state.products.values()];
  const missingFiles = products.filter((p) => p.active && !p.file_path).length;

  const stat = (icon, label, value, note = "") =>
    `<div class="admin-stat"><span><i class="fa-solid ${icon}"></i> ${label}</span><strong>${h(value)}</strong>${note ? `<small>${note}</small>` : ""}</div>`;

  $("statsGrid").innerHTML = [
    stat("fa-indian-rupee-sign", "Revenue today", rupee(s.revenue_today), `${plural(s.orders_today ?? 0, "order")} today`),
    stat("fa-calendar-days", "This month", rupee(s.revenue_month)),
    stat("fa-sack-dollar", "Total revenue", rupee(s.revenue_total), plural(s.orders_paid ?? 0, "paid order")),
    stat("fa-users", "Customers", s.customers ?? 0, `+${s.customers_month ?? 0} this month`),
    stat("fa-key", "Active access", s.active_purchases ?? 0, "purchases within validity"),
    stat("fa-download", "Downloads today", s.downloads_today ?? 0),
    stat("fa-rotate-left", "Refunds", s.refunds ?? 0),
    stat(
      "fa-box-open",
      "Active products",
      products.filter((p) => p.active).length,
      missingFiles ? `<span class="admin-warn">${plural(missingFiles, "product")} without a file</span>` : "all have files"
    ),
  ].join("");

  const days = s.sales_14d || [];
  const max = Math.max(1, ...days.map((d) => d.revenue));
  $("salesChart").innerHTML = days.length
    ? days
        .map((d) => {
          const label = new Date(`${d.day}T00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
          const height = d.revenue ? Math.max(4, (d.revenue / max) * 100) : 2;
          return `<div class="admin-chart__bar" title="${h(label)}: ${rupee(d.revenue)}, ${plural(d.orders, "order")}">
              <div class="admin-chart__track"><span style="height:${height}%"></span></div>
              <small>${h(label)}</small>
            </div>`;
        })
        .join("")
    : '<p class="admin-muted">No sales yet.</p>';

  const top = s.top_products || [];
  $("topProducts").innerHTML = tableHTML(
    ["Product", "Sold", "Revenue"],
    top.map((t) => `<tr><td>${h(t.title)}</td><td>${t.sold}</td><td>${rupee(t.revenue)}</td></tr>`),
    "No sales yet."
  );

  $("recentOrders").innerHTML = tableHTML(ORDER_HEAD, state.orders.slice(0, 8).map(orderRow), "No orders yet.");
}

/* ---------- orders ---------- */
const ORDER_HEAD = ["Date", "Order", "Customer", "Items", "Amount", "Status", ""];

const orderItems = (orderId) => state.purchases.filter((p) => p.order_id === orderId).map((p) => productTitle(p.product_id));

function orderRow(o) {
  const items = orderItems(o.id);
  return `<tr>
    <td>${fmtDateTime(o.created_at)}</td>
    <td><strong>#${h(shortId(o.id))}</strong><small>${h(o.razorpay_payment_id || o.razorpay_order_id || "–")}</small></td>
    <td>${customerCell(o.user_id)}</td>
    <td class="admin-table__wrap">${items.length ? h(items.join(", ")) : "–"}</td>
    <td><strong>${rupee(o.amount_inr)}</strong></td>
    <td>${orderPill(o.status)}</td>
    <td class="admin-table__actions">${o.status === "paid" ? actionBtn("refund", o.id, "fa-rotate-left", "Refund", true) : ""}</td>
  </tr>`;
}

function renderOrders() {
  const query = searchValue("ordersSearch");
  const status = $("ordersStatus").value;
  const rows = state.orders.filter((o) => {
    if (status && o.status !== status) return false;
    const c = customer(o.user_id);
    return matches(query, o.id, o.razorpay_order_id, o.razorpay_payment_id, c.full_name, c.email, c.phone);
  });
  $("ordersTable").innerHTML = tableHTML(ORDER_HEAD, rows.map(orderRow), "No orders found.");
}

/* ---------- customers ---------- */
function spentByCustomer() {
  const spent = new Map();
  state.orders
    .filter((o) => o.status === "paid")
    .forEach((o) => spent.set(o.user_id, (spent.get(o.user_id) || 0) + o.amount_inr));
  return spent;
}

function renderCustomers() {
  const query = searchValue("customersSearch");
  const purchasesByUser = groupBy(state.purchases, "user_id");
  const spent = spentByCustomer();

  const rows = [...state.profiles.values()]
    .filter((c) => matches(query, c.full_name, c.email, c.phone))
    .map(
      (c) => `<tr>
        <td>${customerCell(c.id)}</td>
        <td>${fmtDate(c.created_at)}</td>
        <td>${(purchasesByUser.get(c.id) || []).length}</td>
        <td>${rupee(spent.get(c.id))}</td>
        <td class="admin-table__actions">
          ${actionBtn("view-customer", c.id, "fa-eye", "View")}
          ${actionBtn("open-grant", c.id, "fa-gift", "Give access")}
        </td>
      </tr>`
    );
  $("customersTable").innerHTML = tableHTML(["Customer", "Joined", "Purchases", "Spent", ""], rows, "No customers found.");
}

function whatsappLink(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`;
  return digits ? `<a href="https://wa.me/${digits}" target="_blank" rel="noopener">${h(phone)}</a>` : "–";
}

function renderCustomerDialog() {
  const id = state.openCustomer;
  const c = customer(id);
  const purchases = state.purchases.filter((p) => p.user_id === id);
  const orders = state.orders.filter((o) => o.user_id === id);

  $("customerDialogTitle").textContent = customerName(id);
  $("customerDialogBody").innerHTML = `
    <dl class="admin-details">
      <div><dt>Email</dt><dd>${h(c.email || "–")}</dd></div>
      <div><dt>WhatsApp</dt><dd>${whatsappLink(c.phone)}</dd></div>
      <div><dt>Joined</dt><dd>${fmtDate(c.created_at)}</dd></div>
      <div><dt>Total spent</dt><dd>${rupee(spentByCustomer().get(id))}</dd></div>
    </dl>
    <div class="admin-card__head">
      <h3>Purchases (${purchases.length})</h3>
      ${actionBtn("open-grant", id, "fa-gift", "Give access")}
    </div>
    <div class="admin-table-wrap">
      <table class="admin-table">${tableHTML(PURCHASE_HEAD.slice(1), purchases.map((p) => purchaseRow(p, false)), "No purchases yet.")}</table>
    </div>
    <h3 class="admin-dialog__subtitle">Orders (${orders.length})</h3>
    <div class="admin-table-wrap">
      <table class="admin-table">${tableHTML(ORDER_HEAD, orders.map(orderRow), "No orders yet.")}</table>
    </div>`;
}

/* ---------- purchases ---------- */
const PURCHASE_HEAD = ["Customer", "Product", "Bought", "Access until", "Downloads", "Status", ""];

function purchaseRow(p, withCustomer = true) {
  const status = purchaseStatus(p);
  const daysLeft = Math.ceil((new Date(p.expires_at).getTime() - Date.now()) / DAY_MS);
  const actions = [
    p.download_count > 0 ? actionBtn("reset", p.id, "fa-rotate", "Reset download") : "",
    actionBtn("extend", p.id, "fa-calendar-plus", "Extend"),
    status.key !== "expired" ? actionBtn("revoke", p.id, "fa-ban", "End access", true) : "",
  ].join("");

  return `<tr>
    ${withCustomer ? `<td>${customerCell(p.user_id)}</td>` : ""}
    <td><strong>${h(productTitle(p.product_id))}</strong><small>${p.source === "grant" ? "Free (given by admin)" : rupee(p.price_inr)}</small></td>
    <td>${fmtDate(p.purchased_at)}</td>
    <td>${fmtDate(p.expires_at)}<small>${daysLeft > 0 ? `${plural(daysLeft, "day")} left` : "Ended"}</small></td>
    <td>${p.download_count} / ${p.max_downloads}</td>
    <td>${status.html}</td>
    <td class="admin-table__actions">${actions}</td>
  </tr>`;
}

function renderPurchases() {
  const query = searchValue("purchasesSearch");
  const filter = $("purchasesFilter").value;
  const rows = state.purchases.filter((p) => {
    if (filter === "grant" && p.source !== "grant") return false;
    if (filter && filter !== "grant" && purchaseStatus(p).key !== filter) return false;
    const c = customer(p.user_id);
    return matches(query, c.full_name, c.email, c.phone, productTitle(p.product_id), p.product_id);
  });
  $("purchasesTable").innerHTML = tableHTML(PURCHASE_HEAD, rows.map((p) => purchaseRow(p)), "No purchases found.");
}

/* ---------- products ---------- */
function renderProducts() {
  const query = searchValue("productsSearch");
  const sold = groupBy(state.purchases.filter((p) => p.source === "paid"), "product_id");

  const rows = [...state.products.values()]
    .filter((p) => matches(query, p.id, p.title))
    .map(
      (p) => `<tr>
        <td><strong>${h(p.title)}</strong><small>${h(p.id)} · ${h(p.type)}</small></td>
        <td>${rupee(p.price_inr)}</td>
        <td>${plural(p.validity_days, "day")}</td>
        <td>${p.max_downloads}</td>
        <td>${p.file_path ? `<code>${h(p.file_path)}</code>` : '<span class="pill pill--warn">No file</span>'}</td>
        <td>${(sold.get(p.id) || []).length}</td>
        <td>${p.active ? '<span class="pill pill--active">Active</span>' : '<span class="pill pill--muted">Hidden</span>'}</td>
        <td class="admin-table__actions">${actionBtn("edit-product", p.id, "fa-pen", "Edit")}</td>
      </tr>`
    );
  $("productsTable").innerHTML = tableHTML(
    ["Product", "Price", "Access", "Downloads", "File", "Sold", "Status", ""],
    rows,
    "No products found."
  );
}

function openProduct(id) {
  const p = id ? state.products.get(id) : null;
  const f = $("productForm").elements;

  $("productDialogTitle").textContent = p ? "Edit product" : "Add product";
  f.product_id.value = p?.id ?? "";
  f.product_id.readOnly = Boolean(p);
  f.title.value = p?.title ?? "";
  f.type.value = p?.type ?? "kit";
  f.price_inr.value = p?.price_inr ?? 500;
  f.validity_days.value = p?.validity_days ?? 90;
  f.max_downloads.value = p?.max_downloads ?? 1;
  f.file_path.value = p?.file_path ?? "";
  f.active.checked = p ? p.active : true;
  $("productDialog").showModal();
}

/* ---------- downloads ---------- */
function deviceLabel(ua = "") {
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iPhone/iPad" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "Other";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return browser ? `${os} · ${browser}` : os;
}

function renderDownloads() {
  const query = searchValue("downloadsSearch");
  const purchaseById = new Map(state.purchases.map((p) => [p.id, p]));

  const rows = state.downloads
    .filter((d) => {
      const c = customer(d.user_id);
      const product = purchaseById.get(d.purchase_id)?.product_id;
      return matches(query, c.full_name, c.email, c.phone, productTitle(product), d.ip);
    })
    .map((d) => {
      const product = purchaseById.get(d.purchase_id)?.product_id;
      return `<tr>
        <td>${fmtDateTime(d.created_at)}</td>
        <td>${customerCell(d.user_id)}</td>
        <td>${h(productTitle(product))}</td>
        <td><code>${h(d.ip || "–")}</code></td>
        <td title="${h(d.user_agent || "")}">${h(deviceLabel(d.user_agent || ""))}</td>
      </tr>`;
    });
  $("downloadsTable").innerHTML = tableHTML(["When", "Customer", "Product", "IP address", "Device"], rows, "No downloads yet.");
}

/* ---------- activity ---------- */
const ACTION_LABELS = {
  refund_order: "Refunded order",
  reset_download: "Reset download",
  extend: "Extended access",
  revoke: "Ended access",
  grant_purchase: "Gave free access",
  save_product: "Saved product",
};

function activityDetails(a) {
  const d = a.details || {};
  if (a.action === "save_product") return `${productTitle(d.product_id)} · ${rupee(d.price_inr)} · ${d.active ? "active" : "hidden"}`;
  if (a.action === "grant_purchase") return `${customerName(d.user_id)} · ${productTitle(d.product_id)}${d.days ? ` · ${plural(d.days, "day")}` : ""}`;
  if (d.purchase_id) {
    const p = state.purchases.find((x) => x.id === d.purchase_id);
    const extra = d.days ? ` · +${plural(d.days, "day")}` : "";
    return p ? `${customerName(p.user_id)} · ${productTitle(p.product_id)}${extra}` : `Purchase #${shortId(d.purchase_id)}${extra}`;
  }
  if (d.order_id) return `Order #${shortId(d.order_id)}`;
  return "";
}

function renderActivity() {
  const rows = state.activity.map(
    (a) => `<tr>
      <td>${fmtDateTime(a.created_at)}</td>
      <td>${h(customerName(a.admin_id))}</td>
      <td>${h(ACTION_LABELS[a.action] || a.action)}</td>
      <td class="admin-table__wrap">${h(activityDetails(a))}</td>
    </tr>`
  );
  $("activityTable").innerHTML = tableHTML(["When", "Admin", "Action", "Details"], rows, "No admin actions yet.");
}

function renderAll() {
  renderDashboard();
  renderOrders();
  renderCustomers();
  renderPurchases();
  renderProducts();
  renderDownloads();
  renderActivity();
  if ($("customerDialog").open) renderCustomerDialog();
}

/* ---------- grant free access ---------- */
function openGrant(userId = "") {
  const f = $("grantForm").elements;
  const customers = [...state.profiles.values()].sort((a, b) => customerName(a.id).localeCompare(customerName(b.id)));

  f.user_id.innerHTML =
    '<option value="">Select a customer</option>' +
    customers.map((c) => `<option value="${h(c.id)}">${h(customerName(c.id))} – ${h(c.email || c.phone || "")}</option>`).join("");
  f.user_id.value = userId || "";
  f.product_id.innerHTML =
    '<option value="">Select a product</option>' +
    [...state.products.values()]
      .filter((p) => p.active)
      .map((p) => `<option value="${h(p.id)}">${h(p.title)} (${plural(p.validity_days, "day")})</option>`)
      .join("");
  f.days.value = "";
  $("grantDialog").showModal();
}

/* ---------- CSV export ---------- */
function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // stops spreadsheet formula injection
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCSV(filename, rows) {
  const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCSV(kind) {
  const stamp = new Date().toISOString().slice(0, 10);

  if (kind === "orders") {
    downloadCSV(`orders-${stamp}.csv`, [
      ["Date", "Order ID", "Razorpay payment ID", "Customer", "Email", "Phone", "Items", "Amount (INR)", "Status"],
      ...state.orders.map((o) => {
        const c = customer(o.user_id);
        return [fmtDateTime(o.created_at), o.id, o.razorpay_payment_id, c.full_name, c.email, c.phone, orderItems(o.id).join("; "), o.amount_inr, o.status];
      }),
    ]);
  } else if (kind === "customers") {
    const purchasesByUser = groupBy(state.purchases, "user_id");
    const spent = spentByCustomer();
    downloadCSV(`customers-${stamp}.csv`, [
      ["Name", "Email", "Phone", "Joined", "Purchases", "Spent (INR)"],
      ...[...state.profiles.values()].map((c) => [
        c.full_name, c.email, c.phone, fmtDate(c.created_at), (purchasesByUser.get(c.id) || []).length, spent.get(c.id) || 0,
      ]),
    ]);
  } else if (kind === "purchases") {
    downloadCSV(`purchases-${stamp}.csv`, [
      ["Customer", "Email", "Product", "Type", "Price (INR)", "Bought", "Access until", "Downloads used", "Downloads allowed", "Status"],
      ...state.purchases.map((p) => {
        const c = customer(p.user_id);
        return [
          c.full_name, c.email, productTitle(p.product_id), p.source === "grant" ? "Free" : "Paid", p.price_inr,
          fmtDate(p.purchased_at), fmtDate(p.expires_at), p.download_count, p.max_downloads, purchaseStatus(p).key,
        ];
      }),
    ]);
  }
}

/* ---------- navigation ---------- */
function setNav(open) {
  $("admin").classList.toggle("is-nav-open", open);
  $("adminMenu").setAttribute("aria-expanded", String(open));
}

function showTab(name) {
  if (!TITLES[name]) name = "dashboard";
  document.querySelectorAll("[data-panel]").forEach((panel) => (panel.hidden = panel.dataset.panel !== name));
  document.querySelectorAll("[data-tab]").forEach((btn) => btn.classList.toggle("is-active", btn.dataset.tab === name));
  $("adminTitle").textContent = TITLES[name];
  history.replaceState(null, "", `#${name}`);
  setNav(false);
}

/* ---------- events ---------- */
async function handleAction(btn) {
  const id = btn.dataset.id;

  switch (btn.dataset.action) {
    case "refund":
      if (
        confirm(
          "Mark this order as refunded?\n\nThe customer will lose access to everything in this order. Remember to send the money back from your Razorpay dashboard."
        )
      ) {
        await runAction("admin_refund_order", { p_order_id: id }, "Order marked as refunded.");
      }
      break;

    case "reset":
      if (confirm("Give this customer their download back?")) {
        await runAction("admin_purchase_action", { p_purchase_id: id, p_action: "reset_download" }, "Download reset.");
      }
      break;

    case "extend": {
      const p = state.purchases.find((x) => x.id === id);
      const f = $("extendForm").elements;
      f.purchase_id.value = id;
      f.days.value = 30;
      $("extendInfo").textContent = p
        ? `${customerName(p.user_id)} · ${productTitle(p.product_id)} · currently until ${fmtDate(p.expires_at)}`
        : "";
      $("extendDialog").showModal();
      break;
    }

    case "revoke":
      if (confirm("End this customer's access now? They won't be able to download it any more.")) {
        await runAction("admin_purchase_action", { p_purchase_id: id, p_action: "revoke" }, "Access ended.");
      }
      break;

    case "open-grant":
      openGrant(id);
      break;

    case "new-product":
      openProduct();
      break;

    case "edit-product":
      openProduct(id);
      break;

    case "view-customer":
      state.openCustomer = id;
      renderCustomerDialog();
      $("customerDialog").showModal();
      break;
  }
}

document.addEventListener("click", async (e) => {
  const tab = e.target.closest("[data-tab], [data-goto]");
  if (tab) return showTab(tab.dataset.tab || tab.dataset.goto);

  const close = e.target.closest("[data-close]");
  if (close) return close.closest("dialog").close();

  const exportBtn = e.target.closest("[data-export]");
  if (exportBtn) return exportCSV(exportBtn.dataset.export);

  const btn = e.target.closest("[data-action]");
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  try {
    await handleAction(btn);
  } finally {
    btn.disabled = false;
  }
});

$("productForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const saved = await runAction(
    "admin_save_product",
    {
      p_id: f.product_id.value.trim(),
      p_title: f.title.value.trim(),
      p_type: f.type.value,
      p_price_inr: Number(f.price_inr.value),
      p_validity_days: Number(f.validity_days.value),
      p_max_downloads: Number(f.max_downloads.value),
      p_file_path: f.file_path.value.trim(),
      p_active: f.active.checked,
    },
    "Product saved."
  );
  if (saved) $("productDialog").close();
});

$("grantForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const given = await runAction(
    "admin_grant_purchase",
    { p_user_id: f.user_id.value, p_product_id: f.product_id.value, p_days: f.days.value ? Number(f.days.value) : null },
    "Free access given."
  );
  if (given) $("grantDialog").close();
});

$("extendForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const days = Number(f.days.value);
  const extended = await runAction(
    "admin_purchase_action",
    { p_purchase_id: f.purchase_id.value, p_action: "extend", p_days: days },
    `Access extended by ${plural(days, "day")}.`
  );
  if (extended) $("extendDialog").close();
});

$("extendForm").addEventListener("click", (e) => {
  const chip = e.target.closest("[data-days]");
  if (chip) e.currentTarget.elements.days.value = chip.dataset.days;
});

[
  ["ordersSearch", renderOrders],
  ["ordersStatus", renderOrders],
  ["customersSearch", renderCustomers],
  ["purchasesSearch", renderPurchases],
  ["purchasesFilter", renderPurchases],
  ["productsSearch", renderProducts],
  ["downloadsSearch", renderDownloads],
].forEach(([id, render]) => $(id).addEventListener("input", render));

$("adminRefresh").addEventListener("click", refresh);
$("adminMenu").addEventListener("click", () => setNav(!$("admin").classList.contains("is-nav-open")));
$("adminOverlay").addEventListener("click", () => setNav(false));

/* ---------- start ---------- */
function showDenied(text) {
  $("adminLoading").hidden = true;
  if (text) $("adminDeniedText").textContent = text;
  $("adminDenied").hidden = false;
}

async function initAdmin() {
  if (!sb) return showDenied("Login isn't connected yet. Add your Supabase details in js/config.js first.");

  const user = await getCurrentUser();
  if (!user) return; // auth.js sends logged-out visitors to the login page

  // Hides the panel from non-admins; the database enforces the real permissions
  const { data: isAdmin, error } = await sb.rpc("is_admin");
  if (error || !isAdmin) return showDenied();

  $("adminLoading").hidden = true;
  $("admin").hidden = false;
  $("adminWho").textContent = user.email;
  showTab(location.hash.slice(1));
  await refresh();
}

initAdmin();
