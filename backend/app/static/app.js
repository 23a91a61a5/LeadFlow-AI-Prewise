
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
            <tr>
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

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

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
