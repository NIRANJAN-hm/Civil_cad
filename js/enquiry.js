/* ==========================================================
   Enquiry / booking forms that open a pre-filled WhatsApp message.
   <form data-enquiry="Intro line" data-success="Shown after send">
   Fields with data-label="Name" are added to the message.
   [data-batch-select] gets upcoming batch dates; [data-book="id"]
   buttons pre-select that option in [data-book-select].
   Load AFTER main.js (uses WHATSAPP_NUMBER).
   ========================================================== */

// Batches start on the 1st and 15th of every month
function upcomingBatches(count) {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  let day = now.getDate() < 15 ? 15 : 1;
  if (day === 1) month += 1;

  const dates = [];
  while (dates.length < count) {
    dates.push(new Date(year, month, day));
    if (day === 15) {
      day = 1;
      month += 1;
    } else {
      day = 15;
    }
  }
  return dates;
}

document.querySelectorAll("[data-batch-select]").forEach((select) => {
  select.innerHTML = [
    ...upcomingBatches(4).map((d) => {
      const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
      return `<option value="${label}">${label}</option>`;
    }),
    `<option value="Not sure yet">Not sure yet</option>`,
  ].join("");
});

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-book]");
  const select = document.querySelector("[data-book-select]");
  if (btn && select) select.value = btn.dataset.book;
});

document.querySelectorAll("form[data-enquiry]").forEach((form) => {
  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const lines = [form.dataset.enquiry, ""];
    form.querySelectorAll("[data-label]").forEach((field) => {
      const value = field.tagName === "SELECT" ? field.selectedOptions[0]?.text : field.value.trim();
      if (value) lines.push(`${field.dataset.label}: ${value}`);
    });

    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");

    const msg = form.querySelector(".order-form__msg");
    if (msg) {
      msg.hidden = false;
      msg.textContent = form.dataset.success;
    }
  });
});
