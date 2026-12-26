import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
    collection,
    addDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    doc,
    serverTimestamp,
    query,
    orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const clientsRef = collection(db, "clients");
const packsRef = collection(db, "packs");

const DEFAULT_PACKS = [
    {
        name: "Soins Visage & Anti-Âge",
        services: [
            "HydraFacial / HydraBoost",
            "Hydra Glow (cocktail de vitamines)",
            "Microneedling (Dermapen)",
            "Radiofréquence visage (raffermissement)",
            "Oxygénothérapie (Bubble Facial)",
            "Luminothérapie LED",
            "Soins purifiants, hydratants & coup d'éclat"
        ],
        price: 0,
        sessions: 1,
        duration: "À définir",
        status: "Actif"
    },
    {
        name: "Soins Corps & Silhouette",
        services: [
            "Massage relaxant",
            "Massage amincissant",
            "Massage thérapeutique & sportif",
            "Madérothérapie",
            "Drainage lymphatique",
            "Lipocavitation & Radiofréquence corps",
            "Soins raffermissants & anti-cellulite"
        ],
        price: 0,
        sessions: 1,
        duration: "À définir",
        status: "Actif"
    },
    {
        name: "Soins Capillaires",
        services: [
            "Mésothérapie capillaire",
            "Soins revitalisants & anti-chute"
        ],
        price: 0,
        sessions: 1,
        duration: "À définir",
        status: "Actif"
    },
    {
        name: "Soins Spécifiques",
        services: [
            "Head Spa (soin cuir chevelu relaxant)",
            "Foot Spa (spa des pieds & réflexologie plantaire)",
            "Soin du dos (gommage, masque & massage)",
            "Kobido (massage facial liftant)"
        ],
        price: 0,
        sessions: 1,
        duration: "À définir",
        status: "Actif"
    },
    {
        name: "Coaching & Bien-être",
        services: [
            "Coaching sportif (individuel ou en groupe)",
            "Programme minceur personnalisé",
            "Bilan & suivi nutritionnel"
        ],
        price: 0,
        sessions: 1,
        duration: "À définir",
        status: "Actif"
    }
];

let allClients = [];
let allPacks = [];
let statusChartInstance = null;
let packsChartInstance = null;

// DOM Navigation
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const menuToggleBtn = document.getElementById("menuToggleBtn");
const pageTitle = document.getElementById("pageTitle");
const adminEmailEl = document.getElementById("adminEmail");
const logoutBtn = document.getElementById("logoutBtn");
const navItems = document.querySelectorAll(".nav-item");
const panels = document.querySelectorAll(".section-panel");

const sectionTitles = {
    dashboard: "Gestion Dashboard",
    clients: "Gestion Client",
    packs: "Gestion Pack",
    stats: "Gestion Stats"
};

function isMobileView() {
    return window.innerWidth <= 900;
}

function openSidebar() {
    if (isMobileView()) {
        sidebar?.classList.add("open");
        sidebar?.classList.remove("collapsed");
        sidebarOverlay?.classList.remove("hidden");
    } else {
        sidebar?.classList.remove("collapsed");
        sidebarOverlay?.classList.add("hidden");
    }
}

function closeSidebar() {
    if (isMobileView()) {
        sidebar?.classList.remove("open");
        sidebarOverlay?.classList.add("hidden");
    }
}

function toggleSidebar() {
    if (isMobileView()) {
        const willOpen = !sidebar?.classList.contains("open");
        sidebar?.classList.toggle("open", willOpen);
        sidebarOverlay?.classList.toggle("hidden", !willOpen);
    } else {
        sidebar?.classList.toggle("collapsed");
        sidebarOverlay?.classList.add("hidden");
    }
}

function switchSection(sectionKey) {
    navItems.forEach((btn) => btn.classList.toggle("active", btn.dataset.section === sectionKey));
    panels.forEach((panel) => panel.classList.toggle("active", panel.id === `section-${sectionKey}`));
    if (pageTitle) pageTitle.textContent = sectionTitles[sectionKey] || "Dashboard";
    closeSidebar();
    if (sectionKey === "stats") {
        requestAnimationFrame(() => renderCharts());
    }
}

menuToggleBtn?.addEventListener("click", toggleSidebar);
sidebarOverlay?.addEventListener("click", closeSidebar);

window.addEventListener("resize", () => {
    if (!isMobileView()) {
        sidebar?.classList.remove("open");
        sidebarOverlay?.classList.add("hidden");
    }
});

navItems.forEach((btn) => {
    btn.addEventListener("click", () => switchSection(btn.dataset.section));
});

document.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => switchSection(btn.dataset.go));
});

// Auth guard
onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }
    if (adminEmailEl) adminEmailEl.textContent = user.email || "Admin";
    await Promise.all([loadPacks(), loadClients()]);
});

logoutBtn?.addEventListener("click", async () => {
    await signOut(auth);
    window.location.href = "index.html";
});

// ================= CLIENTS =================
const clientsTableBody = document.getElementById("clientsTableBody");
const recentClientsBody = document.getElementById("recentClientsBody");
const searchInput = document.getElementById("searchInput");

const clientModal = document.getElementById("clientModal");
const clientModalTitle = document.getElementById("clientModalTitle");
const openClientModalBtn = document.getElementById("openClientModalBtn");
const closeClientModalBtn = document.getElementById("closeClientModalBtn");
const cancelClientModalBtn = document.getElementById("cancelClientModalBtn");
const clientForm = document.getElementById("clientForm");

const clientIdInput = document.getElementById("clientId");
const clientLastNameInput = document.getElementById("clientLastName");
const clientFirstNameInput = document.getElementById("clientFirstName");
const clientWhatsappInput = document.getElementById("clientWhatsapp");
const clientEmailInput = document.getElementById("clientEmail");
const clientPackSelect = document.getElementById("clientPack");
const clientServiceSelect = document.getElementById("clientService");
const clientStatusInput = document.getElementById("clientStatus");
const clientPackAmountInput = document.getElementById("clientPackAmount");
const clientPaidInput = document.getElementById("clientPaid");
const clientRemainingPreview = document.getElementById("clientRemainingPreview");
const clientNotesInput = document.getElementById("clientNotes");
const saveClientBtn = document.getElementById("saveClientBtn");

function getPackById(packId) {
    return allPacks.find((p) => p.id === packId) || null;
}

function getPackName(packId) {
    const found = getPackById(packId);
    return found ? found.name : "-";
}

function populatePackSelect(selectedPackId = "") {
    if (!clientPackSelect) return;
    clientPackSelect.innerHTML =
        `<option value="">Aucun pack</option>` +
        allPacks
            .map(
                (p) =>
                    `<option value="${p.id}" ${p.id === selectedPackId ? "selected" : ""}>${escapeHtml(p.name)} (${Number(p.price || 0)} MAD)</option>`
            )
            .join("");
}

function populateServiceSelect(packId, selectedService = "") {
    if (!clientServiceSelect) return;
    const pack = getPackById(packId);
    const services = Array.isArray(pack?.services) ? pack.services : [];
    clientServiceSelect.innerHTML =
        `<option value="">Sélectionner un service</option>` +
        services
            .map(
                (s) =>
                    `<option value="${escapeHtml(s)}" ${s === selectedService ? "selected" : ""}>${escapeHtml(s)}</option>`
            )
            .join("");
}

function calculateRemainingFromAmounts(packAmount, paidAmount) {
    const total = Math.max(0, Number(packAmount || 0));
    const paid = Math.max(0, Number(paidAmount || 0));
    return Math.max(0, total - paid);
}

function getClientPackAmount(client) {
    if (client?.packPrice !== undefined && client?.packPrice !== null) {
        return Number(client.packPrice || 0);
    }
    const pack = getPackById(client?.packId);
    return pack ? Number(pack.price || 0) : 0;
}

function updateRemainingPreview() {
    if (!clientPackAmountInput || !clientPaidInput) return;

    const remaining = calculateRemainingFromAmounts(
        clientPackAmountInput.value,
        clientPaidInput.value
    );

    if (clientRemainingPreview) {
        clientRemainingPreview.textContent = `${remaining.toLocaleString("fr-FR")} MAD`;
        clientRemainingPreview.classList.toggle("is-paid", remaining === 0);
        clientRemainingPreview.classList.toggle("is-due", remaining > 0);
    }
}

clientPackSelect?.addEventListener("change", () => {
    populateServiceSelect(clientPackSelect.value, "");
    const selectedPack = getPackById(clientPackSelect.value);
    const defaultPrice = selectedPack ? Number(selectedPack.price || 0) : 0;

    if (clientPackAmountInput) {
        clientPackAmountInput.value = defaultPrice;
    }
    updateRemainingPreview();
});

clientPackAmountInput?.addEventListener("input", updateRemainingPreview);
clientPaidInput?.addEventListener("input", updateRemainingPreview);

function formatWhatsappUrl(rawPhone, clientName, packName, serviceName, remaining) {
    let digits = (rawPhone || "").replace(/\D/g, "");
    if (!digits) return "#";
    if (digits.startsWith("0") && digits.length === 10) {
        digits = "212" + digits.slice(1);
    }
    const details = [packName !== "-" ? `Pack: ${packName}` : "", serviceName ? `Service: ${serviceName}` : ""]
        .filter(Boolean)
        .join(" — ");
    const text = encodeURIComponent(
        `Bonjour ${clientName}, ici Wellness by Leïla.${details ? ` (${details})` : ""}${remaining > 0 ? ` Il reste ${remaining} MAD à régler.` : ""}`
    );
    return `https://wa.me/${digits}?text=${text}`;
}

function openClientModal(isEdit = false, client = null) {
    if (!clientModal || !clientForm) return;
    if (clientModalTitle) {
        clientModalTitle.textContent = isEdit ? "Modifier le client" : "Nouveau client";
    }
    clientForm.reset();
    populatePackSelect(client?.packId || "");
    populateServiceSelect(client?.packId || "", client?.serviceName || "");

    if (isEdit && client) {
        if (clientIdInput) clientIdInput.value = client.id;
        if (clientLastNameInput) clientLastNameInput.value = client.lastName || "";
        if (clientFirstNameInput) clientFirstNameInput.value = client.firstName || "";
        if (clientWhatsappInput) clientWhatsappInput.value = client.whatsapp || client.phone || "";
        if (clientEmailInput) clientEmailInput.value = client.email || "";
        if (clientStatusInput) clientStatusInput.value = client.status || "Actif";
        if (clientPackAmountInput) clientPackAmountInput.value = getClientPackAmount(client);
        if (clientPaidInput) clientPaidInput.value = Number(client.paidAmount || 0);
        if (clientNotesInput) clientNotesInput.value = client.notes || "";
    } else {
        if (clientIdInput) clientIdInput.value = "";
        const selectedPack = getPackById(clientPackSelect?.value || "");
        const defaultPrice = selectedPack ? Number(selectedPack.price || 0) : 0;
        if (clientPackAmountInput) clientPackAmountInput.value = defaultPrice;
        if (clientPaidInput) clientPaidInput.value = 0;
    }

    updateRemainingPreview();
    clientModal.classList.remove("hidden");
}

function closeClientModal() {
    clientModal?.classList.add("hidden");
}

openClientModalBtn?.addEventListener("click", () => openClientModal(false));
closeClientModalBtn?.addEventListener("click", closeClientModal);
cancelClientModalBtn?.addEventListener("click", closeClientModal);
clientModal?.addEventListener("click", (e) => {
    if (e.target === clientModal) closeClientModal();
});

async function loadClients() {
    if (!clientsTableBody) return;
    try {
        const q = query(clientsRef, orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);
        allClients = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        updateStats();
        renderRecentClients();
        renderClients(allClients);
    } catch {
        clientsTableBody.innerHTML = `<tr><td colspan="8" class="empty-state">Erreur lors du chargement des clients.</td></tr>`;
    }
}

function renderRecentClients() {
    if (!recentClientsBody) return;
    const recent = allClients.slice(0, 5);
    if (recent.length === 0) {
        recentClientsBody.innerHTML = `<tr><td colspan="5" class="empty-state">Aucun client pour le moment.</td></tr>`;
        return;
    }
    recentClientsBody.innerHTML = recent.map((c) => {
        const fullName = `${c.lastName || ""} ${c.firstName || ""}`.trim() || c.name || "-";
        const whatsapp = c.whatsapp || c.phone || "";
        const remaining = calculateRemainingFromAmounts(getClientPackAmount(c), c.paidAmount);
        const badgeClass = c.status === "Actif" ? "badge-actif" : "badge-inactif";
        const packLabel = c.serviceName ? `${getPackName(c.packId)} (${c.serviceName})` : getPackName(c.packId);
        return `
            <tr>
                <td><strong>${escapeHtml(fullName)}</strong></td>
                <td>${escapeHtml(whatsapp || "-")}</td>
                <td>${escapeHtml(packLabel)}</td>
                <td class="${remaining > 0 ? "rest-due" : "rest-ok"}">${remaining} MAD</td>
                <td><span class="badge ${badgeClass}">${escapeHtml(c.status || "Actif")}</span></td>
            </tr>
        `;
    }).join("");
}

function renderClients(list) {
    if (!clientsTableBody) return;
    if (list.length === 0) {
        clientsTableBody.innerHTML = `<tr><td colspan="8" class="empty-state">Aucun client trouvé.</td></tr>`;
        return;
    }

    clientsTableBody.innerHTML = list.map((c) => {
        const fullName = `${c.lastName || ""} ${c.firstName || ""}`.trim() || c.name || "-";
        const whatsapp = c.whatsapp || c.phone || "";
        const packAmount = getClientPackAmount(c);
        const paid = Number(c.paidAmount || 0);
        const remaining = calculateRemainingFromAmounts(packAmount, paid);
        const badgeClass = c.status === "Actif" ? "badge-actif" : "badge-inactif";
        const packName = getPackName(c.packId);
        const packDisplay = c.serviceName
            ? `<strong>${escapeHtml(packName)}</strong><br><small>${escapeHtml(c.serviceName)}</small>`
            : escapeHtml(packName);
        const waUrl = formatWhatsappUrl(whatsapp, fullName, packName, c.serviceName || "", remaining);

        return `
            <tr>
                <td><strong>${escapeHtml(fullName)}</strong></td>
                <td>${escapeHtml(whatsapp || "-")}</td>
                <td>${escapeHtml(c.email || "—")}</td>
                <td>${packDisplay}</td>
                <td>${paid} MAD / ${packAmount} MAD</td>
                <td class="${remaining > 0 ? "rest-due" : "rest-ok"}">${remaining} MAD</td>
                <td><span class="badge ${badgeClass}">${escapeHtml(c.status || "Actif")}</span></td>
                <td>
                    <div class="action-btns">
                        ${whatsapp ? `<a class="btn-sm btn-whatsapp" href="${waUrl}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
                        <button type="button" class="btn-sm btn-edit" data-id="${c.id}">Modifier</button>
                        <button type="button" class="btn-sm btn-delete" data-id="${c.id}">Supprimer</button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");

    document.querySelectorAll("#clientsTableBody .btn-edit").forEach((btn) => {
        btn.addEventListener("click", () => {
            const client = allClients.find((item) => item.id === btn.dataset.id);
            if (client) openClientModal(true, client);
        });
    });

    document.querySelectorAll("#clientsTableBody .btn-delete").forEach((btn) => {
        btn.addEventListener("click", async () => {
            if (confirm("Supprimer ce client ?")) {
                await deleteDoc(doc(db, "clients", btn.dataset.id));
                await loadClients();
            }
        });
    });
}

searchInput?.addEventListener("input", () => {
    const term = searchInput.value.toLowerCase().trim();
    const filtered = allClients.filter((c) => {
        const fullName = `${c.lastName || ""} ${c.firstName || ""} ${c.name || ""}`.toLowerCase();
        const whatsapp = (c.whatsapp || c.phone || "").toLowerCase();
        return (
            fullName.includes(term) ||
            whatsapp.includes(term) ||
            (c.email || "").toLowerCase().includes(term) ||
            (c.serviceName || "").toLowerCase().includes(term) ||
            getPackName(c.packId).toLowerCase().includes(term)
        );
    });
    renderClients(filtered);
});

clientForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (saveClientBtn) {
        saveClientBtn.disabled = true;
        saveClientBtn.textContent = "Enregistrement...";
    }

    const lastName = clientLastNameInput?.value.trim() || "";
    const firstName = clientFirstNameInput?.value.trim() || "";
    const packId = clientPackSelect?.value || "";
    const serviceName = clientServiceSelect?.value || "";
    const packPrice = Math.max(0, Number(clientPackAmountInput?.value || 0));
    const paidAmount = Math.max(0, Number(clientPaidInput?.value || 0));
    const remainingAmount = calculateRemainingFromAmounts(packPrice, paidAmount);

    const clientData = {
        lastName,
        firstName,
        name: `${lastName} ${firstName}`.trim(),
        whatsapp: clientWhatsappInput?.value.trim() || "",
        email: clientEmailInput?.value.trim() || "",
        packId,
        serviceName,
        packPrice,
        paidAmount,
        remainingAmount,
        status: clientStatusInput?.value || "Actif",
        notes: clientNotesInput?.value.trim() || ""
    };

    try {
        if (clientIdInput?.value) {
            await updateDoc(doc(db, "clients", clientIdInput.value), clientData);
        } else {
            await addDoc(clientsRef, { ...clientData, createdAt: serverTimestamp() });
        }
        closeClientModal();
        await loadClients();
    } catch {
        alert("Erreur lors de l'enregistrement du client.");
    } finally {
        if (saveClientBtn) {
            saveClientBtn.disabled = false;
            saveClientBtn.textContent = "Enregistrer";
        }
    }
});

// ================= PACKS =================
const packsTableBody = document.getElementById("packsTableBody");
const searchPackInput = document.getElementById("searchPackInput");
const seedPacksBtn = document.getElementById("seedPacksBtn");

const packModal = document.getElementById("packModal");
const packModalTitle = document.getElementById("packModalTitle");
const openPackModalBtn = document.getElementById("openPackModalBtn");
const closePackModalBtn = document.getElementById("closePackModalBtn");
const cancelPackModalBtn = document.getElementById("cancelPackModalBtn");
const packForm = document.getElementById("packForm");

const packIdInput = document.getElementById("packId");
const packNameInput = document.getElementById("packName");
const packServicesInput = document.getElementById("packServices");
const packPriceInput = document.getElementById("packPrice");
const packSessionsInput = document.getElementById("packSessions");
const packDurationInput = document.getElementById("packDuration");
const packStatusInput = document.getElementById("packStatus");
const savePackBtn = document.getElementById("savePackBtn");

function parseServices(text) {
    return (text || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
}

function openPackModal(isEdit = false, pack = null) {
    if (!packModal || !packForm) return;
    if (packModalTitle) {
        packModalTitle.textContent = isEdit ? "Modifier le pack" : "Nouveau pack";
    }
    packForm.reset();

    if (isEdit && pack) {
        if (packIdInput) packIdInput.value = pack.id;
        if (packNameInput) packNameInput.value = pack.name || "";
        if (packServicesInput) packServicesInput.value = Array.isArray(pack.services) ? pack.services.join("\n") : "";
        if (packPriceInput) packPriceInput.value = pack.price ?? 0;
        if (packSessionsInput) packSessionsInput.value = pack.sessions ?? 1;
        if (packDurationInput) packDurationInput.value = pack.duration || "";
        if (packStatusInput) packStatusInput.value = pack.status || "Actif";
    } else {
        if (packIdInput) packIdInput.value = "";
    }
    packModal.classList.remove("hidden");
}

function closePackModal() {
    packModal?.classList.add("hidden");
}

openPackModalBtn?.addEventListener("click", () => openPackModal(false));
closePackModalBtn?.addEventListener("click", closePackModal);
cancelPackModalBtn?.addEventListener("click", closePackModal);
packModal?.addEventListener("click", (e) => {
    if (e.target === packModal) closePackModal();
});

seedPacksBtn?.addEventListener("click", async () => {
    if (!confirm("Ajouter les 5 packs de l'affiche Wellness by Leïla ?")) return;
    seedPacksBtn.disabled = true;
    seedPacksBtn.textContent = "Chargement...";
    try {
        for (const p of DEFAULT_PACKS) {
            const exists = allPacks.some((existing) => existing.name.toLowerCase() === p.name.toLowerCase());
            if (!exists) {
                await addDoc(packsRef, { ...p, createdAt: serverTimestamp() });
            }
        }
        await loadPacks();
    } finally {
        seedPacksBtn.disabled = false;
        seedPacksBtn.textContent = "Charger packs affiche";
    }
});

async function loadPacks() {
    if (!packsTableBody) return;
    try {
        const q = query(packsRef, orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);
        allPacks = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        updateStats();
        renderPacks(allPacks);
        renderRecentClients();
        renderClients(allClients);
    } catch {
        packsTableBody.innerHTML = `<tr><td colspan="7" class="empty-state">Erreur lors du chargement des packs.</td></tr>`;
    }
}

function renderPacks(list) {
    if (!packsTableBody) return;
    if (list.length === 0) {
        packsTableBody.innerHTML = `<tr><td colspan="7" class="empty-state">Aucun pack créé.</td></tr>`;
        return;
    }

    packsTableBody.innerHTML = list.map((p) => {
        const badgeClass = p.status === "Actif" ? "badge-actif" : "badge-inactif";
        const services = Array.isArray(p.services) ? p.services : [];
        const chipsHtml = services.length
            ? `<div class="services-list">${services.map((s) => `<span class="service-chip">${escapeHtml(s)}</span>`).join("")}</div>`
            : "-";

        return `
            <tr>
                <td><strong>${escapeHtml(p.name || "")}</strong></td>
                <td>${chipsHtml}</td>
                <td>${Number(p.price || 0)} MAD</td>
                <td>${Number(p.sessions || 0)}</td>
                <td>${escapeHtml(p.duration || "-")}</td>
                <td><span class="badge ${badgeClass}">${escapeHtml(p.status || "Actif")}</span></td>
                <td>
                    <div class="action-btns">
                        <button type="button" class="btn-sm btn-edit" data-id="${p.id}">Modifier</button>
                        <button type="button" class="btn-sm btn-delete" data-id="${p.id}">Supprimer</button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");

    document.querySelectorAll("#packsTableBody .btn-edit").forEach((btn) => {
        btn.addEventListener("click", () => {
            const pack = allPacks.find((item) => item.id === btn.dataset.id);
            if (pack) openPackModal(true, pack);
        });
    });

    document.querySelectorAll("#packsTableBody .btn-delete").forEach((btn) => {
        btn.addEventListener("click", async () => {
            if (confirm("Supprimer ce pack ?")) {
                await deleteDoc(doc(db, "packs", btn.dataset.id));
                await loadPacks();
            }
        });
    });
}

searchPackInput?.addEventListener("input", () => {
    const term = searchPackInput.value.toLowerCase().trim();
    const filtered = allPacks.filter((p) => {
        const servicesText = Array.isArray(p.services) ? p.services.join(" ").toLowerCase() : "";
        return (p.name || "").toLowerCase().includes(term) || servicesText.includes(term);
    });
    renderPacks(filtered);
});

packForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (savePackBtn) {
        savePackBtn.disabled = true;
        savePackBtn.textContent = "Enregistrement...";
    }

    const packData = {
        name: packNameInput?.value.trim() || "",
        services: parseServices(packServicesInput?.value || ""),
        price: Number(packPriceInput?.value) || 0,
        sessions: Number(packSessionsInput?.value) || 1,
        duration: packDurationInput?.value.trim() || "",
        status: packStatusInput?.value || "Actif"
    };

    try {
        if (packIdInput?.value) {
            await updateDoc(doc(db, "packs", packIdInput.value), packData);
        } else {
            await addDoc(packsRef, { ...packData, createdAt: serverTimestamp() });
        }
        closePackModal();
        await loadPacks();
    } catch {
        alert("Erreur lors de l'enregistrement du pack.");
    } finally {
        if (savePackBtn) {
            savePackBtn.disabled = false;
            savePackBtn.textContent = "Enregistrer";
        }
    }
});

// ================= STATS & CHARTS =================
function updateStats() {
    const now = new Date();
    const monthCount = allClients.filter((c) => {
        if (!c.createdAt?.toDate) return false;
        const d = c.createdAt.toDate();
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;

    const activeClientsCount = allClients.filter((c) => c.status === "Actif").length;
    const activePacksCount = allPacks.filter((p) => p.status === "Actif").length;
    const totalPaidRevenue = allClients.reduce((sum, client) => sum + Number(client.paidAmount || 0), 0);

    const dashTotalClients = document.getElementById("dashTotalClients");
    const dashMonthClients = document.getElementById("dashMonthClients");
    const dashActivePacks = document.getElementById("dashActivePacks");
    const statTotalClients = document.getElementById("statTotalClients");
    const statActiveClients = document.getElementById("statActiveClients");
    const statTotalPacks = document.getElementById("statTotalPacks");
    const statEstimatedRevenue = document.getElementById("statEstimatedRevenue");

    if (dashTotalClients) dashTotalClients.textContent = allClients.length;
    if (dashMonthClients) dashMonthClients.textContent = monthCount;
    if (dashActivePacks) dashActivePacks.textContent = activePacksCount;

    if (statTotalClients) statTotalClients.textContent = allClients.length;
    if (statActiveClients) statActiveClients.textContent = activeClientsCount;
    if (statTotalPacks) statTotalPacks.textContent = allPacks.length;
    if (statEstimatedRevenue) statEstimatedRevenue.textContent = totalPaidRevenue.toLocaleString("fr-FR");

    if (document.getElementById("section-stats")?.classList.contains("active")) {
        renderCharts();
    }
}

const doughnutCenterPlugin = {
    id: "doughnutCenterPlugin",
    afterDraw(chart, _args, pluginOptions) {
        const { ctx, chartArea } = chart;
        if (!chartArea) return;
        const total = pluginOptions?.total ?? 0;
        const label = pluginOptions?.label ?? "Clients";

        const cx = (chartArea.left + chartArea.right) / 2;
        const cy = (chartArea.top + chartArea.bottom) / 2;

        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "700 28px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = "#2e2421";
        ctx.fillText(String(total), cx, cy - 8);

        ctx.font = "500 12px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = "#8a7670";
        ctx.fillText(label, cx, cy + 16);
        ctx.restore();
    }
};

function renderCharts() {
    const statusCanvas = document.getElementById("statusChart");
    const packsCanvas = document.getElementById("packsChart");
    if (!statusCanvas || !packsCanvas || typeof Chart === "undefined") return;

    const activeCount = allClients.filter((c) => c.status === "Actif").length;
    const inactiveCount = Math.max(0, allClients.length - activeCount);

    if (statusChartInstance) {
        statusChartInstance.destroy();
        statusChartInstance = null;
    }

    const statusCtx = statusCanvas.getContext("2d");
    statusChartInstance = new Chart(statusCtx, {
        type: "doughnut",
        data: {
            labels: ["Actifs", "Inactifs"],
            datasets: [{
                data: allClients.length > 0 ? [activeCount, inactiveCount] : [1, 0],
                backgroundColor: allClients.length > 0 ? ["#c4938e", "#efe1dc"] : ["#f3eae6", "#f3eae6"],
                borderColor: "#ffffff",
                borderWidth: 4,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            resizeDelay: 150,
            cutout: "72%",
            animation: { duration: 400 },
            plugins: {
                legend: {
                    position: "bottom",
                    labels: { usePointStyle: true, pointStyle: "circle", padding: 16, color: "#5b4c47" }
                },
                tooltip: {
                    enabled: allClients.length > 0,
                    backgroundColor: "#2e2421",
                    padding: 10,
                    cornerRadius: 10
                },
                doughnutCenterPlugin: {
                    total: allClients.length,
                    label: "Clients"
                }
            }
        },
        plugins: [doughnutCenterPlugin]
    });

    const packCounts = allPacks.map((p) => ({
        label: (p.name || "").replace(/^Soins\s+/i, ""),
        count: allClients.filter((c) => c.packId === p.id).length
    }));
    const noPackCount = allClients.filter((c) => !c.packId).length;
    if (noPackCount > 0) packCounts.push({ label: "Sans pack", count: noPackCount });

    if (packsChartInstance) {
        packsChartInstance.destroy();
        packsChartInstance = null;
    }

    const packsCtx = packsCanvas.getContext("2d");
    const barGradient = packsCtx.createLinearGradient(0, 0, 0, 280);
    barGradient.addColorStop(0, "#d4b27e");
    barGradient.addColorStop(1, "#c4938e");

    packsChartInstance = new Chart(packsCtx, {
        type: "bar",
        data: {
            labels: packCounts.map((item) => item.label),
            datasets: [{
                label: "Clients",
                data: packCounts.map((item) => item.count),
                backgroundColor: barGradient,
                borderRadius: 10,
                maxBarThickness: 42
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            resizeDelay: 150,
            animation: { duration: 400 },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: "#5b4c47", maxRotation: 25, minRotation: 0, font: { size: 11 } }
                },
                y: {
                    beginAtZero: true,
                    suggestedMax: 1,
                    grid: { color: "rgba(46, 36, 33, 0.06)" },
                    border: { display: false },
                    ticks: { stepSize: 1, color: "#8a7670", font: { size: 11 } }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: { backgroundColor: "#2e2421", padding: 10, cornerRadius: 10 }
            }
        }
    });
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}
