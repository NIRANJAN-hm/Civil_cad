/* ==========================================================
   Programs page: show all / offline / online programs.
   The header menu links here with #offline and #online.
   ========================================================== */

const programCards = [...document.querySelectorAll(".program[data-modes]")];
const filterLinks = document.querySelectorAll("[data-filter-mode]");
const programsStatus = document.getElementById("programsStatus");
const STATUS_TEXT = {
  offline: "Showing programs available offline at our Ballari centre.",
  online: "Showing programs also available as live online classes.",
};

function applyMode(mode) {
  programCards.forEach((card) => {
    card.hidden = mode !== "all" && !card.dataset.modes.split(" ").includes(mode);
  });
  filterLinks.forEach((link) => link.classList.toggle("is-active", link.dataset.filterMode === mode));
  programsStatus.hidden = mode === "all";
  programsStatus.textContent = STATUS_TEXT[mode] || "";
}

function applyHash() {
  const hash = decodeURIComponent(location.hash.slice(1));

  if (hash === "offline" || hash === "online") {
    applyMode(hash);
    document.getElementById("programs").scrollIntoView();
    return;
  }

  // Jumping to a specific program that the current filter hides: show everything again
  const target = hash ? document.getElementById(hash) : null;
  if (target?.hidden || target?.closest(".program")?.hidden) {
    applyMode("all");
    target.scrollIntoView();
  } else if (hash === "programs") {
    applyMode("all");
  }
}

window.addEventListener("hashchange", applyHash);
// Clicking the filter that is already in the URL doesn't fire hashchange
filterLinks.forEach((link) =>
  link.addEventListener("click", () => {
    if (location.hash === link.getAttribute("href")) applyHash();
  })
);
applyHash();
