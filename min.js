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
const emptyState = document.getElementById("empty-state");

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

let deferredInstallPrompt = null;

const opportunityTypes = [
  "Job",
  "Internship",
  "Scholarship",
  "Fellowship",
  "Other",
];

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

  if (!button || !tableBody.contains(button)) {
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

function renderOpportunities() {
  tableBody.replaceChildren();

  const filteredOpportunities = getFilteredOpportunities();

  filteredOpportunities.forEach((opportunity) => {
    const row = document.createElement("tr");

    const titleCell = document.createElement("td");
    if (opportunity.url && isHttpOrHttpsUrl(opportunity.url)) {
      const titleLink = document.createElement("a");
      titleLink.href = new URL(opportunity.url).href;
      titleLink.target = "_blank";
      titleLink.rel = "noopener noreferrer";
      titleLink.textContent = opportunity.title;
      titleCell.appendChild(titleLink);
    } else {
      titleCell.textContent = opportunity.title;
    }

    const organisationCell = document.createElement("td");
    organisationCell.textContent = opportunity.organisation;

    const typeCell = document.createElement("td");
    typeCell.textContent = opportunity.type;

    const deadlineCell = document.createElement("td");
    deadlineCell.textContent = opportunity.deadline || "—";

    const statusCell = document.createElement("td");
    statusCell.textContent = opportunity.status;

    const actionsCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "button button-secondary";
    editButton.textContent = "Edit";
    editButton.dataset.action = "edit";
    editButton.dataset.opportunityId = opportunity.id;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "button button-secondary";
    deleteButton.textContent = "Delete";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.opportunityId = opportunity.id;

    actionsCell.append(editButton, deleteButton);
    row.append(
      titleCell,
      organisationCell,
      typeCell,
      deadlineCell,
      statusCell,
      actionsCell,
    );

    tableBody.appendChild(row);
  });

  if (opportunities.length === 0) {
    emptyState.textContent =
      "No opportunities yet. Add one using the form above.";
    emptyState.hidden = false;
    table.hidden = true;
  } else if (filteredOpportunities.length === 0) {
    emptyState.textContent = "No opportunities match your search or filters.";
    emptyState.hidden = false;
    table.hidden = true;
  } else {
    emptyState.hidden = true;
    table.hidden = false;
  }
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
    window.navigator.standalone === true
  );
}

function updateInstallButtonVisibility() {
  installButton.hidden = isRunningStandalone();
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
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  updateInstallButtonVisibility();
});

updateInstallButtonVisibility();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register(new URL("service-worker.js", window.location.href))
    .catch((error) => {
      console.error("CareerTrack could not register its service worker.", error);
    });
}

opportunityForm.addEventListener("submit", handleFormSubmit);
cancelEditButton.addEventListener("click", handleCancelEdit);
tableBody.addEventListener("click", handleTableAction);

searchInput.addEventListener("input", renderOpportunities);
typeFilter.addEventListener("change", renderOpportunities);
statusFilter.addEventListener("change", renderOpportunities);

// Restore saved data before the initial table and dashboard render.
loadOpportunities();
renderOpportunities();
updateDashboard();
