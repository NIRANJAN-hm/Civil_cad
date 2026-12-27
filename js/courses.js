/* Courses page: "View details" opens a pop-up built from the card's hidden content */
const courseDialog = document.getElementById("courseDialog");
const courseDialogBody = document.getElementById("courseDialogBody");

function openCourse(tile) {
  const thumb = tile.querySelector(".course-tile__banner");
  const banner = document.createElement("img");
  banner.className = "course-dialog__banner";
  banner.src = thumb.getAttribute("src").replace("/thumbs/", "/");
  banner.alt = thumb.alt;
  banner.width = 1400;
  banner.height = 574;

  const head = tile.querySelector(".course-tile__head").cloneNode(true);
  head.querySelector("h2").id = "courseDialogTitle";

  const more = tile.querySelector(".course-tile__more").cloneNode(true);
  more.hidden = false;
  more.className = "course-dialog__more";

  const meta = tile.querySelector(".course-tile__meta").cloneNode(true);
  const modules = document.createElement("li");
  modules.innerHTML = '<i class="fa-solid fa-layer-group"></i> ';
  modules.append(`${more.querySelectorAll(".course-tile__topics li").length} modules`);
  meta.append(modules);

  const content = document.createElement("div");
  content.className = "course-dialog__content";
  content.append(head, meta, more);

  courseDialogBody.replaceChildren(banner, content);
  courseDialog.showModal();
  courseDialogBody.scrollTop = 0;
}

document.querySelector(".course-grid")?.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-course-details], .course-tile__media");
  if (trigger) openCourse(trigger.closest(".course-tile"));
});

// Close on backdrop click, or when jumping to the enquiry form
courseDialog?.addEventListener("click", (e) => {
  if (e.target === courseDialog || e.target.closest('a[href^="#"]')) courseDialog.close();
});

// Links like courses.html#autocad (from the homepage) open that course straight away
const linkedTile = location.hash && document.querySelector(`.course-tile#${CSS.escape(location.hash.slice(1))}`);
if (linkedTile) openCourse(linkedTile);
