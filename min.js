const opportunityForm = document.getElementById("opportunity-form");
const formHeading = document.getElementById("form-heading");
const saveButton = document.getElementById("save-button");
const cancelEditButton = document.getElementById("cancel-edit-button");

const titleInput = document.getElementById("opportunity-title");
const organisationInput = document.getElementById("organisation");
const typeInput = document.getElementById("opportunity-type");
const deadlineInput = document.getElementById("application-deadline");
const urlInput = document.getElementById("application-url");
const statusInput = document.getElementById("application-status");
const notesInput = document.getElementById("opportunity-notes");

const searchInput = document.getElementById("opportunity-search");
const typeFilter = document.getElementById("type-filter");
const statusFilter = document.getElementById("status-filter");

const table = document.getElementById("opportunities-table");
const tableBody = document.getElementById("opportunities-table-body");
const tableWrapper = document.querySelector(".table-wrapper");
const opportunityCards = document.getElementById("opportunities-cards");
const emptyState = document.getElementById("empty-state");
const pagination = document.getElementById("pagination");
const paginationSummary = document.getElementById("pagination-summary");
const previousPageButton = document.getElementById("previous-page");
const currentPageLabel = document.getElementById("current-page");
const nextPageButton = document.getElementById("next-page");

const totalOpportunities = document.getElementById("total-opportunities");
const appliedOpportunities = document.getElementById("applied-opportunities");
const pendingOpportunities = document.getElementById("pending-opportunities");
const upcomingDeadlines = document.getElementById("upcoming-deadlines");
const installButton = document.getElementById("install-button");
const installHelp = document.getElementById("install-help");
const installHelpInstructions = document.getElementById(
  "install-help-instructions",
);
const closeInstallHelpButton = document.getElementById("close-install-help");
const opportunitiesNavButton = document.getElementById(
  "opportunities-nav-button",
);
const updateAvailableDialog = document.getElementById("update-available");
const updateNowButton = document.getElementById("update-now");
const updateLaterButton = document.getElementById("update-later");

let deferredInstallPrompt = null;
let serviceWorkerRegistration = null;
let updatePromptDeferred = false;
let hadServiceWorkerController = false;
let isReloadingForServiceWorkerUpdate = false;

const opportunityTypes = [
  "Job",
  "Internship",
  "Scholarship",
  "Fellowship",
  "Other",
];
const pageSize = 10;
const categoryIcons = {
  Scholarship: "award",
  Job: "briefcase",
  Internship: "building",
  Fellowship: "star",
  Other: "layers",
};
let currentPage = 1;

const opportunityStatuses = [
  "Interested",
  "In Progress",
  "Applied",
  "Accepted",
  "Rejected",
];

const storageKey = "careerTrackOpportunities";
let opportunities = [];
let editingOpportunityId = null;

function createUniqueId() {
  let id;

  do {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      id = window.crypto.randomUUID();
    } else {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    }
  } while (opportunities.some((opportunity) => opportunity.id === id));

  return id;
}

function isHttpOrHttpsUrl(value) {
  try {
    const parsedUrl = new URL(value);
    return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeApplicationUrl(value) {
  value = value.trim();

  if (!value) {
    return "";
  }

  if (/\s|\\/.test(value) || value.startsWith("/")) {
    return null;
  }

  const hasProtocol = /^[a-z][a-z\d+.-]*:/i.test(value);

  const candidate = hasProtocol ? value : `https://${value}`;

  if (!/^https?:\/\/[^/]/i.test(candidate)) {
    return null;
  }

  try {
    const url = new URL(candidate);

    if (
      !isHttpOrHttpsUrl(url.href) ||
      !url.hostname.includes(".") ||
      url.hostname.startsWith(".") ||
      url.hostname.includes("..")
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

function isValidDeadline(value) {
  if (value === "") {
    return true;
  }

  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidStoredOpportunity(opportunity, existingOpportunities) {
  if (!opportunity || typeof opportunity !== "object") {
    return false;
  }

  return (
    typeof opportunity.id === "string" &&
    opportunity.id.length > 0 &&
    !existingOpportunities.some((item) => item.id === opportunity.id) &&
    typeof opportunity.title === "string" &&
    opportunity.title.trim().length > 0 &&
    typeof opportunity.organisation === "string" &&
    opportunity.organisation.trim().length > 0 &&
    opportunityTypes.includes(opportunity.type) &&
    isValidDeadline(opportunity.deadline) &&
    typeof opportunity.url === "string" &&
    (opportunity.url === "" || isHttpOrHttpsUrl(opportunity.url)) &&
    opportunityStatuses.includes(opportunity.status) &&
    typeof opportunity.notes === "string"
  );
}

function loadOpportunities() {
  let savedData;

  try {
    savedData = window.localStorage.getItem(storageKey);
  } catch (error) {
    console.error("Could not read CareerTrack data from LocalStorage.", error);
    window.alert("Saved opportunities could not be loaded from this browser.");
    return;
  }

  if (savedData === null) {
    return;
  }

  let parsedData;

  try {
    parsedData = JSON.parse(savedData);
  } catch (error) {
    console.error("CareerTrack data in LocalStorage is not valid JSON.", error);
    window.alert("Saved opportunity data is invalid and could not be loaded.");
    return;
  }

  if (!Array.isArray(parsedData)) {
    console.warn("CareerTrack data in LocalStorage is not an array.");
    window.alert("Saved opportunity data is invalid and could not be loaded.");
    return;
  }

  let skippedCount = 0;

  parsedData.forEach((opportunity) => {
    if (isValidStoredOpportunity(opportunity, opportunities)) {
      opportunities.push(opportunity);
    } else {
      skippedCount += 1;
    }
  });

  if (skippedCount > 0) {
    console.warn(
      `Skipped ${skippedCount} invalid saved opportunity record(s).`,
    );
    window.alert("Some invalid saved opportunities could not be loaded.");
  }
}

function saveOpportunities() {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(opportunities));
    return true;
  } catch (error) {
    console.error("Could not save CareerTrack data to LocalStorage.", error);
    window.alert(
      "Your changes are shown for now, but could not be saved in this browser.",
    );
    return false;
  }
}

function clearFieldValidation(event) {
  event.currentTarget.setCustomValidity("");
}

titleInput.addEventListener("input", clearFieldValidation);
organisationInput.addEventListener("input", clearFieldValidation);
urlInput.addEventListener("input", clearFieldValidation);
typeInput.addEventListener("change", clearFieldValidation);
statusInput.addEventListener("change", clearFieldValidation);

function handleFormSubmit(event) {
  event.preventDefault();

  // Clear old custom errors so corrected values can be submitted.
  titleInput.setCustomValidity("");
  organisationInput.setCustomValidity("");
  typeInput.setCustomValidity("");
  urlInput.setCustomValidity("");
  statusInput.setCustomValidity("");

  const title = titleInput.value.trim();
  const organisation = organisationInput.value.trim();
  const type = typeInput.value;
  const deadline = deadlineInput.value;
  const applicationUrl = normalizeApplicationUrl(urlInput.value);
  const status = statusInput.value;
  const notes = notesInput.value.trim();

  if (!title) {
    titleInput.setCustomValidity("Enter an opportunity title.");
  }

  if (!organisation) {
    organisationInput.setCustomValidity("Enter an organisation.");
  }

  if (!opportunityTypes.includes(type)) {
    typeInput.setCustomValidity("Choose a valid opportunity type.");
  }

  if (!opportunityStatuses.includes(status)) {
    statusInput.setCustomValidity("Choose a valid application status.");
  }

  if (applicationUrl === null) {
    urlInput.setCustomValidity(
      "Enter a valid Application URL or Organisation URL.",
    );
  }

  if (!opportunityForm.reportValidity()) {
    return;
  }

  if (editingOpportunityId) {
    const opportunity = opportunities.find(
      (item) => item.id === editingOpportunityId,
    );

    if (!opportunity) {
      window.alert("That opportunity could not be found.");
      exitEditingMode();
      return;
    }

    Object.assign(opportunity, {
      title,
      organisation,
      type,
      deadline,
      url: applicationUrl,
      status,
      notes,
    });
  } else {
    opportunities.push({
      id: createUniqueId(),
      title,
      organisation,
      type,
      deadline,
      url: applicationUrl,
      status,
      notes,
    });
  }

  saveOpportunities();
  exitEditingMode();
  renderOpportunities();
  updateDashboard();
}

function startEditingOpportunity(opportunity) {
  exitEditingMode();

  editingOpportunityId = opportunity.id;

  titleInput.value = opportunity.title;
  organisationInput.value = opportunity.organisation;
  typeInput.value = opportunity.type;
  deadlineInput.value = opportunity.deadline;
  urlInput.value = opportunity.url;
  statusInput.value = opportunity.status;
  notesInput.value = opportunity.notes;

  formHeading.textContent = "Edit opportunity";
  saveButton.textContent = "Update opportunity";
  cancelEditButton.hidden = false;

  titleInput.focus();
}

function exitEditingMode() {
  opportunityForm.reset();

  titleInput.setCustomValidity("");
  organisationInput.setCustomValidity("");
  typeInput.setCustomValidity("");
  urlInput.setCustomValidity("");
  statusInput.setCustomValidity("");

  editingOpportunityId = null;
  formHeading.textContent = "Add an opportunity";
  saveButton.textContent = "Save opportunity";
  cancelEditButton.hidden = true;
}

function handleCancelEdit() {
  exitEditingMode();
}

function handleTableAction(event) {
  const button = event.target.closest("button[data-action]");

  if (
    !button ||
    (!tableBody.contains(button) && !opportunityCards.contains(button))
  ) {
    return;
  }

  const opportunity = opportunities.find(
    (item) => item.id === button.dataset.opportunityId,
  );

  if (!opportunity) {
    return;
  }

  if (button.dataset.action === "edit") {
    startEditingOpportunity(opportunity);
    return;
  }

  if (button.dataset.action === "delete") {
    const shouldDelete = window.confirm(
      `Delete "${opportunity.title}"? This cannot be undone.`,
    );

    if (!shouldDelete) {
      return;
    }

    if (editingOpportunityId === opportunity.id) {
      exitEditingMode();
    }

    opportunities = opportunities.filter((item) => item.id !== opportunity.id);

    saveOpportunities();
    renderOpportunities();
    updateDashboard();
  }
}

function getFilteredOpportunities() {
  const searchTerm = searchInput.value.trim().toLocaleLowerCase();
  const selectedType = typeFilter.value;
  const selectedStatus = statusFilter.value;

  return opportunities.filter((opportunity) => {
    const matchesSearch =
      opportunity.title.toLocaleLowerCase().includes(searchTerm) ||
      opportunity.organisation.toLocaleLowerCase().includes(searchTerm);
    const matchesType = !selectedType || opportunity.type === selectedType;
    const matchesStatus =
      !selectedStatus || opportunity.status === selectedStatus;

    return matchesSearch && matchesType && matchesStatus;
  });
}

function createIcon(name, className = "") {
  const paths = {
    award: '<circle cx="12" cy="8" r="6"/><path d="m8.2 13-1.4 8 5.2-3 5.2 3-1.4-8"/>',
    briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-13 5h18m-11 0v2h4v-2"/>',
    building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
    document: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
    delete: '<path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6"/>',
  };
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  svg.innerHTML = paths[name];
  return svg;
}

function createCategoryIcon(type) {
  const icon = document.createElement("span");
  icon.className = `category-icon category-${type.toLowerCase()}`;
  icon.appendChild(createIcon(categoryIcons[type] || "layers"));
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function createBadge(value, category) {
  const badge = document.createElement("span");
  badge.className = `badge ${category}-${value.toLowerCase().replace(/\s+/g, "-")}`;
  badge.textContent = value;
  return badge;
}

function createActionButton(action, opportunity) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `icon-button action-${action}`;
  button.dataset.action = action;
  button.dataset.opportunityId = opportunity.id;
  button.setAttribute(
    "aria-label",
    `${action === "edit" ? "Edit" : "Delete"} ${opportunity.title}`,
  );
  button.appendChild(createIcon(action));
  return button;
}

function createNotesBlock(opportunity, suffix) {
  if (!opportunity.notes.trim()) return null;

  const block = document.createElement("div");
  block.className = "notes-block";

  const icon = createIcon("document", "notes-icon");
  const content = document.createElement("div");
  content.className = "notes-content";

  const preview = document.createElement("p");
  preview.className = "note-text";
  preview.id = `note-${suffix}-${opportunity.id}`;
  preview.dataset.hasLineBreak = String(/[\r\n]/.test(opportunity.notes));
  preview.textContent = opportunity.notes;

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "note-toggle";
  toggle.dataset.noteToggle = "true";
  toggle.setAttribute("aria-label", "Expand note");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", preview.id);
  toggle.hidden = true;
  toggle.appendChild(createIcon("chevron"));

  content.append(preview, toggle);
  block.append(icon, content);
  return block;
}

function createOpportunityLink(opportunity) {
  const title = opportunity.title;
  if (opportunity.url && isHttpOrHttpsUrl(opportunity.url)) {
    const link = document.createElement("a");
    link.href = new URL(opportunity.url).href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = title;
    return link;
  }
  const text = document.createElement("span");
  text.textContent = title;
  return text;
}

function createOpportunityCard(opportunity) {
  const card = document.createElement("article");
  card.className = "opportunity-card";

  const heading = document.createElement("div");
  heading.className = "mobile-opportunity-heading";
  heading.appendChild(createCategoryIcon(opportunity.type));

  const details = document.createElement("div");
  details.className = "mobile-opportunity-details";
  const title = document.createElement("h3");
  title.appendChild(createOpportunityLink(opportunity));
  const organisation = document.createElement("p");
  organisation.className = "mobile-organisation";
  organisation.textContent = opportunity.organisation;
  details.append(title, organisation);
  heading.append(details);

  const actions = document.createElement("div");
  actions.className = "mobile-card-actions";
  actions.append(
    createActionButton("edit", opportunity),
    createActionButton("delete", opportunity),
  );
  heading.append(actions);
  card.appendChild(heading);

  const badges = document.createElement("div");
  badges.className = "mobile-badges";
  badges.append(
    createBadge(opportunity.type, "type"),
    createBadge(opportunity.status, "status"),
  );
  card.appendChild(badges);

  if (opportunity.deadline) {
    const deadline = document.createElement("p");
    deadline.className = "mobile-deadline";
    deadline.textContent = `Deadline: ${formatDeadline(opportunity.deadline)}`;
    card.appendChild(deadline);
  }

  const notes = createNotesBlock(opportunity, "mobile");
  if (notes) card.appendChild(notes);
  return card;
}

function formatDeadline(value) {
  if (!value) return "—";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function setNotesOverflow() {
  document.querySelectorAll(".notes-block").forEach((block) => {
    const preview = block.querySelector(".note-text");
    const toggle = block.querySelector(".note-toggle");
    if (!preview || !toggle) {
      return;
    }

    const hiddenInCards =
      preview.closest(".opportunity-cards") &&
      !opportunityCards.getClientRects().length;
    const hiddenInTable =
      preview.closest(".table-wrapper") && !tableWrapper.getClientRects().length;
    if (hiddenInCards || hiddenInTable) {
      return;
    }
    const hasOverflow =
      preview.dataset.hasLineBreak === "true" ||
      preview.scrollWidth > preview.clientWidth + 1;
    toggle.hidden = !hasOverflow;
  });
}

function updatePagination(total) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  currentPage = Math.min(currentPage, pageCount);
  const firstItem = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastItem = Math.min(currentPage * pageSize, total);

  pagination.hidden = total === 0;
  paginationSummary.textContent = `Showing ${firstItem}–${lastItem} of ${total} opportunities`;
  currentPageLabel.textContent = `${currentPage} / ${pageCount}`;
  previousPageButton.disabled = currentPage === 1;
  nextPageButton.disabled = currentPage === pageCount;
}

function renderOpportunities() {
  tableBody.replaceChildren();
  opportunityCards.replaceChildren();

  const filteredOpportunities = getFilteredOpportunities();
  const pageCount = Math.max(
    1,
    Math.ceil(filteredOpportunities.length / pageSize),
  );
  currentPage = Math.min(currentPage, pageCount);
  const pageOpportunities = filteredOpportunities.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  pageOpportunities.forEach((opportunity) => {
    const row = document.createElement("tr");

    const titleCell = document.createElement("td");
    titleCell.className = "opportunity-title-cell";
    titleCell.append(
      createCategoryIcon(opportunity.type),
      createOpportunityLink(opportunity),
    );

    const organisationCell = document.createElement("td");
    organisationCell.textContent = opportunity.organisation;

    const typeCell = document.createElement("td");
    typeCell.appendChild(createBadge(opportunity.type, "type"));

    const deadlineCell = document.createElement("td");
    deadlineCell.textContent = formatDeadline(opportunity.deadline);

    const statusCell = document.createElement("td");
    statusCell.appendChild(createBadge(opportunity.status, "status"));

    const actionsCell = document.createElement("td");
    actionsCell.className = "table-actions";
    actionsCell.append(
      createActionButton("edit", opportunity),
      createActionButton("delete", opportunity),
    );
    row.append(
      titleCell,
      organisationCell,
      typeCell,
      deadlineCell,
      statusCell,
      actionsCell,
    );

    tableBody.appendChild(row);
    const notes = createNotesBlock(opportunity, "table");
    if (notes) {
      const notesRow = document.createElement("tr");
      notesRow.className = "notes-row";
      const notesCell = document.createElement("td");
      notesCell.colSpan = 6;
      notesCell.appendChild(notes);
      notesRow.appendChild(notesCell);
      tableBody.appendChild(notesRow);
    }
    opportunityCards.appendChild(createOpportunityCard(opportunity));
  });

  if (opportunities.length === 0) {
    emptyState.textContent =
      "No opportunities yet. Add one using the form above.";
    emptyState.hidden = false;
    table.hidden = true;
    tableWrapper.hidden = true;
    opportunityCards.hidden = true;
  } else if (filteredOpportunities.length === 0) {
    emptyState.textContent = "No opportunities match your search or filters.";
    emptyState.hidden = false;
    table.hidden = true;
    tableWrapper.hidden = true;
    opportunityCards.hidden = true;
  } else {
    emptyState.hidden = true;
    table.hidden = false;
    tableWrapper.hidden = false;
    opportunityCards.hidden = false;
  }
  updatePagination(filteredOpportunities.length);
  window.requestAnimationFrame(setNotesOverflow);
}

function getCalendarDayNumber(year, monthIndex, day) {
  return Math.floor(Date.UTC(year, monthIndex, day) / 86400000);
}

function updateDashboard() {
  const appliedCount = opportunities.filter(
    (opportunity) => opportunity.status === "Applied",
  ).length;

  const pendingOpportunitiesList = opportunities.filter(
    (opportunity) =>
      opportunity.status === "Interested" ||
      opportunity.status === "In Progress",
  );

  const today = new Date();
  const todayNumber = getCalendarDayNumber(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const upcomingDeadlineCount = pendingOpportunitiesList.filter(
    (opportunity) => {
      if (!opportunity.deadline) {
        return false;
      }

      const [year, month, day] = opportunity.deadline.split("-").map(Number);
      const deadlineNumber = getCalendarDayNumber(year, month - 1, day);
      const daysUntilDeadline = deadlineNumber - todayNumber;

      return daysUntilDeadline >= 0 && daysUntilDeadline <= 7;
    },
  ).length;

  totalOpportunities.textContent = opportunities.length;
  appliedOpportunities.textContent = appliedCount;
  pendingOpportunities.textContent = pendingOpportunitiesList.length;
  upcomingDeadlines.textContent = upcomingDeadlineCount;
}

function isRunningStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.navigator.standalone === true
  );
}

function updateInstallButtonVisibility() {
  const canPromptInstall = Boolean(deferredInstallPrompt) && !isRunningStandalone();
  installButton.hidden = !canPromptInstall;
  opportunitiesNavButton.hidden = canPromptInstall;
}

function showInstallInstructions() {
  const isAppleMobile =
    /iPad|iPhone|iPod/.test(window.navigator.userAgent) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);

  installHelpInstructions.textContent = isAppleMobile
    ? 'In Safari, tap the Share button, then choose "Add to Home Screen" and confirm.'
    : 'Open your browser menu and choose "Install app" or "Add to Home screen". In Chrome or Edge, you can also use the install icon in the address bar.';

  installHelp.showModal();
}

installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) {
    showInstallInstructions();
    return;
  }

  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  updateInstallButtonVisibility();
});

opportunitiesNavButton.addEventListener("click", () => {
  document.getElementById("opportunities-heading").scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
});

closeInstallHelpButton.addEventListener("click", () => {
  installHelp.close();
});

installHelp.addEventListener("click", (event) => {
  if (event.target === installHelp) {
    installHelp.close();
  }
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  updateInstallButtonVisibility();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  updateInstallButtonVisibility();
});

window.addEventListener("resize", () => window.requestAnimationFrame(setNotesOverflow));
window.addEventListener("orientationchange", () =>
  window.requestAnimationFrame(setNotesOverflow),
);
document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-note-toggle]");
  if (!button) return;
  const block = button.closest(".notes-block");
  const expanded = button.getAttribute("aria-expanded") === "true";
  block.classList.toggle("expanded", !expanded);
  button.setAttribute("aria-expanded", String(!expanded));
  button.setAttribute("aria-label", expanded ? "Expand note" : "Collapse note");
});

previousPageButton.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage -= 1;
    renderOpportunities();
  }
});
nextPageButton.addEventListener("click", () => {
  const pageCount = Math.ceil(getFilteredOpportunities().length / pageSize);
  if (currentPage < pageCount) {
    currentPage += 1;
    renderOpportunities();
  }
});

updateInstallButtonVisibility();

if ("serviceWorker" in navigator) {
  hadServiceWorkerController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadServiceWorkerController) {
      hadServiceWorkerController = true;
      return;
    }

    if (!isReloadingForServiceWorkerUpdate) {
      isReloadingForServiceWorkerUpdate = true;
      window.location.reload();
    }
  });

  function showAvailableUpdate(registration) {
    if (
      registration.waiting &&
      navigator.serviceWorker.controller &&
      !updatePromptDeferred &&
      !updateAvailableDialog.open
    ) {
      updateAvailableDialog.showModal();
    }
  }

  function checkForServiceWorkerUpdate() {
    if (serviceWorkerRegistration) {
      serviceWorkerRegistration
        .update()
        .then(() => showAvailableUpdate(serviceWorkerRegistration))
        .catch((error) => {
          console.error(
            "CareerTrack could not check for service worker updates.",
            error,
          );
        });
    }
  }

  navigator.serviceWorker
    .register(new URL("service-worker.js", window.location.href), {
      updateViaCache: "none",
    })
    .then((registration) => {
      serviceWorkerRegistration = registration;
      registration.addEventListener("updatefound", () => {
        const installingWorker = registration.installing;
        if (!installingWorker) return;

        installingWorker.addEventListener("statechange", () => {
          if (installingWorker.state === "installed") {
            showAvailableUpdate(registration);
          }
        });
      });

      showAvailableUpdate(registration);
      checkForServiceWorkerUpdate();
    })
    .catch((error) => {
      console.error(
        "CareerTrack could not register or check for service worker updates.",
        error,
      );
    });

  updateNowButton.addEventListener("click", () => {
    const waitingWorker =
      serviceWorkerRegistration && serviceWorkerRegistration.waiting;

    if (!waitingWorker) {
      updateAvailableDialog.close();
      checkForServiceWorkerUpdate();
      return;
    }

    waitingWorker.postMessage({ type: "CAREERTRACK_ACTIVATE_UPDATE" });
    updateAvailableDialog.close();
  });

  updateLaterButton.addEventListener("click", () => {
    updatePromptDeferred = true;
    updateAvailableDialog.close();
  });

  function resumeServiceWorkerUpdateChecks() {
    if (document.visibilityState === "visible") {
      if (serviceWorkerRegistration) {
        showAvailableUpdate(serviceWorkerRegistration);
      }
      checkForServiceWorkerUpdate();
    }
  }

  document.addEventListener("visibilitychange", resumeServiceWorkerUpdateChecks);
  window.addEventListener("online", checkForServiceWorkerUpdate);
}

opportunityForm.addEventListener("submit", handleFormSubmit);
cancelEditButton.addEventListener("click", handleCancelEdit);
tableBody.addEventListener("click", handleTableAction);
opportunityCards.addEventListener("click", handleTableAction);

searchInput.addEventListener("input", () => {
  currentPage = 1;
  renderOpportunities();
});
typeFilter.addEventListener("change", () => {
  currentPage = 1;
  renderOpportunities();
});
statusFilter.addEventListener("change", () => {
  currentPage = 1;
  renderOpportunities();
});

// Restore saved data before the initial table and dashboard render.
loadOpportunities();
renderOpportunities();
updateDashboard();
