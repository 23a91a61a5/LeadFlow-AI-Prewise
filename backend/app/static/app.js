
const refreshBtn = document.getElementById("refreshBtn");
const searchInput = document.getElementById("searchInput");
const scoreFilter = document.getElementById("scoreFilter");
const sourceFilter = document.getElementById("sourceFilter");

const leadForm = document.getElementById("leadForm");
const submitLeadBtn = document.getElementById("submitLeadBtn");
const formMessage = document.getElementById("formMessage");

let allLeads = [];

async function fetchJSON(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    return response.json();
}

function escapeHTML(value) {
    return String(value ?? "—").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function getScore(lead) {
    return String(
        lead.score ??
        lead.lead_score ??
        lead.classification ??
        lead.temperature ??
        "unknown"
    ).toLowerCase();
}

function getSource(lead) {
    return String(lead.source ?? "unknown").toLowerCase();
}

function getName(lead) {
    return lead.name ??
        lead.full_name ??
        lead.contact_name ??
        lead.email ??
        "Unnamed Lead";
}

function getCompany(lead) {
    return lead.company ??
        lead.company_name ??
        lead.qualification?.company ??
        "—";
}

function getStatus(lead) {
    return lead.status ?? "New";
}

function getDate(lead) {
    const value = lead.created_at ?? lead.createdAt;

    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? String(value)
        : date.toLocaleDateString();
}

function updateMetrics(metrics = {}) {
    document.getElementById("totalLeads").textContent =
        metrics.total_leads ?? metrics.total ?? allLeads.length;

    document.getElementById("hotLeads").textContent =
        metrics.hot_leads ?? metrics.hot ??
        allLeads.filter(l => getScore(l) === "hot").length;

    document.getElementById("warmLeads").textContent =
        metrics.warm_leads ?? metrics.warm ??
        allLeads.filter(l => getScore(l) === "warm").length;

    document.getElementById("coldLeads").textContent =
        metrics.cold_leads ?? metrics.cold ??
        allLeads.filter(l => getScore(l) === "cold").length;

    document.getElementById("humanReviews").textContent =
        metrics.human_reviews ?? metrics.human_review ??
        allLeads.filter(l =>
            String(getStatus(l)).toLowerCase().includes("review") ||
            String(getStatus(l)).toLowerCase().includes("handed over")
        ).length;
}

function renderLeads() {
    const table = document.getElementById("leadTable");

    const search = searchInput.value.toLowerCase().trim();
    const selectedScore = scoreFilter.value;
    const selectedSource = sourceFilter.value;

    const filtered = allLeads.filter(lead => {
        const searchable = [
            getName(lead),
            getCompany(lead),
            lead.email ?? "",
            getSource(lead)
        ].join(" ").toLowerCase();

        const matchesSearch = searchable.includes(search);

        const score = getScore(lead);
        const matchesScore =
            selectedScore === "all" || score === selectedScore;

        const source = getSource(lead);
        const matchesSource =
            selectedSource === "all" ||
            source.includes(selectedSource);

        return matchesSearch && matchesScore && matchesSource;
    });

    document.getElementById("leadCount").textContent =
        `${filtered.length} leads`;

    if (filtered.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    No leads found. Add a lead or change your filters.
                </td>
            </tr>`;
        return;
    }

    table.innerHTML = filtered.map(lead => {
        const score = getScore(lead);

        const safeScore = ["hot", "warm", "cold"].includes(score)
            ? score
            : "unknown";

        return `
            <tr class="clickable-lead"
                data-lead-id="${escapeHTML(lead.id)}"
                title="Click to view lead details"
                style="cursor:pointer">
                <td><strong>${escapeHTML(getName(lead))}</strong></td>
                <td>${escapeHTML(getCompany(lead))}</td>
                <td>${escapeHTML(getSource(lead))}</td>
                <td>
                    <span class="score-badge score-${safeScore}">
                        ${escapeHTML(score)}
                    </span>
                </td>
                <td>${escapeHTML(getStatus(lead))}</td>
                <td>${escapeHTML(getDate(lead))}</td>
            </tr>`;
    }).join("");
}

// Create the lead details popup
function createDetailsModal() {
    if (document.getElementById("leadDetailsModal")) return;

    const modal = document.createElement("div");
    modal.id = "leadDetailsModal";

    modal.innerHTML = `
        <div class="lead-modal-content">
            <button class="lead-modal-close" id="closeLeadModal"
                aria-label="Close">&times;</button>
            <div id="leadModalBody"></div>
        </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeLeadModal();
    });

    document.getElementById("closeLeadModal")
        .addEventListener("click", closeLeadModal);
}

function closeLeadModal() {
    const modal = document.getElementById("leadDetailsModal");
    if (modal) modal.style.display = "none";
}

function renderHistory(history) {
    if (!Array.isArray(history) || history.length === 0) {
        return "<p>No activity history available.</p>";
    }

    return `
        <div class="lead-history">
            ${history.map(item => `
                <div class="lead-history-item">
                    <div class="history-dot"></div>
                    <div>
                        <strong>${escapeHTML(
                            String(item.event ?? "Activity")
                                .replaceAll("_", " ")
                            )}</strong>
                        <p>${escapeHTML(item.detail ?? "")}</p>
                        <small>${escapeHTML(
                            item.at ? new Date(item.at).toLocaleString() : ""
                        )}</small>
                    </div>
                </div>
            `).join("")}
        </div>
    `;
}

async function openLead(leadId) {
    createDetailsModal();

    const modal = document.getElementById("leadDetailsModal");
    const body = document.getElementById("leadModalBody");

    modal.style.display = "flex";
    body.innerHTML = "<p class='modal-loading'>Loading lead details...</p>";

    try {
        const lead = await fetchJSON(
            `/leads/${encodeURIComponent(leadId)}`
        );

        const qualification = lead.qualification ?? {};
        const score = String(lead.score ?? "Unknown").toLowerCase();

        body.innerHTML = `
            <p class="modal-eyebrow">LEAD PROFILE</p>
            <h2>${escapeHTML(getName(lead))}</h2>
            <p class="modal-company">${escapeHTML(getCompany(lead))}</p>

            <div class="modal-score-row">
                <span class="score-badge score-${["hot","warm","cold"].includes(score) ? score : "unknown"}">
                    ${escapeHTML(lead.score ?? "Unknown")} Lead
                </span>
                <span class="modal-status">${escapeHTML(lead.status)}</span>
            </div>

            <div class="modal-section">
                <h3>Contact Information</h3>
                <div class="modal-grid">
                    <div><small>Email</small><p>${escapeHTML(lead.email)}</p></div>
                    <div><small>Phone</small><p>${escapeHTML(lead.phone)}</p></div>
                    <div><small>Company</small><p>${escapeHTML(getCompany(lead))}</p></div>
                    <div><small>Location</small><p>${escapeHTML(qualification.location ?? lead.location)}</p></div>
                    <div><small>Source</small><p>${escapeHTML(lead.source)}</p></div>
                    <div><small>Created</small><p>${escapeHTML(getDate(lead))}</p></div>
                </div>
            </div>

            <div class="modal-section">
                <h3>Lead Requirement</h3>
                <p class="modal-message">${escapeHTML(lead.message)}</p>
            </div>

            <div class="modal-section">
                <h3>AI Qualification</h3>
                <div class="modal-grid">
                    <div><small>Budget</small><p>${escapeHTML(qualification.budget)}</p></div>
                    <div><small>Timeline</small><p>${escapeHTML(qualification.timeline)}</p></div>
                    <div><small>Decision Maker</small><p>${qualification.decision_maker === true ? "Yes" : qualification.decision_maker === false ? "No" : "Unknown"}</p></div>
                    <div><small>Confidence</small><p>${lead.confidence != null ? (Number(lead.confidence) * 100).toFixed(0) + "%" : "—"}</p></div>
                </div>
                <div class="modal-field">
                    <small>Qualification Need</small>
                    <p>${escapeHTML(qualification.need)}</p>
                </div>
                <div class="modal-field">
                    <small>Missing Information</small>
                    <p>${escapeHTML(
                        Array.isArray(qualification.missing_fields)
                            ? qualification.missing_fields.join(", ") || "None"
                            : "—"
                    )}</p>
                </div>
                <div class="modal-field">
                    <small>AI Score Reason</small>
                    <p>${escapeHTML(lead.reason)}</p>
                </div>
            </div>

            <div class="modal-section">
                <h3>Activity History</h3>
                ${renderHistory(lead.history)}
            </div>
        `;

    } catch (error) {
        console.error("Lead details error:", error);
        body.innerHTML = `
            <h2>Unable to load lead details</h2>
            <p>${escapeHTML(error.message)}</p>
            <p>Please try again.</p>
        `;
    }
}

// Handle clicks on lead rows
document.getElementById("leadTable").addEventListener("click", event => {
    const row = event.target.closest("tr[data-lead-id]");

    if (!row) return;

    const leadId = row.dataset.leadId;

    if (leadId) openLead(leadId);
});

// Close popup with Escape key
document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeLeadModal();
});

async function loadDashboard() {
    const systemStatus = document.getElementById("systemStatus");

    systemStatus.textContent = "Loading data...";

    try {
        const [leadsResult, metricsResult] = await Promise.all([
            fetchJSON("/leads"),
            fetchJSON("/metrics")
        ]);

        allLeads = Array.isArray(leadsResult)
            ? leadsResult
            : leadsResult.leads ?? leadsResult.items ?? [];

        updateMetrics(metricsResult);
        renderLeads();

        systemStatus.textContent = "● Backend connected";

        document.getElementById("lastUpdated").textContent =
            "Last updated: " + new Date().toLocaleTimeString();

    } catch (error) {
        console.error("Dashboard error:", error);

        systemStatus.textContent = "● Backend connection error";

        document.getElementById("leadTable").innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Unable to load dashboard data.
                    Check the backend API endpoints.
                </td>
            </tr>`;
    }
}

// ADD NEW LEAD
leadForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const message = document.getElementById("leadMessage").value.trim();

    if (!message) {
        formMessage.textContent = "Please enter the lead requirement.";
        return;
    }

    const eventId = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    const leadData = {
        source: document.getElementById("leadSource").value,
        event_id: eventId,
        name: document.getElementById("leadName").value.trim() || null,
        email: document.getElementById("leadEmail").value.trim() || null,
        phone: document.getElementById("leadPhone").value.trim() || null,
        company: document.getElementById("leadCompany").value.trim() || null,
        location: document.getElementById("leadLocation").value.trim() || null,
        message: message
    };

    submitLeadBtn.disabled = true;
    submitLeadBtn.textContent = "Analysing Lead...";
    formMessage.textContent = "Submitting lead for qualification...";

    try {
        const response = await fetch("/webhooks/lead", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(leadData)
        });

        const result = await response.json();

        if (!response.ok) {
            const detail = result.detail;
            throw new Error(
                typeof detail === "string"
                    ? detail
                    : JSON.stringify(detail ?? result)
            );
        }

        if (result.duplicate_event || result.duplicate_person || result.duplicate) {
            formMessage.textContent =
                "This lead appears to be a duplicate. Check the existing lead.";
        } else {
            const lead = result.lead ?? result;
            const score = lead.score ?? result.score ?? "Pending";
            const status = lead.status ?? result.status ?? "Processed";

            formMessage.textContent =
                `Lead processed! Score: ${score} | Status: ${status}`;
        }

        leadForm.reset();
        await loadDashboard();

    } catch (error) {
        console.error("Lead submission error:", error);
        formMessage.textContent = "Error: " + error.message;

    } finally {
        submitLeadBtn.disabled = false;
        submitLeadBtn.textContent = "Analyse & Add Lead →";
    }
});

refreshBtn.addEventListener("click", loadDashboard);
searchInput.addEventListener("input", renderLeads);
scoreFilter.addEventListener("change", renderLeads);
sourceFilter.addEventListener("change", renderLeads);

loadDashboard();
setInterval(loadDashboard, 30000);
