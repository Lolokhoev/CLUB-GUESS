import { CATEGORIES, SOURCES, SEED_LEADS } from "./data.js";

const $ = (selector) => document.querySelector(selector);
const state = { leads: [], activeTab: "overview", editingId: null, generatedQuery: "" };
const STORE_KEY = "sever-seller-finder-v1";

function uid() {
  return "lead-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}
function safeLoad() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (Array.isArray(saved)) return saved;
  } catch { /* use initial sample */ }
  return SEED_LEADS.map((lead) => ({ ...lead }));
}
function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state.leads));
  } catch {
    toast("Не удалось сохранить: память браузера заполнена.");
  }
}
function toast(message) {
  const box = $("#toast");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => box.classList.remove("show"), 2300);
}
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}
function regionName(region) {
  if (region === "Ингушетия" || region === "Чечня" || region === "Дагестан") return region;
  return "Не указан";
}
function statusClass(status) {
  if (status === "Партнёр") return "partner";
  if (status === "Связался" || status === "Переговоры") return "contact";
  if (status === "Проверен") return "review";
  return "";
}
function renderStats() {
  const total = state.leads.length;
  const check = state.leads.filter((x) => x.status === "Найден" || x.installment === "Не проверено").length;
  const contact = state.leads.filter((x) => ["Связался", "Переговоры"].includes(x.status)).length;
  const partners = state.leads.filter((x) => x.status === "Партнёр").length;
  $("#stat-total").textContent = total;
  $("#stat-check").textContent = check;
  $("#stat-contact").textContent = contact;
  $("#stat-partners").textContent = partners;
  $("#nav-count").textContent = total;
  const counts = ["Ингушетия", "Чечня", "Дагестан"].map((region) => ({
    region, count: state.leads.filter((x) => x.region === region).length
  }));
  const max = Math.max(1, ...counts.map((x) => x.count));
  $("#region-stats").innerHTML = counts.map((x) =>
    '<div class="region-row"><span>' + x.region + '</span><div class="region-track"><i style="width:' + (x.count / max * 100) + '%"></i></div><b>' + x.count + '</b></div>'
  ).join("");
  const categories = [...new Set(state.leads.map((x) => x.category).filter(Boolean))].slice(0, 12);
  $("#category-cloud").innerHTML = (categories.length ? categories : CATEGORIES.slice(0, 8)).map((item) =>
    '<button class="category-chip" data-category-search="' + escapeHtml(item) + '">' + escapeHtml(item) + '</button>'
  ).join("");
  $("#filter-category").innerHTML = '<option value="">Все категории</option>' +
    [...new Set([...CATEGORIES, ...state.leads.map((x) => x.category)])].filter(Boolean).map((x) =>
      '<option>' + escapeHtml(x) + '</option>'
    ).join("");
}
function renderRecent() {
  const rows = [...state.leads].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 6);
  $("#recent-leads").innerHTML = rows.length ? rows.map((lead) =>
    '<div class="recent-row"><div class="recent-main"><b>' + escapeHtml(lead.name) + '</b><small>' + escapeHtml(lead.city || "Город не указан") + ' · ' + escapeHtml(lead.region || "Регион не указан") + '</small></div><span class="recent-category">' + escapeHtml(lead.category) + '</span><span class="status-pill ' + statusClass(lead.status) + '">' + escapeHtml(lead.status) + '</span><button class="recent-open" data-edit="' + escapeHtml(lead.id) + '" title="Открыть">↗</button></div>'
  ).join("") : '<div class="empty-state"><b>Пока нет продавцов</b><small>Начни с поиска по выбранному товару.</small></div>';
}
function renderDirectorySources() {
  $("#directory-sources").innerHTML = SOURCES.map((source) => sourceCard(source, "", "")).join("");
}
function renderLeads() {
  const q = $("#filter-text").value.trim().toLowerCase();
  const region = $("#filter-region").value;
  const category = $("#filter-category").value;
  const status = $("#filter-status").value;
  const filtered = state.leads.filter((lead) => {
    const haystack = [lead.name, lead.category, lead.region, lead.city, lead.products, lead.address, lead.phone, lead.notes, lead.installmentDetails].join(" ").toLowerCase();
    return (!q || haystack.includes(q)) && (!region || lead.region === region) &&
      (!category || lead.category === category) && (!status || lead.status === status);
  });
  $("#visible-count").textContent = filtered.length + " из " + state.leads.length + " записей";
  $("#lead-list").innerHTML = filtered.length ? filtered.map((lead) => {
    const source = safeUrl(lead.sourceUrl);
    const contact = safeUrl(lead.contact);
    return '<article class="lead-card">' +
      '<div class="lead-card-head"><div class="lead-title"><h3>' + escapeHtml(lead.name) + '</h3><p>' + escapeHtml(lead.category) + ' · ' + escapeHtml(lead.city || "Город не указан") + ' · ' + escapeHtml(lead.region || "Регион не указан") + '</p></div><span class="status-pill ' + statusClass(lead.status) + '">' + escapeHtml(lead.status) + '</span></div>' +
      '<div class="lead-tags"><span class="lead-tag">Рассрочка: ' + escapeHtml(lead.installment || "Не проверено") + '</span><span class="lead-tag">Шариат: ' + escapeHtml(lead.sharia || "Не проверено") + '</span>' +
      (lead.commission ? '<span class="lead-tag">Комиссия: ' + escapeHtml(lead.commission) + '%</span>' : '<span class="lead-tag">Комиссия не согласована</span>') + '</div>' +
      '<div class="lead-meta"><div><span>ЧТО ПРОДАЮТ</span><b>' + escapeHtml(lead.products || "Нужно уточнить") + '</b></div><div><span>АДРЕС</span><b>' + escapeHtml(lead.address || "Не указан") + '</b></div><div><span>РАБОЧИЙ ТЕЛЕФОН</span><b>' + escapeHtml(lead.phone || "Не указан") + '</b></div><div><span>ИСТОЧНИК</span><b>' + escapeHtml(lead.sourceName || "Ссылка продавца") + '</b></div></div>' +
      '<div class="lead-actions">' + (source ? '<a href="' + source + '" target="_blank" rel="noopener">Открыть источник ↗</a>' : '') + (contact ? '<a href="' + contact + '" target="_blank" rel="noopener">Контакт ↗</a>' : '') + '<button class="edit-lead" data-edit="' + escapeHtml(lead.id) + '">Изменить</button><button class="delete-lead" data-delete="' + escapeHtml(lead.id) + '">Удалить</button></div>' +
      '</article>';
  }).join("") : '<div class="empty-state"><span>⌕</span><b>Ничего не найдено</b><small>Измени фильтры или добавь новую запись.</small></div>';
}
function sourceCard(source, descriptionOverride = "", searchUrl = "") {
  const href = searchUrl || source.url;
  return '<article class="source-card"><div class="source-card-top"><span class="source-symbol">' + escapeHtml(source.symbol || "↗") + '</span><span class="source-type">' + escapeHtml(source.badge || source.type || "ИСТОЧНИК") + '</span></div><h3>' + escapeHtml(source.name) + '</h3><p>' + escapeHtml(descriptionOverride || source.desc) + '</p><a href="' + escapeHtml(href) + '" target="_blank" rel="noopener">Открыть источник <b>↗</b></a></article>';
}
function searchUrl(text) {
  return "https://yandex.ru/search/?text=" + encodeURIComponent(text);
}
function generateSearch() {
  const product = $("#query-product").value.trim();
  if (!product) {
    toast("Напиши, какой товар или продавца ищем.");
    $("#query-product").focus();
    return;
  }
  const region = $("#query-region").value;
  const city = $("#query-city").value.trim();
  const type = $("#query-type").value;
  const regionText = region === "all" ? "Ингушетия Чечня Дагестан" : region;
  const geography = [city, regionText, "Россия"].filter(Boolean).join(" ");
  const base = product + " " + type + " " + geography;
  state.generatedQuery = base;
  $("#query-summary").textContent = "Запрос: " + base + ". Открой источники по очереди и проверяй каждую карточку.";
  const cards = [
    {name:"Яндекс — общий поиск",symbol:"Я",badge:"ПОИСК",desc:"Сайты магазинов, объявления, каталоги и публичные страницы.",url:searchUrl(base + " магазин продавец контакты")},
    {name:"Яндекс Карты",symbol:"Я",badge:"КАРТА",desc:"Физические магазины, мастерские, точки продаж и адреса.",url:"https://yandex.ru/maps/?text="+encodeURIComponent(base)},
    {name:"2ГИС",symbol:"2",badge:"КАРТА",desc:"Организации и торговые точки в выбранной местности.",url:"https://2gis.ru/search/"+encodeURIComponent(product+" "+(city||regionText))},
    {name:"ВКонтакте",symbol:"VK",badge:"СОЦСЕТЬ",desc:"Публичные сообщества, страницы магазинов и каталоги товаров.",url:searchUrl("site:vk.com " + base + " магазин")},
    {name:"Telegram",symbol:"TG",badge:"СОЦСЕТЬ",desc:"Индексируемые публичные страницы и открытые каналы продавцов. Не использовать автоматический сбор постов.",url:searchUrl("site:t.me " + base)},
    {name:"Instagram",symbol:"IG",badge:"СОЦСЕТЬ",desc:"Публичные бизнес-страницы, которые доступны поисковому индексу.",url:searchUrl("site:instagram.com " + base)},
    {name:"Kavkaz Market",symbol:"К",badge:"МАРКЕТПЛЕЙС",desc:"Региональные объявления и магазины. Выставь нужный город и категорию внутри площадки.",url:"https://kavkaz-market.ru/"},
    {name:"Berkat.ru",symbol:"Б",badge:"ОБЪЯВЛЕНИЯ",desc:"Объявления Ингушетии. Используй приложение или публичные карточки продавцов.",url:"https://play.google.com/store/apps/details?id=ru.berkat.berkat"},
    {name:"КупиТак — партнёры",symbol:"КТ",badge:"КАТАЛОГ",desc:"Список местных партнёров по категориям и населённым пунктам.",url:"https://kupitak.ru/partners"},
    {name:"Govzal",symbol:"G",badge:"КАТАЛОГ",desc:"Магазины, ремесленники и товары ингушских производителей.",url:"https://govzal.ru/stores"},
    {name:"Одноклассники",symbol:"OK",badge:"СОЦСЕТЬ",desc:"Открытые страницы и группы магазинов, индексируемые поиском.",url:searchUrl("site:ok.ru " + base + " магазин")},
    {name:"Google — дополнительный поиск",symbol:"G",badge:"ПОИСК",desc:"Дополнительная выдача по сайтам и публичным страницам.",url:"https://www.google.com/search?q="+encodeURIComponent(base+" магазин продавец")}
  ];
  $("#search-count").textContent = cards.length + " ИСТОЧНИКОВ";
  $("#search-links").innerHTML = cards.map((x) => sourceCard(x, x.desc, x.url)).join("");
}
function openModal(lead = null, defaults = {}) {
  state.editingId = lead?.id || null;
  $("#modal-title").textContent = lead ? "Изменить продавца" : "Новый продавец";
  const values = lead || {
    name: defaults.name || "", category: defaults.category || "", region: defaults.region || "",
    city: defaults.city || "", products: defaults.products || "", address: defaults.address || "",
    phone: defaults.phone || "", contact: defaults.contact || "", sourceUrl: defaults.sourceUrl || "",
    sourceName: defaults.sourceName || "", installment: "Не проверено", installmentDetails: "",
    status: "Найден", commission: "", sharia: "Не проверено", notes: defaults.notes || ""
  };
  const mapping = {
    "lead-id": "id", "lead-name": "name", "lead-category": "category", "lead-region": "region",
    "lead-city": "city", "lead-products": "products", "lead-address": "address", "lead-phone": "phone",
    "lead-contact": "contact", "lead-source": "sourceUrl", "lead-installment": "installment",
    "lead-installment-details": "installmentDetails", "lead-status": "status", "lead-commission": "commission",
    "lead-sharia": "sharia", "lead-notes": "notes"
  };
  Object.entries(mapping).forEach(([id, key]) => {
    const field = $("#" + id);
    if (field) field.value = values[key] ?? "";
  });
  $("#lead-modal").classList.add("open");
  $("#lead-modal").setAttribute("aria-hidden", "false");
  $("#lead-name").focus();
}
function closeModal() {
  $("#lead-modal").classList.remove("open");
  $("#lead-modal").setAttribute("aria-hidden", "true");
  $("#lead-form").reset();
  state.editingId = null;
}
function saveLead(event) {
  event.preventDefault();
  const lead = {
    id: state.editingId || uid(),
    name: $("#lead-name").value.trim(),
    category: $("#lead-category").value.trim(),
    region: $("#lead-region").value,
    city: $("#lead-city").value.trim(),
    products: $("#lead-products").value.trim(),
    address: $("#lead-address").value.trim(),
    phone: $("#lead-phone").value.trim(),
    contact: $("#lead-contact").value.trim(),
    sourceUrl: $("#lead-source").value.trim(),
    sourceName: "Добавлено вручную",
    installment: $("#lead-installment").value,
    installmentDetails: $("#lead-installment-details").value.trim(),
    status: $("#lead-status").value,
    commission: $("#lead-commission").value.trim(),
    sharia: $("#lead-sharia").value,
    notes: $("#lead-notes").value.trim(),
    createdAt: state.editingId ? (state.leads.find((x) => x.id === state.editingId)?.createdAt || new Date().toISOString().slice(0,10)) : new Date().toISOString().slice(0,10)
  };
  if (!safeUrl(lead.sourceUrl)) {
    toast("Добавь корректную ссылку на источник.");
    return;
  }
  if (state.editingId) {
    const index = state.leads.findIndex((x) => x.id === state.editingId);
    if (index >= 0) state.leads[index] = lead;
  } else {
    state.leads.unshift(lead);
  }
  save();
  closeModal();
  refresh();
  setTab("leads");
  toast("Продавец сохранён в личной базе.");
}
function deleteLead(id) {
  const lead = state.leads.find((x) => x.id === id);
  if (!lead || !confirm("Удалить запись «" + lead.name + "» из личной базы?")) return;
  state.leads = state.leads.filter((x) => x.id !== id);
  save();
  refresh();
  toast("Запись удалена.");
}
function parsePaste() {
  const text = $("#paste-text").value.trim();
  if (!text) {
    toast("Сначала вставь текст объявления или страницы.");
    return;
  }
  const lines = text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const links = text.match(/https?:\/\/[^\s<>"']+/gi) || [];
  const phoneMatch = text.match(/(?:\+7|8)[\s(.-]*\d{3}[\s).-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}/);
  const priceMatch = text.match(/(?:\d[\d\s]{2,})\s?(?:₽|руб(?:\.|лей)?)/i);
  const cityCandidates = ["Назрань","Магас","Сунжа","Карабулак","Малгобек","Грозный","Гудермес","Аргун","Шали","Урус-Мартан","Махачкала","Хасавюрт","Каспийск","Дербент","Буйнакск","Кизляр"];
  const city = cityCandidates.find((name) => text.toLowerCase().includes(name.toLowerCase())) || "";
  const detectedInstallment = /рассрочк|оплата частями|без банка/i.test(text);
  const productCategory = CATEGORIES.find((category) => text.toLowerCase().includes(category.toLowerCase()));
  const title = lines[0].slice(0, 90);
  const defaults = {
    name: title,
    category: productCategory || $("#query-product").value.trim() || "",
    city,
    phone: phoneMatch ? phoneMatch[0] : "",
    sourceUrl: links[0] || "",
    products: lines.slice(1, 4).join(" ").slice(0, 500),
    installment: detectedInstallment ? "Заявлена продавцом" : "Не проверено",
    installmentDetails: detectedInstallment ? "В исходном тексте упоминается рассрочка. Условия и договор не проверены." : "",
    notes: priceMatch ? "Найденная в тексте цена: " + priceMatch[0] + ". Проверить актуальность." : "Проверь, что телефон и контакт являются публичными деловыми контактами продавца."
  };
  let region = "";
  if (/Чечен|Грозный|Гудермес|Шали|Аргун|Урус-Мартан/i.test(text)) region = "Чечня";
  if (/Дагестан|Махачкала|Хасавюрт|Каспийск|Дербент|Буйнакск|Кизляр/i.test(text)) region = "Дагестан";
  defaults.region = region;
  if (!defaults.sourceUrl) {
    toast("В тексте не нашёл ссылку. Добавь ссылку на объявление вручную.");
    openModal(null, defaults);
    return;
  }
  openModal(null, defaults);
  $("#paste-text").value = "";
}
function exportJson() {
  downloadFile("sever-sellers-backup.json", JSON.stringify(state.leads, null, 2), "application/json;charset=utf-8");
}
function exportCsv() {
  const fields = ["name","category","region","city","products","address","phone","contact","sourceUrl","installment","installmentDetails","status","commission","sharia","notes"];
  const rows = [fields, ...state.leads.map((lead) => fields.map((field) => lead[field] ?? ""))];
  const csv = "\uFEFF" + rows.map((row) => row.map((cell) => '"' + String(cell).replace(/"/g,'""') + '"').join(";")).join("\r\n");
  downloadFile("sever-sellers.csv", csv, "text/csv;charset=utf-8");
}
function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click();
  URL.revokeObjectURL(url);
  toast("Файл подготовлен.");
}
function refresh() {
  renderStats();
  renderRecent();
  renderLeads();
}
function setTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll(".page").forEach((el) => el.classList.toggle("active", el.id === "tab-" + tab));
  document.querySelectorAll("[data-tab]").forEach((el) => el.classList.toggle("active", el.dataset.tab === tab));
  const titles = { overview: "Обзор", search: "Найти продавцов", leads: "База продавцов", sources: "Источники" };
  $("#page-title").textContent = titles[tab] || "Обзор";
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (tab === "leads") renderLeads();
}
function escapeCSV(value) { return '"' + String(value ?? "").replace(/"/g,'""') + '"'; }

document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => setTab(button.dataset.tab)));
document.querySelectorAll("[data-open-tab]").forEach((button) => button.addEventListener("click", () => setTab(button.dataset.openTab)));
$("#start-search").addEventListener("click", () => setTab("search"));
$("#add-lead").addEventListener("click", () => openModal());
$("#generate-search").addEventListener("click", generateSearch);
$("#query-product").addEventListener("keydown", (event) => { if (event.key === "Enter") generateSearch(); });
document.querySelectorAll("[data-query]").forEach((button) => button.addEventListener("click", () => {
  $("#query-product").value = button.dataset.query;
  generateSearch();
}));
$("#parse-paste").addEventListener("click", parsePaste);
$("#lead-form").addEventListener("submit", saveLead);
$("#close-modal").addEventListener("click", closeModal);
$("#cancel-modal").addEventListener("click", closeModal);
$("#lead-modal").addEventListener("click", (event) => { if (event.target.id === "lead-modal") closeModal(); });
$("#filter-text").addEventListener("input", renderLeads);
["filter-region","filter-category","filter-status"].forEach((id) => $("#" + id).addEventListener("change", renderLeads));
document.addEventListener("click", (event) => {
  const edit = event.target.closest("[data-edit]");
  if (edit) {
    const lead = state.leads.find((x) => x.id === edit.dataset.edit);
    if (lead) openModal(lead);
  }
  const del = event.target.closest("[data-delete]");
  if (del) deleteLead(del.dataset.delete);
  const category = event.target.closest("[data-category-search]");
  if (category) {
    $("#query-product").value = category.dataset.categorySearch;
    setTab("search");
    generateSearch();
  }
});
$("#export-csv").addEventListener("click", exportCsv);
$("#export-json").addEventListener("click", exportJson);
$("#export-quick").addEventListener("click", exportJson);
$("#import-button").addEventListener("click", () => $("#import-json").click());
$("#import-json").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed) || parsed.some((item) => !item || typeof item !== "object" || typeof item.name !== "string" || typeof item.id !== "string")) {
      throw new Error("Неверный формат резервной копии");
    }
    if (!confirm("Заменить текущую базу данными из файла?")) return;
    state.leads = parsed;
    save(); refresh(); toast("База восстановлена из резервной копии.");
  } catch (error) {
    toast("Не удалось импортировать JSON: " + error.message);
  } finally { event.target.value = ""; }
});
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeModal(); });

state.leads = safeLoad();
renderDirectorySources();
refresh();
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
