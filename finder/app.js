import { CATEGORIES, SOURCES, SEED_LEADS } from "./data.js";

const $ = (selector) => document.querySelector(selector);
const state = {
  leads: [],
  activeTab: "overview",
  editingId: null,
  generatedQuery: "",
  searchMode: "smart",
  discoveryResults: [],
  searchBusy: false,
  pendingSourceName: "",
  pendingSourceId: "",
  messageManuallyEdited: false,
  compareIds: [],
  favoritesOnly: false
};
const STORE_KEY = "sever-seller-finder-v2";
const FIRECRAWL_KEY = "sever-firecrawl-key-v1";
const COMPARE_KEY = "sever-compare-v1";
const FIRECRAWL_URL = "https://api.firecrawl.dev/v2/search";
const SOURCE_DOMAINS = {
  avito: ["avito.ru"],
  berkat: ["berkat.ru"],
  vk: ["vk.com"],
  telegram: ["t.me"],
  instagram: ["instagram.com"],
  youla: ["youla.ru"],
  other: ["kavkaz-market.ru", "govzal.ru", "kupitak.ru", "ok.ru"]
};
const REGION_CITIES = {
  "Ингушетия": ["Назрань", "Магас", "Сунжа", "Карабулак", "Малгобек", "Троицкая", "Плиево", "Галашки"],
  "Чечня": ["Грозный", "Гудермес", "Аргун", "Шали", "Урус-Мартан", "Ачхой-Мартан", "Наурская"],
  "Дагестан": ["Махачкала", "Хасавюрт", "Каспийск", "Дербент", "Буйнакск", "Кизляр", "Избербаш", "Кизилюрт"]
};
const TERM_VARIANTS = [
  ["ворота", "ворота на заказ", "изготовление ворот", "продажа ворот", "калитки", "заборы"],
  ["телефон", "смартфоны", "iphone", "айфон", "андроид", "электроника", "магазин техники"],
  ["одежда", "обувь", "магазин одежды", "магазин обуви", "оптом одежда"],
  ["мебель", "мебель на заказ", "мебельный салон", "диваны", "кухни", "шкафы"],
  ["стройматериалы", "строительные материалы", "двери", "окна", "ремонт"],
  ["бытовая техника", "холодильники", "стиральные машины", "телевизоры"],
  ["автозапчасти", "шины", "диски", "автоаксессуары"]
];
const SELLER_TERMS = "продаю продам продажа магазин производитель изготовление на заказ оптом в наличии доставка";
const MESSAGE_TEMPLATES = {
  intro: (x) => "Ассаляму алейкум! Увидел ваше объявление о «" + (x.product || "товаре") + "»" + (x.source ? " на " + x.source : "") + ". Вы рассматриваете сотрудничество? Я могу приводить вам заинтересованных покупателей.",
  business: (x) => "Ассаляму алейкум! Хочу направлять вам покупателей на " + (x.product || "ваши товары") + ". Давайте заранее согласуем комиссию и условия работы.",
  details: (x) => "Ассаляму алейкум! Подскажите, пожалуйста: товар есть в наличии? Какая цена? Есть ли доставка и гарантия?",
  installment: (x) => "Ассаляму алейкум! Подскажите, есть ли рассрочка? Кто её предоставляет и какова итоговая сумма по договору?",
  followup: (x) => "Ассаляму алейкум! Удалось посмотреть моё предложение? Если неактуально, больше не буду беспокоить."
};

function sellerPersona(value = "") {
  const text = String(value).toLowerCase();
  if (/одеж|обув|бутик|мода|космет|женск/.test(text)) return "woman";
  if (/ворот|стро|ремонт|свар|мастер|производ|цех|мебел/.test(text)) return "craft";
  if (/телефон|iphone|компьют|техник|электро|ноутбук/.test(text)) return "tech";
  return "business";
}
function sellerAvatarMarkup(value = "") {
  const type = sellerPersona(value);
  const female = type === "woman";
  const craft = type === "craft";
  const skin = craft ? ["#f0c8a7","#a96f54"] : female ? ["#f7d8c3","#bd816b"] : ["#f6d4b8","#a86f57"];
  const shirt = craft ? ["#9ab8ad","#315c55"] : female ? ["#b8c8ef","#566ba8"] : ["#8295c8","#344b7d"];
  const hair = female ? "#332a2b" : craft ? "#252a2b" : "#302b2a";
  const svg = '<svg viewBox="0 0 64 64" role="presentation"><defs><linearGradient id="skin-' + type + '" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + skin[0] + '"/><stop offset="1" stop-color="' + skin[1] + '"/></linearGradient><linearGradient id="shirt-' + type + '" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + shirt[0] + '"/><stop offset="1" stop-color="' + shirt[1] + '"/></linearGradient><radialGradient id="shine-' + type + '" cx="25%" cy="15%" r="80%"><stop stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="32" cy="61" rx="25" ry="7" fill="#28395d" opacity=".16"/><path d="M5 64Q7 42 21 39H43Q57 43 59 64Z" fill="url(#shirt-' + type + ')"/><path d="m24 38 8 11 8-11-4-5H28Z" fill="#eec4a8"/><ellipse cx="32" cy="24" rx="14" ry="18" fill="url(#skin-' + type + ')"/><path d="M18 25Q15 5 33 5Q50 6 46 27L42 18Q31 12 20 21Z" fill="' + hair + '"/>' + (female ? '<path d="M18 23Q12 36 22 42L24 31Z M46 22Q54 34 43 43L41 29Z" fill="' + hair + '"/>' : '<path d="M22 30Q24 43 32 44Q40 43 42 30Q42 47 32 49Q22 46 22 30Z" fill="' + (craft ? "#3d302a" : "#4a352e") + '"/>') + '<path d="M25 24h3m8 0h3" stroke="#3b2d2a" stroke-width="1.8" stroke-linecap="round"/><path d="M28 32q4 3 8 0" fill="none" stroke="#995b50" stroke-width="1.5" stroke-linecap="round"/><path d="M20 20Q23 7 34 8Q44 9 46 22Q39 11 24 16Z" fill="' + hair + '"/><ellipse cx="32" cy="24" rx="14" ry="18" fill="url(#shine-' + type + ')" opacity=".32"/></svg>';
  return '<span class="seller-avatar-3d seller-avatar-' + type + '" title="Иллюстрация продавца, не фотография" aria-hidden="true">' + svg + '</span>';
}
function profileCompleteness(lead = {}) {
  const checks = [
    Boolean(lead.category || lead.products), Boolean(lead.region || lead.city),
    Boolean(safeUrl(lead.sourceUrl)), Boolean(normalizedPhone(lead.phone)),
    Boolean(lead.contact || lead.social || (Array.isArray(lead.socialUrls) && lead.socialUrls.length)),
    Boolean(lead.lastActivityDate || lead.listingDate || lead.sourceDate),
    Boolean(lead.address), Boolean(lead.sellerType && lead.sellerType !== "Не определён")
  ];
  return { score: checks.filter(Boolean).length, total: checks.length };
}
function profileCompletenessMarkup(lead) {
  const p = profileCompleteness(lead);
  const pct = Math.round(p.score / p.total * 100);
  return '<div class="profile-quality"><div><span>ПРОФИЛЬ ЗАПОЛНЕН</span><b>' + p.score + '/' + p.total + '</b></div><i><span style="width:' + pct + '%"></span></i></div>';
}
function favoriteButtonMarkup(lead) {
  return '<button type="button" class="favorite-toggle ' + (lead.favorite ? 'is-favorite' : '') + '" data-toggle-favorite="' + escapeHtml(lead.id) + '" aria-label="' + (lead.favorite ? 'Убрать из избранного' : 'В избранное') + '" aria-pressed="' + Boolean(lead.favorite) + '">' + (lead.favorite ? '★' : '☆') + '</button>';
}
function compareButtonMarkup(lead) {
  const selected = state.compareIds.includes(lead.id);
  return '<button type="button" class="compare-toggle ' + (selected ? 'is-selected' : '') + '" data-toggle-compare="' + escapeHtml(lead.id) + '">' + (selected ? '✓ В сравнении' : '＋ Сравнить') + '</button>';
}
function historyMarkup(lead) {
  const history = Array.isArray(lead.history) ? lead.history.slice(-2).reverse() : [];
  const fallback = lead.createdAt ? [{ date: lead.createdAt, text: 'Добавлен в базу' }] : [];
  const rows = history.length ? history : fallback;
  return rows.length ? '<div class="lead-history">' + rows.map((row) => '<span>' + escapeHtml(row.date || '') + ' · ' + escapeHtml(row.text || 'Изменение карточки') + '</span>').join('') + '</div>' : '';
}
function uid() {
  return "lead-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}
function safeLoad() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (Array.isArray(saved)) {
      const currentIds = new Set(saved.map((item) => item.id));
      return [...saved, ...SEED_LEADS.filter((item) => !currentIds.has(item.id)).map((item) => ({ ...item }))];
    }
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
  toast.timer = setTimeout(() => box.classList.remove("show"), 2600);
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
function statusClass(status) {
  if (status === "Партнёр") return "partner";
  if (status === "Связался" || status === "Переговоры") return "contact";
  if (status === "Проверен") return "review";
  return "";
}
function normalizedPhone(value = "") {
  let digits = String(value).replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) digits = "7" + digits.slice(1);
  if (digits.length === 10) digits = "7" + digits;
  return digits.length >= 10 && digits.length <= 15 ? digits : "";
}
function normalizedText(value = "") {
  return String(value).toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/gi, " ").trim();
}
function leadDuplicate(candidate) {
  const candidateUrl = safeUrl(candidate.sourceUrl);
  const candidatePhone = normalizedPhone(candidate.phone);
  const candidateName = normalizedText(candidate.name);
  return state.leads.find((item) => {
    const sameUrl = candidateUrl && safeUrl(item.sourceUrl) === candidateUrl;
    const samePhone = candidatePhone && normalizedPhone(item.phone) === candidatePhone;
    const sameNamePlace = candidateName && candidateName === normalizedText(item.name) &&
      normalizedText(candidate.city || "") === normalizedText(item.city || "") &&
      normalizedText(candidate.region || "") === normalizedText(item.region || "");
    return sameUrl || samePhone || sameNamePlace;
  });
}
function renderReminders() {
  const today = new Date().toISOString().slice(0, 10);
  const rows = state.leads.filter((lead) => lead.reminderDate && lead.reminderDate <= today)
    .sort((a,b) => a.reminderDate.localeCompare(b.reminderDate));
  const box = $("#reminders-list");
  if (!box) return;
  box.innerHTML = rows.length ? rows.map((lead) =>
    '<div class="reminder-item ' + (lead.reminderDate < today ? 'overdue' : '') + '"><span class="reminder-date">' + (lead.reminderDate < today ? 'Просрочено' : 'Сегодня') + '</span><b>' + escapeHtml(lead.name) + '</b><small>' + escapeHtml(lead.reminderDate) + '</small><button type="button" data-edit="' + escapeHtml(lead.id) + '">Открыть</button></div>'
  ).join('') : '<span class="reminders-empty">Нет контактов на сегодня. Добавь дату напоминания в карточке продавца.</span>';
  const lastNotice = sessionStorage.getItem("sever-reminder-notice");
  if (rows.length && lastNotice !== today) {
    toast("Напоминания: " + rows.length + " продавец(ов) ждут контакта.");
    sessionStorage.setItem("sever-reminder-notice", today);
  }
}
function renderComparePanel() {
  state.compareIds = state.compareIds.filter((id) => state.leads.some((lead) => lead.id === id)).slice(0, 3);
  const panel = $("#compare-panel");
  const count = $("#compare-count");
  if (count) count.textContent = state.compareIds.length;
  if (!panel) return;
  panel.hidden = !state.compareIds.length;
  const rows = state.compareIds.map((id) => state.leads.find((lead) => lead.id === id)).filter(Boolean);
  const fields = [
    ["Категория", (x) => x.category || x.products || "Не указана"],
    ["Регион", (x) => [x.city,x.region].filter(Boolean).join(", ") || "Не указан"],
    ["Тип", (x) => x.sellerType || "Не определён"],
    ["Активность", (x) => activityInfo(x.lastActivityDate || x.listingDate || x.sourceDate).label],
    ["Контакты", (x) => [x.phone,x.social].filter(Boolean).join(" · ") || "Не найдены"],
    ["Рассрочка", (x) => x.installment || "Не проверено"],
    ["Заполненность", (x) => { const p=profileCompleteness(x); return p.score + "/" + p.total; }],
    ["Статус", (x) => x.status || "Найден"]
  ];
  $("#compare-content").innerHTML = rows.length ? '<div class="compare-grid">' + rows.map((lead) =>
    '<article class="compare-card"><div class="compare-card-head">' + sellerAvatarMarkup([lead.category,lead.sellerType].join(" ")) + '<div><b>' + escapeHtml(lead.name) + '</b><small>' + escapeHtml(lead.sourceName || domainName(lead.sourceUrl || "")) + '</small></div><button type="button" data-toggle-compare="' + escapeHtml(lead.id) + '" aria-label="Убрать из сравнения">×</button></div>' +
    fields.map(([label, getter]) => '<div class="compare-row"><span>' + label + '</span><b>' + escapeHtml(getter(lead)) + '</b></div>').join('') +
    '<a href="' + escapeHtml(safeUrl(lead.sourceUrl)) + '" target="_blank" rel="noopener">Открыть источник ↗</a></article>'
  ).join('') + '</div>' : '<span class="reminders-empty">Выбери продавцов кнопкой «Сравнить».</span>';
}
function toggleFavorite(id) {
  const lead = state.leads.find((item) => item.id === id);
  if (!lead) return;
  lead.favorite = !lead.favorite;
  save();
  refresh();
  toast(lead.favorite ? "Добавлено в избранное." : "Убрано из избранного.");
}
function toggleCompare(id) {
  if (state.compareIds.includes(id)) state.compareIds = state.compareIds.filter((item) => item !== id);
  else {
    if (state.compareIds.length >= 3) { toast("Для сравнения можно выбрать не больше трёх продавцов."); return; }
    state.compareIds.push(id);
  }
  localStorage.setItem(COMPARE_KEY, JSON.stringify(state.compareIds));
  renderLeads();
  renderComparePanel();
}
function renderStats() {
  const total = state.leads.length;
  const fresh = state.leads.filter((x) => activityInfo(x.lastActivityDate || x.listingDate || x.sourceDate).state === "fresh").length;
  const stale = state.leads.filter((x) => activityInfo(x.lastActivityDate || x.listingDate || x.sourceDate).state === "stale").length;
  const unknown = state.leads.filter((x) => activityInfo(x.lastActivityDate || x.listingDate || x.sourceDate).state === "unknown").length;
  const partners = state.leads.filter((x) => x.status === "Партнёр").length;
  $("#stat-total").textContent = total;
  $("#stat-check").textContent = fresh;
  $("#stat-contact").textContent = stale;
  $("#stat-partners").textContent = partners;
  if ($("#stat-unknown")) $("#stat-unknown").textContent = unknown;
  if ($("#stat-favorites")) $("#stat-favorites").textContent = state.leads.filter((x) => x.favorite).length;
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
    '<article class="seller-mini-card"><div class="seller-mini-top">' + sellerAvatarMarkup([lead.sellerType,lead.category,lead.products,lead.name].join(" ")) + favoriteButtonMarkup(lead) + '<span class="status-pill ' + statusClass(lead.status) + '">' + escapeHtml(lead.status) + '</span></div><h3>' + escapeHtml(lead.name) + '</h3><p>' + escapeHtml(lead.category || lead.products || "Товар не указан") + '</p><small>' + escapeHtml(lead.city || "Город не указан") + ' · ' + escapeHtml(lead.region || "Регион не указан") + '</small>' + profileCompletenessMarkup(lead) + activityMarkup(lead.lastActivityDate || lead.listingDate || lead.sourceDate, lead.activityEvidence || "") + contactActionLinks(lead) + '<div class="seller-mini-footer"><button data-edit="' + escapeHtml(lead.id) + '">Карточка</button><button data-message-id="' + escapeHtml(lead.id) + '">Написать</button></div></article>'
  ).join("") : '<div class="empty-state"><b>Пока нет продавцов</b><small>Выполни поиск по товару.</small></div>';
}
function renderDirectorySources() {
  $("#directory-sources").innerHTML = SOURCES.map((source) => sourceCard(source, "", "")).join("");
}
function renderLeads() {
  const q = $("#filter-text").value.trim().toLowerCase();
  const region = $("#filter-region").value;
  const category = $("#filter-category").value;
  const status = $("#filter-status").value;
  const activityFilter = $("#filter-activity")?.value || "";
  const filtered = state.leads.filter((lead) => {
    const haystack = [lead.name, lead.category, lead.region, lead.city, lead.products, lead.address, lead.phone, lead.notes, lead.installmentDetails, lead.sellerType].join(" ").toLowerCase();
    const activity = activityInfo(lead.lastActivityDate || lead.listingDate || lead.sourceDate);
    return (!q || haystack.includes(q)) && (!region || lead.region === region) &&
      (!category || lead.category === category) && (!status || lead.status === status) &&
      (!activityFilter || activity.state === activityFilter) && (!state.favoritesOnly || lead.favorite);
  });
  $("#visible-count").textContent = filtered.length + " из " + state.leads.length + " записей";
  $("#lead-list").innerHTML = filtered.length ? filtered.map((lead) => {
    const source = safeUrl(lead.sourceUrl);
    return '<article class="lead-card">' +
      '<div class="lead-card-head"><div class="lead-person-title">' + sellerAvatarMarkup([lead.sellerType,lead.category,lead.products,lead.name].join(" ")) + '<div class="lead-title"><h3>' + escapeHtml(lead.name) + '</h3><p>' + escapeHtml(lead.category) + ' · ' + escapeHtml(lead.city || "Город не указан") + ' · ' + escapeHtml(lead.region || "Регион не указан") + '</p></div></div><div class="lead-card-tools">' + favoriteButtonMarkup(lead) + '<span class="status-pill ' + statusClass(lead.status) + '">' + escapeHtml(lead.status) + '</span></div></div>' +
      profileCompletenessMarkup(lead) + activityMarkup(lead.lastActivityDate || lead.listingDate || lead.sourceDate, lead.activityEvidence || "") + historyMarkup(lead) +
      '<div class="lead-tags"><span class="lead-tag">' + escapeHtml(lead.sellerType || "Тип не указан") + '</span><span class="lead-tag">Рассрочка: ' + escapeHtml(lead.installment || "Не проверено") + '</span><span class="lead-tag">Шариат: ' + escapeHtml(lead.sharia || "Не проверено") + '</span>' +
      (lead.commission ? '<span class="lead-tag">Комиссия: ' + escapeHtml(lead.commission) + '%</span>' : '<span class="lead-tag">Комиссия не согласована</span>') + '</div>' +
      '<div class="lead-meta"><div><span>ЧТО ПРОДАЮТ</span><b>' + escapeHtml(lead.products || "Нужно уточнить") + '</b></div><div><span>АДРЕС</span><b>' + escapeHtml(lead.address || "Не указан") + '</b></div><div><span>ДЕЛОВОЙ КОНТАКТ</span><b>' + escapeHtml(lead.phone || lead.social || "Не подтверждён") + '</b></div><div><span>ИСТОЧНИК</span><b>' + escapeHtml(lead.sourceName || "Ссылка продавца") + '</b></div></div>' +
      contactActionLinks(lead) +
      '<div class="lead-actions">' + compareButtonMarkup(lead) + '<button class="edit-lead" data-edit="' + escapeHtml(lead.id) + '">Изменить</button><button class="edit-lead" data-message-id="' + escapeHtml(lead.id) + '">Написать</button><button class="delete-lead" data-delete="' + escapeHtml(lead.id) + '">Удалить</button></div>' +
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

function contactLabel(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    if (host === "wa.me" || host.includes("whatsapp")) return "WhatsApp";
    if (host === "t.me" || host.endsWith("telegram.me")) return "Telegram";
    if (host.includes("instagram.com")) return "Instagram";
    if (host === "vk.com" || host.endsWith(".vk.com")) return "ВКонтакте";
    if (host.includes("avito.ru")) return "Объявление Avito";
    if (host.includes("berkat.ru")) return "Объявление Berkat";
    if (host.includes("youla.ru")) return "Объявление Юла";
    return host.replace(/^m\./, "");
  } catch { return "Открыть ссылку"; }
}
function findPublicSocialUrls(markdown = "") {
  const matches = String(markdown).match(/https?:\/\/[^\s<>"')]+/gi) || [];
  const allowed = matches.map((value) => value.replace(/[.,;]+$/, "")).filter((value) => {
    try {
      const host = new URL(value).hostname.replace(/^www\./, "");
      return ["wa.me","t.me","telegram.me","instagram.com","vk.com"].some((domain) => host === domain || host.endsWith("." + domain));
    } catch { return false; }
  });
  return [...new Set(allowed.map((url) => safeUrl(url)).filter(Boolean))].slice(0, 6);
}

const RU_MONTHS = { "января":0,"январь":0,"февраля":1,"февраль":1,"марта":2,"март":2,"апреля":3,"апрель":3,"мая":4,"май":4,"июня":5,"июнь":5,"июля":6,"июль":6,"августа":7,"август":7,"сентября":8,"сентябрь":8,"октября":9,"октябрь":9,"ноября":10,"ноябрь":10,"декабря":11,"декабрь":11 };
const EN_MONTHS = { january:0,february:1,march:2,april:3,may:4,june:5,july:6,august:7,september:8,sept:8,october:9,november:10,december:11,jan:0,feb:1,mar:2,apr:3,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11 };
function localDateISO(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
function parseActivityDate(value) {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "number") {
    const ms = value > 1000000000000 ? value : value * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? "" : localDateISO(d);
  }
  const raw = String(value).trim();
  if (!raw) return "";
  const lower = raw.toLowerCase().replace(/ё/g,"е");
  const now = new Date();
  const relative = lower.match(/(сегодня|today|вчера|yesterday|позавчера|(\d+)\s*(минут|мин|час|ч\b|дн|день|дня|дней|недел|нед|месяц|мес|год|лет)|(\d+)\s*(minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)\s+ago)/i);
  if (relative) {
    let days = 0;
    if (/вчера|yesterday/.test(lower)) days = 1;
    else if (/позавчера/.test(lower)) days = 2;
    else if (relative[2]) {
      const n = Number(relative[2]), unit = relative[3] || "";
      if (/час|мин|\bч\b|минут/.test(unit)) days = 0;
      else if (/нед/.test(unit)) days = n * 7;
      else if (/месяц|мес/.test(unit)) days = n * 30;
      else if (/год|лет/.test(unit)) days = n * 365;
      else days = n;
    } else if (relative[4]) {
      const n = Number(relative[4]), unit = relative[5] || "";
      days = /hour|hr|min/.test(unit) ? 0 : /week/.test(unit) ? n * 7 : /month/.test(unit) ? n * 30 : /year/.test(unit) ? n * 365 : n;
    }
    now.setDate(now.getDate() - days);
    return localDateISO(now);
  }
  const iso = raw.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) return iso[1] + "-" + String(iso[2]).padStart(2,"0") + "-" + String(iso[3]).padStart(2,"0");
  const numeric = raw.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2})\b/);
  if (numeric) return numeric[3] + "-" + String(numeric[2]).padStart(2,"0") + "-" + String(numeric[1]).padStart(2,"0");
  const ru = raw.match(/\b(\d{1,2})\s+(января|январь|февраля|февраль|марта|март|апреля|апрель|мая|май|июня|июнь|июля|июль|августа|август|сентября|сентябрь|октября|октябрь|ноября|ноябрь|декабря|декабрь)\s+(20\d{2})\b/i);
  if (ru) return ru[3] + "-" + String(RU_MONTHS[ru[2].toLowerCase()]+1).padStart(2,"0") + "-" + String(ru[1]).padStart(2,"0");
  const en = raw.match(/\b(january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\s+(\d{1,2})(?:,)?\s+(20\d{2})\b/i);
  if (en) return en[3] + "-" + String(EN_MONTHS[en[1].toLowerCase()]+1).padStart(2,"0") + "-" + String(en[2]).padStart(2,"0");
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed) && /20\d{2}/.test(raw)) return localDateISO(new Date(parsed));
  return "";
}
function extractActivityFromText(text) {
  const lines = String(text || "").split(/\r?\n/).map((line) => line.replace(/[*_\x60]/g,"").trim()).filter(Boolean);
  const label = /(?:опубликован[оа]?|дата публикации|обновлен[оа]?|дата обновления|добавлен[оа]?|размещен[оа]?|последн(?:яя|ей) публикац|дата поста|posted|published|updated|last post|last active|last updated)\s*[:—–-]?\s*(.{1,100})/i;
  for (const line of lines.slice(0,180)) {
    const match = line.match(label);
    if (match) {
      const date = parseActivityDate(match[1]);
      if (date) return { date, evidence: line.slice(0,180) };
    }
  }
  for (const line of lines.slice(0,100)) {
    if (!/\b(?:20\d{2}|\d+\s+(?:дн|days?|weeks?|months?)|сегодня|вчера|today|yesterday|ago)\b/i.test(line)) continue;
    const date = parseActivityDate(line);
    if (date) return { date, evidence: line.slice(0,180) };
  }
  return { date:"", evidence:"" };
}
function activityWindowDays() {
  const value = $("#activity-window")?.value || "90";
  return value === "any" ? 0 : Math.max(1, Number(value) || 90);
}
function activityInfo(value) {
  const iso = parseActivityDate(value);
  if (!iso) return { state:"unknown", date:"", days:null, label:"Дата не найдена" };
  const date = new Date(iso + "T12:00:00");
  if (Number.isNaN(date.getTime())) return { state:"unknown", date:"", days:null, label:"Дата не найдена" };
  const today = new Date(); today.setHours(0,0,0,0);
  const days = Math.floor((today - new Date(date.getFullYear(),date.getMonth(),date.getDate())) / 86400000);
  if (days < 0) return { state:"unknown", date:iso, days, label:"Дата требует проверки" };
  const limit = activityWindowDays() || 90;
  const formatted = new Intl.DateTimeFormat("ru-RU",{day:"2-digit",month:"short",year:"numeric"}).format(date);
  return { state:days <= limit ? "fresh" : "stale", date:iso, days, label:(days <= limit ? "Свежая публикация · " : "Старая публикация · ") + formatted, age:days === 0 ? "сегодня" : days === 1 ? "вчера" : days + " дн. назад" };
}
function resultActivity(result) {
  const meta = result?.metadata || result?.meta || {};
  const candidates = [result?.activityDate,result?.publishedDate,result?.date,result?.published_at,meta?.publishedDate,meta?.datePublished,meta?.publishedTime,meta?.lastModified,meta?.updatedAt,meta?.date];
  for (const candidate of candidates) {
    const date = parseActivityDate(candidate);
    if (date) return { date, evidence:"Дата из метаданных публичной страницы" };
  }
  return extractActivityFromText([result?.title || "",result?.description || "",result?.markdown || ""].join("\n"));
}
function activityMarkup(value, evidence = "") {
  const info = activityInfo(value);
  const icon = info.state === "fresh" ? "🟢" : info.state === "stale" ? "🟠" : "⚪";
  const label = info.state === "fresh" ? info.label + " · " + info.age : info.state === "stale" ? info.label + " · " + info.age : info.label;
  return '<div class="activity-block"><span class="activity-pill ' + info.state + '">' + icon + " " + escapeHtml(label) + '</span>' +
    (evidence ? '<small class="activity-evidence">' + escapeHtml(evidence) + '</small>' : '') + '</div>';
}

function contactActionLinks(item = {}) {
  const actions = [];
  const added = new Set();
  const add = (url, label, type = "") => {
    const safe = safeUrl(url);
    if (!safe || added.has(safe)) return;
    added.add(safe);
    const icon = /wa\.me|whatsapp/i.test(safe) ? "🟢 " : /t\.me|telegram/i.test(safe) ? "✈️ " : /instagram/i.test(safe) ? "📸 " : /vk\.com/i.test(safe) ? "🔵 " : /avito/i.test(safe) ? "🟠 " : /berkat/i.test(safe) ? "🛍️ " : "↗ ";
    const channelType = /instagram/i.test(safe) ? "instagram" : /t\.me|telegram/i.test(safe) ? "telegram" : /vk\.com/i.test(safe) ? "vk" : /avito/i.test(safe) ? "avito" : type;
    actions.push('<a class="contact-chip ' + channelType + '" href="' + escapeHtml(safe) + '" target="_blank" rel="noopener noreferrer">' + icon + escapeHtml(label) + ' ↗</a>');
  };
  const phone = normalizedPhone(item.phone || "");
  if (phone) {
    actions.push('<a class="contact-chip phone" href="tel:+' + phone + '">📞 Позвонить</a>');
    add("https://wa.me/" + phone, "WhatsApp", "whatsapp");
  }
  const candidates = [...(Array.isArray(item.socialUrls) ? item.socialUrls : []), item.contact || ""];
  candidates.forEach((url) => add(url, contactLabel(url), /wa\.me|whatsapp/i.test(url) ? "whatsapp" : "social"));
  const handle = String(item.social || "").trim().replace(/^@/, "");
  const channel = String(item.preferredChannel || "").toLowerCase();
  if (handle) {
    if (channel === "instagram") add("https://www.instagram.com/" + encodeURIComponent(handle) + "/", "Instagram", "social");
    if (channel === "telegram") add("https://t.me/" + encodeURIComponent(handle), "Telegram", "social");
    if (channel === "vk") add("https://vk.com/" + encodeURIComponent(handle), "ВКонтакте", "social");
  }
  const source = safeUrl(item.sourceUrl || "");
  if (source) add(source, contactLabel(source), "listing");
  return actions.length ? '<div class="contact-actions">' + actions.join("") + '</div>' : '<div class="contact-actions empty-contact"><span>Прямой контакт пока не указан</span></div>';
}

function setDiscoveryStatus(text, tone = "") {
  const el = $("#discovery-status");
  el.textContent = text;
  el.className = "discovery-status" + (tone ? " " + tone : "");
}
function selectedSources() {
  return [...document.querySelectorAll("[data-search-source]:checked")].map((el) => el.dataset.searchSource);
}
function selectedDomains(sourceIds) {
  return [...new Set(sourceIds.flatMap((id) => SOURCE_DOMAINS[id] || []))];
}
function expandTerms(product) {
  const normalized = normalizedText(product);
  for (const group of TERM_VARIANTS) {
    if (group.some((term) => normalized.includes(normalizedText(term)))) {
      return [...new Set([product, ...group])].slice(0, 6);
    }
  }
  return [product, product + " на заказ", product + " магазин", product + " продажа"];
}
function buildSearchTasks(product, geography, sellerType, mode, domains) {
  const variants = expandTerms(product);
  const base = product + " " + sellerType + " " + geography + " " + SELLER_TERMS;
  if (mode === "quick") {
    return [{ query: product + " " + geography + " продавец объявление", domains, label: "Быстрый поиск" }];
  }
  if (mode === "deep") {
    const marketDomains = domains.filter((d) => ["avito.ru", "berkat.ru", "kavkaz-market.ru", "kupitak.ru", "govzal.ru"].includes(d));
    const socialDomains = domains.filter((d) => ["vk.com", "t.me", "instagram.com", "ok.ru"].includes(d));
    const tasks = [];
    if (marketDomains.length) tasks.push({ query: product + " продаю продам магазин " + geography, domains: marketDomains, label: "Объявления и маркетплейсы", scrape: true });
    if (marketDomains.length) tasks.push({ query: variants.slice(0, 4).join(" OR ") + " производитель на заказ " + geography, domains: marketDomains, label: "Магазины и производители" });
    if (socialDomains.length) tasks.push({ query: product + " магазин продавец " + geography, domains: socialDomains, label: "Социальные сети", scrape: true });
    return tasks.length ? tasks.slice(0, 4) : [{ query: base, domains, label: "Глубокий поиск" }];
  }
  return [
    { query: base, domains, label: "Умный поиск продавцов" },
    { query: variants.slice(0, 4).join(" OR ") + " частные объявления магазин " + geography, domains, label: "Умный поиск объявлений" }
  ];
}
function domainName(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "Источник"; }
}
function normalizePublicPhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) return "+7" + digits.slice(1);
  if (digits.length === 11 && digits.startsWith("7")) return "+" + digits;
  if (digits.length === 10) return "+7" + digits;
  return "";
}
function extractPublicPhone(markdown = "") {
  const lines = String(markdown).split(/\r?\n/);
  const phonePattern = /(?:\+?7|8)[\s().-]*\d{3}[\s().-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}|(?:\+?7|8)\d{10}/g;
  const preferred = lines.filter((line) => /телефон|тел\.?|whatsapp|ватсап|вацап|wa\.me|по вопросам|для заказа|звонить|номер магазина|контакт/i.test(line));
  for (const line of [...preferred, ...lines]) {
    const matches = line.match(phonePattern) || [];
    for (const match of matches) {
      const phone = normalizePublicPhone(match);
      if (phone) return phone;
    }
    const wa = line.match(/wa\.me\/(?:\+)?(\d{10,15})/i);
    if (wa) {
      const phone = normalizePublicPhone(wa[1]);
      if (phone) return phone;
    }
  }
  return "";
}
function extractSocialContact(markdown = "") {
  const text = String(markdown);
  const whatsapp = text.match(/https?:\/\/(?:www\.)?wa\.me\/(?:\+)?(\d{10,15})/i);
  if (whatsapp) return { contact: "https://wa.me/" + whatsapp[1], social: "", preferredChannel: "whatsapp" };
  const instagram = text.match(/https?:\/\/(?:www\.)?instagram\.com\/([a-z0-9._]{2,30})/i);
  if (instagram && !["p", "reel", "stories", "explore"].includes(instagram[1].toLowerCase())) {
    return { contact: "https://www.instagram.com/" + instagram[1] + "/", social: "@" + instagram[1], preferredChannel: "instagram" };
  }
  const telegram = text.match(/https?:\/\/(?:www\.)?t\.me\/([a-z0-9_]{3,32})/i);
  if (telegram && !["s", "joinchat", "addstickers"].includes(telegram[1].toLowerCase())) {
    return { contact: "https://t.me/" + telegram[1], social: "@" + telegram[1], preferredChannel: "telegram" };
  }
  const vk = text.match(/https?:\/\/(?:www\.)?vk\.com\/([a-z0-9_.]{3,40})/i);
  if (vk) return { contact: "https://vk.com/" + vk[1], social: "@" + vk[1], preferredChannel: "vk" };
  return { contact: "", social: "", preferredChannel: "" };
}
function extractAddress(markdown = "") {
  const lines = String(markdown).split(/\r?\n/).map((line) => line.replace(/^#+\s*/, "").replace(/[*_]/g, "").trim()).filter(Boolean);
  const line = lines.find((item) => /адрес\s*:|находимся\s+(?:по адресу|в|на)|наш магазин находится|г\.?\s*[А-ЯЁ][а-яё-]+[, ]/i.test(item) && item.length < 220);
  return line ? line.replace(/\s+/g, " ").slice(0, 220) : "";
}
function extractInstallment(markdown = "") {
  const lines = String(markdown).split(/\r?\n/).map((line) => line.replace(/[*_]/g, "").trim()).filter(Boolean);
  const hits = lines.filter((line) => /рассрочк|оплата частями|без банка|без взноса|первоначальн|переплат|платежей в месяц|ежемесячн/i.test(line)).slice(0, 4);
  return hits.join(" ").slice(0, 650);
}
function detectRegionAndCity(text = "") {
  const value = String(text).toLowerCase();
  const maps = [
    ["Ингушетия", REGION_CITIES["Ингушетия"]],
    ["Чечня", REGION_CITIES["Чечня"]],
    ["Дагестан", REGION_CITIES["Дагестан"]]
  ];
  for (const [region, cities] of maps) {
    const city = cities.find((item) => value.includes(item.toLowerCase()));
    if (city) return { region, city };
  }
  if (/ингушет/i.test(value)) return { region: "Ингушетия", city: "" };
  if (/чечен|гр\.?\s*чечн/i.test(value)) return { region: "Чечня", city: "" };
  if (/дагестан/i.test(value)) return { region: "Дагестан", city: "" };
  return { region: "", city: "" };
}
function sellerTypeFromResult(title = "", description = "") {
  const text = (title + " " + description).toLowerCase();
  if (/изготов|производ|на заказ|цех|сварк|фабрик/.test(text)) return "Производитель";
  if (/магазин|салон|торговый центр|склад|оптов/.test(text)) return "Магазин";
  if (/мастер|ремонт|установк|монтаж|услуг/.test(text)) return "Мастерская / услуги";
  if (/продаю|продам|куплю|объявлени/.test(text)) return "Частное объявление";
  return "Не определён";
}
function scoreResult(result, product, geography) {
  const text = normalizedText((result.title || "") + " " + (result.description || ""));
  let score = 0;
  if (normalizedText(product).split(" ").some((word) => word.length > 2 && text.includes(word))) score += 3;
  if (["продаю", "продам", "магазин", "производ", "изготов", "на заказ", "наличии", "доставка"].some((word) => text.includes(word))) score += 2;
  if (["ингушетия", "чечня", "дагестан", "назрань", "магас", "сунжа", "грозный", "махачкала", "гудермес"].some((word) => text.includes(word))) score += 2;
  if (normalizedText(geography).split(" ").some((word) => word.length > 3 && text.includes(word))) score += 1;
  return score;
}
function renderDiscoveryResults() {
  const rawRows = state.discoveryResults;
  const hideStale = $("#hide-stale-results")?.checked ?? true;
  const showUnknown = $("#show-unknown-results")?.checked ?? true;
  const onlyContacts = $("#only-contact-results")?.checked ?? false;
  const rows = rawRows.map((result,index) => ({ result,index,activity:activityInfo(result.activityDate),phone:extractPublicPhone(result.markdown),social:extractSocialContact(result.markdown) }))
    .filter((row) => !(hideStale && row.activity.state === "stale"))
    .filter((row) => showUnknown || row.activity.state !== "unknown")
    .filter((row) => !onlyContacts || row.phone || row.social.social || row.social.contact || (row.result.socialUrls || []).length);
  const sort = $("#sort-results")?.value || "relevance";
  if (sort === "newest") rows.sort((a,b) => (b.activity.date || "").localeCompare(a.activity.date || ""));
  else if (sort === "contacts") rows.sort((a,b) => Number(Boolean(b.phone || b.social.contact || b.social.social)) - Number(Boolean(a.phone || a.social.contact || a.social.social)) || b.result.score-a.result.score);
  else rows.sort((a,b) => b.result.score-a.result.score);
  $("#search-count").textContent = rows.length + " ИЗ " + rawRows.length;
  if (!rows.length) {
    $("#live-results").innerHTML = '<div class="empty-state"><span>⌕</span><b>По текущим настройкам ничего не осталось</b><small>Попробуй увеличить период активности, показать результаты без даты или отключить фильтр контактов.</small></div>';
    return;
  }
  $("#live-results").innerHTML = rows.map(({result,index,activity,phone,social}) => {
    const domain = domainName(result.url);
    const fullText = [result.title, result.description, result.markdown].join("\n");
    const kind = sellerTypeFromResult(result.title, fullText);
    const inferred = detectRegionAndCity(fullText);
    const region = inferred.region || ($("#query-region").value !== "all" ? $("#query-region").value : "Регион не подтверждён");
    const address = extractAddress(result.markdown);
    const installment = extractInstallment(result.markdown);
    const socialUrls = result.socialUrls || findPublicSocialUrls(result.markdown);
    const hasDetails = Boolean(result.markdown);
    return '<article class="discovery-card">' +
      '<div class="discovery-top"><div class="discovery-person">' + sellerAvatarMarkup([kind,result.title].join(" ")) + '<span class="discovery-domain">' + escapeHtml(domain) + '</span></div><span class="status-pill review">' + (hasDetails ? "Страница прочитана" : "Найдено в открытом поиске") + '</span></div>' +
      '<h3>' + escapeHtml(result.title || "Без заголовка") + '</h3>' +
      '<p>' + escapeHtml(result.description || (hasDetails ? result.markdown.slice(0, 420) : "Сниппет не предоставлен. Открой оригинал и проверь данные.")) + '</p>' +
      activityMarkup(result.activityDate, result.activityEvidence) +
      '<div class="discovery-meta"><span>' + escapeHtml(kind) + '</span><span>' + escapeHtml(region) + '</span>' +
      (inferred.city ? '<span>📍 ' + escapeHtml(inferred.city) + '</span>' : '') +
      (phone ? '<span>📞 ' + escapeHtml(phone) + '</span>' : '') +
      (address ? '<span>Адрес: ' + escapeHtml(address) + '</span>' : '') +
      (installment ? '<span>Рассрочка упоминается продавцом</span>' : '') +
      '</div>' +
      profileCompletenessMarkup({category:$("#query-product").value,region:inferred.region,city:inferred.city,sourceUrl:result.url,phone,social:social.social,contact:social.contact,socialUrls,lastActivityDate:result.activityDate,sellerType:kind,address}) +
      '<div class="discovery-contacts">' + contactActionLinks({ phone, contact:social.contact, social:social.social, preferredChannel:social.preferredChannel, socialUrls, sourceUrl:result.url }) + '</div>' +
      (installment ? '<p class="extracted-note"><b>Текст о рассрочке:</b> ' + escapeHtml(installment) + '</p>' : '') +
      '<div class="discovery-actions"><button type="button" data-message-result="' + index + '">✉ Подготовить сообщение</button><button type="button" class="save-result" data-save-result="' + index + '">＋ В мою базу</button></div>' +
      '</article>';
  }).join("");
}
function buildFallbackLinks(product, region, city, sourceIds) {
  const regionText = region === "all" ? "Ингушетия Чечня Дагестан" : region;
  const geography = [city, regionText, "Россия"].filter(Boolean).join(" ");
  const base = product + " " + geography;
  const cards = [];
  if (sourceIds.includes("avito")) {
    cards.push({ name: "Авито — внутренняя выдача", symbol: "А", badge: "АВИТО", desc: "Открой выдачу Авито. Регион и категорию можно уточнить внутри площадки.", url: "https://www.avito.ru/rossiya?q=" + encodeURIComponent(base) });
    cards.push({ name: "Авито — поиск по индексу", symbol: "А", badge: "ПОИСК", desc: "Поиск по публичным страницам Avito, которые попали в веб-индекс.", url: searchUrl("site:avito.ru " + base + " продаю магазин") });
  }
  if (sourceIds.includes("berkat")) {
    cards.push({ name: "Berkat — объявления", symbol: "Б", badge: "БЕРКАТ", desc: "Внутренний каталог Беркат. Используй строку поиска на самом сайте.", url: "https://m.berkat.ru/" });
    cards.push({ name: "Berkat — поиск по объявлениям", symbol: "Б", badge: "ПОИСК", desc: "Поиск по публичным страницам объявлений Berkat.", url: searchUrl("site:berkat.ru " + base + " продаю продам") });
  }
  if (sourceIds.includes("vk")) {
    cards.push({ name: "VK — сообщества и объявления", symbol: "VK", badge: "VK", desc: "Индексируемые публичные страницы, группы и объявления.", url: searchUrl("site:vk.com " + base + " магазин продавец") });
    cards.push({ name: "Berkat — VK", symbol: "VK", badge: "ГРУППА", desc: "Публичная группа Беркат и связанные объявления.", url: "https://vk.com/Berkat" });
  }
  if (sourceIds.includes("telegram")) {
    cards.push({ name: "Telegram — публичные каналы", symbol: "TG", badge: "TELEGRAM", desc: "Публичные каналы и группы по товару и региону.", url: searchUrl("site:t.me " + base + " продаю") });
    cards.push({ name: "Авито Чечня / Ингушетия", symbol: "TG", badge: "ГРУППА", desc: "Публичная группа объявлений по Чечне и Ингушетии.", url: "https://t.me/awito95_06" });
  }
  if (sourceIds.includes("instagram")) {
    cards.push({ name: "Instagram — бизнес-страницы", symbol: "IG", badge: "INSTAGRAM", desc: "Индексируемые публичные профили магазинов и производителей.", url: searchUrl("site:instagram.com " + base + " магазин") });
  }
  if (sourceIds.includes("youla")) {
    cards.push({ name: "Юла — объявления", symbol: "Ю", badge: "ЮЛА", desc: "Частные объявления и магазины. Поиск по публичным страницам площадки.", url: searchUrl("site:youla.ru " + base + " продаю") });
  }
  if (sourceIds.includes("other")) {
    cards.push({ name: "Kavkaz Market", symbol: "К", badge: "МАРКЕТПЛЕЙС", desc: "Региональные объявления и магазины.", url: "https://kavkaz-market.ru/" });
    cards.push({ name: "КупиТак — партнёры", symbol: "КТ", badge: "КАТАЛОГ", desc: "Каталог партнёров. Коммерческое использование данных — только с разрешением.", url: "https://kupitak.ru/partners" });
    cards.push({ name: "Govzal", symbol: "G", badge: "КАТАЛОГ", desc: "Каталог магазинов и местных производителей.", url: "https://govzal.ru/stores" });

  }
  $("#search-count-links").textContent = cards.length + " ССЫЛОК";
  $("#search-links").innerHTML = cards.map((x) => sourceCard(x, x.desc, x.url)).join("");
}
async function runFirecrawlSearch(task, limit, apiKey, activityDays = 90) {
  const payload = { query: task.query, limit, sources: ["web"], location: "Russia" };
  if (activityDays) {
    const to = localDateISO(new Date());
    const from = localDateISO(new Date(Date.now() - activityDays * 86400000));
    payload.date = { from, to };
  } else {
    payload.tbs = "sbd:1";
  }
  if (task.domains?.length) payload.includeDomains = task.domains;
  if (task.scrape) payload.scrapeOptions = { formats: ["markdown", "links"] };
  const headers = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = "Bearer " + apiKey;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(FIRECRAWL_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
      mode: "cors"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
      const detail = data.error || data.message || ("HTTP " + response.status);
      throw new Error(String(detail).slice(0, 220));
    }
    if (Array.isArray(data.data?.web)) return data.data.web;
    if (Array.isArray(data.data)) return data.data;
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
async function generateSearch() {
  if (state.searchBusy) return;
  const product = $("#query-product").value.trim();
  if (!product) {
    toast("Напиши товар или услугу: например, ворота, телефон, обувь.");
    $("#query-product").focus();
    return;
  }
  const region = $("#query-region").value;
  const city = $("#query-city").value.trim();
  const sellerType = $("#query-type").value;
  const sourceIds = selectedSources();
  const domains = selectedDomains(sourceIds);
  if (!domains.length) {
    toast("Отметь хотя бы один источник поиска.");
    return;
  }
  const regionText = region === "all" ? "Ингушетия Чечня Дагестан" : region;
  const geography = [city, regionText, "Россия"].filter(Boolean).join(" ");
  const mode = state.searchMode;
  const tasks = buildSearchTasks(product, geography, sellerType, mode, domains);
  const activityDays = activityWindowDays();
  const hideStale = $("#hide-stale-results")?.checked ?? true;
  const searchDateWindow = hideStale ? activityDays : 0;
  if ($("#verify-activity")?.checked && mode !== "deep" && tasks.length) tasks[0].scrape = true;
  state.generatedQuery = product + " " + geography;
  state.searchBusy = true;
  $("#generate-search").disabled = true;
  $("#generate-search").textContent = "ИЩУ ПУБЛИЧНЫЕ ПРЕДЛОЖЕНИЯ…";
  $("#query-summary").textContent = "Ищу: " + state.generatedQuery + ". Режим: " + (mode === "deep" ? "глубокий" : mode === "quick" ? "быстрый" : "умный") + ".";
  $("#live-results").innerHTML = '<div class="empty-state"><span>⌕</span><b>Поиск выполняется</b><small>Ищем публичные страницы и объявления на выбранных источниках.</small></div>';
  setDiscoveryStatus("Запущен поиск по " + domains.length + " доменам. Закрытые и неиндексируемые материалы не доступны.", "loading");
  buildFallbackLinks(product, region, city, sourceIds);
  try {
    const apiKey = localStorage.getItem(FIRECRAWL_KEY) || "";
    const limit = mode === "deep" ? 8 : mode === "quick" ? 8 : 10;
    const batches = await Promise.allSettled(tasks.map((task) =>
      runFirecrawlSearch(task, task.scrape ? Math.min(limit, mode === "deep" ? 5 : 3) : limit, apiKey, searchDateWindow)
    ));
    const all = [];
    let failed = 0;
    batches.forEach((batch) => {
      if (batch.status !== "fulfilled") { failed += 1; return; }
      for (const result of batch.value) {
        const url = safeUrl(result.url);
        if (!url) continue;
        all.push({
          url,
          title: String(result.title || "").slice(0, 240),
          description: String(result.description || result.snippet || "").slice(0, 800),
          markdown: String(result.markdown || result.content || "").slice(0, 16000),
          publishedDate: result.publishedDate || result.date || result.published_at || "",
          metadata: result.metadata || {}
        });
      }
    });
    const unique = new Map();
    all.forEach((item) => {
      const key = item.url.split("#")[0].replace(/\/$/, "");
      if (!unique.has(key)) unique.set(key, item);
      else if (!unique.get(key).markdown && item.markdown) unique.get(key).markdown = item.markdown;
    });
    state.discoveryResults = [...unique.values()]
      .map((item) => {
        const activity = resultActivity(item);
        return { ...item, activityDate: activity.date, activityEvidence: activity.evidence, socialUrls: findPublicSocialUrls(item.markdown), score: scoreResult(item, product, geography) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 40);
    renderDiscoveryResults();
    if (state.discoveryResults.length) {
      setDiscoveryStatus("Найдено " + state.discoveryResults.length + " публичных страниц. Это поисковые результаты, а не подтверждённые продавцы: открой оригинал, проверь актуальность и контакты. " + (failed ? "Часть поисковых запросов не выполнилась." : ""), "loading");
    } else if (failed) {
      setDiscoveryStatus("Автопоиск не ответил из этого браузера или достиг лимита. Используй ссылки ниже. Для увеличения бесплатного лимита можно указать ключ Firecrawl.", "error");
    } else {
      setDiscoveryStatus("По выбранным источникам не найдено результатов. Попробуй более короткий запрос или другой город.");
    }
  } catch (error) {
    state.discoveryResults = [];
    renderDiscoveryResults();
    setDiscoveryStatus("Автопоиск недоступен: " + error.message + ". Используй подготовленные ссылки ниже. Если это ошибка браузера/CORS, ручной поиск всё равно работает.", "error");
  } finally {
    state.searchBusy = false;
    $("#generate-search").disabled = false;
    $("#generate-search").innerHTML = 'Найти продавцов автоматически <b>→</b>';
  }
}
function openModal(lead = null, defaults = {}) {
  state.editingId = lead?.id || null;
  state.pendingSourceName = defaults.sourceName || lead?.sourceName || "";
  state.pendingSourceId = defaults.sourceId || lead?.sourceId || "";
  $("#modal-title").textContent = lead ? "Изменить продавца" : "Новый продавец";
  const values = lead || {
    name: defaults.name || "", category: defaults.category || "", region: defaults.region || "",
    sellerType: defaults.sellerType || "Не определён", city: defaults.city || "",
    products: defaults.products || "", address: defaults.address || "", phone: defaults.phone || "",
    contact: defaults.contact || "", social: defaults.social || "", socialUrls: defaults.socialUrls || [], preferredChannel: defaults.preferredChannel || "", sourceUrl: defaults.sourceUrl || "",
    installment: defaults.installment || "Не проверено", installmentDetails: defaults.installmentDetails || "",
    status: defaults.status || "Найден", commission: "", sharia: "Не проверено", notes: defaults.notes || "",
    lastActivityDate: defaults.lastActivityDate || defaults.listingDate || "", activityEvidence: defaults.activityEvidence || "",
    sourceDate: defaults.sourceDate || "",
    reminderDate: defaults.reminderDate || ""
  };
  const mapping = {
    "lead-id": "id", "lead-name": "name", "lead-category": "category", "lead-region": "region",
    "lead-seller-type": "sellerType", "lead-city": "city", "lead-products": "products",
    "lead-address": "address", "lead-phone": "phone", "lead-contact": "contact", "lead-social": "social",
    "lead-social-links": "socialUrls", "lead-last-activity": "lastActivityDate", "lead-activity-evidence": "activityEvidence",
    "lead-preferred-channel": "preferredChannel", "lead-source": "sourceUrl", "lead-installment": "installment", "lead-installment-details": "installmentDetails",
    "lead-status": "status", "lead-commission": "commission", "lead-sharia": "sharia", "lead-notes": "notes",
    "lead-reminder-date": "reminderDate"
  };
  Object.entries(mapping).forEach(([id, key]) => {
    const field = $("#" + id);
    if (field) field.value = key === "socialUrls" ? (Array.isArray(values[key]) ? values[key].join("\n") : values[key] || "") : (key === "lastActivityDate" ? parseActivityDate(values[key] || values.listingDate || values.sourceDate) : (values[key] ?? ""));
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
  state.pendingSourceName = "";
  state.pendingSourceId = "";
}
function saveLead(event) {
  event.preventDefault();
  const lead = {
    id: state.editingId || uid(),
    name: $("#lead-name").value.trim(),
    category: $("#lead-category").value.trim(),
    region: $("#lead-region").value,
    sellerType: $("#lead-seller-type").value,
    city: $("#lead-city").value.trim(),
    products: $("#lead-products").value.trim(),
    address: $("#lead-address").value.trim(),
    phone: $("#lead-phone").value.trim(),
    contact: $("#lead-contact").value.trim(),
    social: $("#lead-social").value.trim(),
    socialUrls: $("#lead-social-links").value.split(/[\s\n,]+/).map((value) => safeUrl(value.trim())).filter(Boolean),
    lastActivityDate: $("#lead-last-activity").value,
    activityEvidence: $("#lead-activity-evidence").value.trim(),
    preferredChannel: $("#lead-preferred-channel").value,
    sourceUrl: $("#lead-source").value.trim(),
    sourceName: state.pendingSourceName || (state.editingId ? state.leads.find((x) => x.id === state.editingId)?.sourceName : "") || "Добавлено вручную",
    sourceId: state.pendingSourceId || (state.editingId ? state.leads.find((x) => x.id === state.editingId)?.sourceId : "") || "",
    installment: $("#lead-installment").value,
    installmentDetails: $("#lead-installment-details").value.trim(),
    status: $("#lead-status").value,
    reminderDate: $("#lead-reminder-date").value,
    commission: $("#lead-commission").value.trim(),
    sharia: $("#lead-sharia").value,
    notes: $("#lead-notes").value.trim(),
    createdAt: state.editingId ? (state.leads.find((x) => x.id === state.editingId)?.createdAt || new Date().toISOString().slice(0,10)) : new Date().toISOString().slice(0,10),
    favorite: Boolean(state.editingId && state.leads.find((x) => x.id === state.editingId)?.favorite),
    history: (() => {
      const old = state.editingId ? state.leads.find((x) => x.id === state.editingId) : null;
      const history = Array.isArray(old?.history) ? [...old.history] : [];
      if (!old) history.push({date:new Date().toISOString().slice(0,10),text:"Добавлен в базу"});
      else if (old.status !== $("#lead-status").value) history.push({date:new Date().toISOString().slice(0,10),text:"Статус: " + old.status + " → " + $("#lead-status").value});
      return history.slice(-20);
    })()
  };
  if (!safeUrl(lead.sourceUrl)) {
    toast("Добавь корректную ссылку на исходное объявление или страницу.");
    return;
  }
  const duplicate = leadDuplicate(lead);
  if (duplicate && duplicate.id !== state.editingId) {
    toast("Похоже, этот продавец уже есть в базе: " + duplicate.name);
    openModal(duplicate);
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
    toast("Сначала вставь текст объявления или открытой страницы.");
    return;
  }
  const lines = text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const links = text.match(/https?:\/\/[^\s<>"']+/gi) || [];
  const phoneMatch = text.match(/(?:\+7|8)[\s(.-]*\d{3}[\s).-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}/);
  const priceMatch = text.match(/(?:\d[\d\s]{2,})\s?(?:₽|руб(?:\.|лей)?)/i);
  const cityCandidates = Object.values(REGION_CITIES).flat();
  const city = cityCandidates.find((name) => text.toLowerCase().includes(name.toLowerCase())) || "";
  const detectedInstallment = /рассрочк|оплата частями|без банка/i.test(text);
  const activity = extractActivityFromText(text);
  const socialUrls = findPublicSocialUrls(text);
  const productCategory = CATEGORIES.find((category) => text.toLowerCase().includes(category.toLowerCase()));
  const title = lines[0].slice(0, 110);
  const sellerType = sellerTypeFromResult(title, text);
  const contactHandle = text.match(/(?:instagram\.com\/|inst:\s*|инстаграм\s+|@)([a-z0-9._]{3,30})/i);
  const defaults = {
    name: title,
    category: productCategory || $("#query-product").value.trim() || "",
    sellerType,
    city,
    phone: phoneMatch ? phoneMatch[0] : "",
    sourceUrl: links.find((url) => !/instagram\.com|t\.me|vk\.com/i.test(url)) || "",
    contact: links.find((url) => /instagram\.com|vk\.com/i.test(url)) || "",
    social: contactHandle ? "@" + contactHandle[1] : "",
    socialUrls,
    lastActivityDate: activity.date,
    activityEvidence: activity.evidence,
    products: lines.slice(1, 5).join(" ").slice(0, 700),
    installment: detectedInstallment ? "Заявлена продавцом" : "Не проверено",
    installmentDetails: detectedInstallment ? "В исходном тексте упоминается рассрочка. Договор, конечная цена и условия не проверены." : "",
    notes: (priceMatch ? "Найденная в тексте цена: " + priceMatch[0] + ". Проверить актуальность. " : "") +
      "Перед внешним контактом проверь, что данные публично указаны именно для деловой связи. Не сохраняй лишние персональные сведения."
  };
  let region = "";
  if (/Ингуш|Назран|Магас|Сунжа|Карабулак|Малгобек|Плиево|Троицк/i.test(text)) region = "Ингушетия";
  if (/Чечен|Грозный|Гудермес|Шали|Аргун|Урус-Мартан/i.test(text)) region = "Чечня";
  if (/Дагестан|Махачкала|Хасавюрт|Каспийск|Дербент|Буйнакск|Кизляр/i.test(text)) region = "Дагестан";
  defaults.region = region;
  if (!defaults.sourceUrl) {
    toast("Не нашёл ссылку на исходное объявление. Добавь её вручную в карточку.");
    openModal(null, defaults);
    return;
  }
  defaults.sourceName = domainName(defaults.sourceUrl) + " · импорт из текста";
  openModal(null, defaults);
  $("#paste-text").value = "";
}
function openMessageForSearchResult(index) {
  const result = state.discoveryResults[index];
  if (!result) return;
  const inferred = detectRegionAndCity([result.title, result.description, result.markdown].join("\n"));
  const contact = extractSocialContact(result.markdown);
  const phone = extractPublicPhone(result.markdown);
  setTab("messages");
  $("#message-lead").value = "";
  $("#message-name").value = result.title || "";
  $("#message-product").value = $("#query-product").value.trim() + (result.description ? " — " + result.description : "");
  $("#message-source").value = domainName(result.url);

  $("#message-target").value = contact.social || contact.contact || phone;
  $("#message-channel").value = contact.preferredChannel || (phone ? "whatsapp" : "copy");
  state.messageManuallyEdited = false;
  generateMessage(true);
  $("#message-help").textContent = phone || contact.contact || contact.social
    ? "Контакт извлечён из открытого текста поиска. Проверь, что он принадлежит продавцу, затем проверь сообщение и отправь вручную."
    : "Публичный контакт в результате не найден. Открой оригинал, проверь способ связи продавца и добавь его в поле получателя.";
}
function saveDiscoveryResult(index) {
  const result = state.discoveryResults[index];
  if (!result) return;
  const inferred = detectRegionAndCity([result.title, result.description, result.markdown].join("\n"));
  const region = inferred.region || ($("#query-region").value === "all" ? "" : $("#query-region").value);
  const city = $("#query-city").value.trim() || inferred.city;
  const phone = extractPublicPhone(result.markdown);
  const social = extractSocialContact(result.markdown);
  const address = extractAddress(result.markdown);
  const installment = extractInstallment(result.markdown);
  const products = result.markdown
    ? (result.description + "\n" + result.markdown).slice(0, 1000)
    : result.description;
  const existing = leadDuplicate({ sourceUrl: result.url, phone, name: result.title, city, region });
  if (existing) {
    toast("Эта ссылка или продавец уже есть в базе: " + existing.name);
    openModal(existing);
    return;
  }
  openModal(null, {
    name: result.title,
    category: $("#query-product").value.trim(),
    sellerType: sellerTypeFromResult(result.title, products),
    region,
    city,
    products,
    address,
    phone,
    contact: social.contact,
    social: social.social,
    preferredChannel: social.preferredChannel,
    sourceUrl: result.url,
    socialUrls: result.socialUrls || findPublicSocialUrls(result.markdown),
    lastActivityDate: result.activityDate || "",
    activityEvidence: result.activityEvidence || "",
    sourceName: domainName(result.url) + (result.markdown ? " · чтение публичной страницы" : " · результат публичного поиска"),
    sourceId: domainName(result.url),
    installment: installment ? "Заявлена продавцом" : "Не проверено",
    installmentDetails: installment ? installment + " Автоматически извлечённый текст; договор и фактические условия не проверены." : "",
    notes: "Найдено автоматически в публичном веб-поиске. " +
      (result.markdown ? "Часть полей извлечена из доступного текста страницы. " : "Пока есть только заголовок и сниппет. ") +
      "Открой оригинал, проверь активность объявления, дату, адрес, деловой контакт и условия. Не пиши на извлечённый контакт до проверки, что он опубликован продавцом для связи."
  });
}
function openMessageForLead(id) {
  const lead = state.leads.find((x) => x.id === id);
  if (!lead) return;
  setTab("messages");
  $("#message-lead").value = lead.id;
  fillMessageFromLead(lead);
}
function exportJson() {
  downloadFile("sever-sellers-backup.json", JSON.stringify(state.leads, null, 2), "application/json;charset=utf-8");
}
function exportCsv() {
  const fields = ["name","sellerType","category","region","city","products","address","phone","contact","social","socialUrls","lastActivityDate","activityEvidence","sourceUrl","sourceName","sourceDate","installment","installmentDetails","status","commission","sharia","reminderDate","favorite","history","notes"];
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
  renderMessageLeadOptions();
  renderReminders();
  renderComparePanel();
}
function setTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll(".page").forEach((el) => el.classList.toggle("active", el.id === "tab-" + tab));
  document.querySelectorAll("[data-tab]").forEach((el) => el.classList.toggle("active", el.dataset.tab === tab));
  const titles = { overview: "Каталог", search: "Поиск продавцов", leads: "Мои продавцы", sources: "Площадки", messages: "Сообщения" };
  $("#page-title").textContent = titles[tab] || "Обзор";
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (tab === "leads") renderLeads();
  if (tab === "messages") renderMessageLeadOptions();
}
function renderMessageLeadOptions() {
  const select = $("#message-lead");
  if (!select) return;
  const selected = select.value;
  select.innerHTML = '<option value="">Не выбран — заполнить вручную</option>' + state.leads.map((lead) =>
    '<option value="' + escapeHtml(lead.id) + '">' + escapeHtml(lead.name + " · " + (lead.city || lead.region || "регион не указан")) + '</option>'
  ).join("");
  if (state.leads.some((lead) => lead.id === selected)) select.value = selected;
}
function messageContext() {
  return {
    name: $("#message-name").value.trim(),
    product: $("#message-product").value.trim(),
    source: $("#message-source").value.trim()
  };
}
function generateMessage(force = false) {
  if (state.messageManuallyEdited && !force) return;
  const template = MESSAGE_TEMPLATES[$("#message-template").value] || MESSAGE_TEMPLATES.intro;
  $("#message-preview").value = template(messageContext());
}
function fillMessageFromLead(lead) {
  $("#message-name").value = lead.name || "";
  $("#message-product").value = lead.products || lead.category || "";
  $("#message-source").value = (lead.sourceName || domainName(lead.sourceUrl || "")) + (lead.sourceDate ? ", " + lead.sourceDate : "");

  const preferredTarget = lead.preferredChannel === "instagram"
    ? (lead.social || lead.contact || lead.phone)
    : lead.preferredChannel === "vk" || lead.preferredChannel === "telegram"
      ? (lead.social || lead.contact || lead.phone)
      : (lead.phone || lead.social || lead.contact);
  $("#message-target").value = preferredTarget || "";
  state.messageManuallyEdited = false;
  generateMessage(true);
  const channel = $("#message-channel").value;
  if (lead.preferredChannel) $("#message-channel").value = lead.preferredChannel;
  else if (lead.phone && channel === "whatsapp") $("#message-channel").value = "whatsapp";
  else if (lead.social || lead.contact) {
    if (/instagram\.com/i.test(lead.contact || "") || /instagram/i.test(lead.social || "")) $("#message-channel").value = "instagram";
    else if (/t\.me|telegram/i.test(lead.contact || "")) $("#message-channel").value = "telegram";
    else if (/vk\.com/i.test(lead.contact || "")) $("#message-channel").value = "vk";
  }
  $("#message-help").textContent = "Проверь контакт и отправь сообщение сам.";
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}
function parseSocialTarget(value) {
  const trimmed = value.trim();
  const url = safeUrl(trimmed);
  if (url) return { url, handle: new URL(url).pathname.split("/").filter(Boolean)[0] || "" };
  return { url: "", handle: trimmed.replace(/^@/, "").replace(/^https?:\/\//, "").split(/[/?\s]/)[0] };
}
function buildContactLink(channel, target, text) {
  const trimmed = target.trim();
  const encoded = encodeURIComponent(text);
  if (channel === "whatsapp") {
    const phone = normalizedPhone(trimmed);
    return phone ? { url: "https://wa.me/" + phone + "?text=" + encoded, behavior: "prefill" } : { url: "", behavior: "copy" };
  }
  if (channel === "telegram") {
    const digits = normalizedPhone(trimmed);
    if (digits) return { url: "https://t.me/+" + digits, behavior: "copy" };
    const social = parseSocialTarget(trimmed);
    if (social.handle && !social.handle.includes(".")) return { url: "https://t.me/" + social.handle + "?text=" + encoded, behavior: "prefill" };
    return social.url && /t\.me/i.test(social.url) ? { url: social.url, behavior: "copy" } : { url: "", behavior: "copy" };
  }
  if (channel === "instagram") {
    const social = parseSocialTarget(trimmed);
    let username = social.handle;
    if (social.url && /instagram\.com/i.test(social.url) || (!social.url && username)) {
      username = username.replace(/^@/, "");
      return username ? { url: "https://ig.me/m/" + username, behavior: "copy" } : { url: "", behavior: "copy" };
    }
    return social.url ? { url: social.url, behavior: "copy" } : { url: "", behavior: "copy" };
  }
  if (channel === "vk") {
    const social = parseSocialTarget(trimmed);
    if (social.url && /vk\.com/i.test(social.url)) return { url: social.url, behavior: "copy" };
    if (social.handle && !social.handle.includes(".")) return { url: "https://vk.com/" + social.handle, behavior: "copy" };
  }
  return { url: "", behavior: "copy" };
}
async function openContact() {
  const messageText = $("#message-preview").value.trim();
  const channel = $("#message-channel").value;
  const target = $("#message-target").value.trim();
  if (!messageText) {
    toast("Сначала подготовь текст сообщения.");
    return;
  }
  if (channel === "copy") {
    const copied = await copyText(messageText);
    toast(copied ? "Текст скопирован." : "Не удалось скопировать текст.");
    return;
  }
  const link = buildContactLink(channel, target, messageText);
  if (!link.url) {
    await copyText(messageText);
    $("#message-help").textContent = "Контакт не распознан. Текст скопирован: открой профиль или чат вручную и вставь его.";
    toast("Текст скопирован. Добавь корректный контакт продавца.");
    return;
  }
  // Open the tab synchronously in the button click before awaiting clipboard access.
  const newTab = window.open("about:blank", "_blank");
  const copied = await copyText(messageText);
  if (newTab) {
    newTab.opener = null;
    newTab.location.href = link.url;
  } else {
    $("#message-help").innerHTML = 'Браузер заблокировал новое окно. Текст ' +
      (copied ? "скопирован" : "не удалось скопировать") +
      '. <a href="' + escapeHtml(link.url) + '" target="_blank" rel="noopener">Открыть чат / профиль ↗</a>';
    toast("Открой ссылку вручную; текст скопирован, если браузер разрешил.");
    return;
  }
  if (link.behavior === "prefill") {
    $("#message-help").textContent = copied ? "Черновик открыт. Проверь адресата и нажми «Отправить»." : "Чат открыт. Вставь текст и отправь сам.";
    toast("Чат открыт. Сообщение не отправлено автоматически.");
  } else {
    $("#message-help").textContent = copied ? "Профиль открыт. Текст скопирован — вставь его в чат." : "Профиль открыт. Напиши сообщение вручную.";
    toast("Профиль открыт, отправка остаётся ручной.");
  }
}


/* UI wiring and startup */
function initSearchModes() {
  const descriptions = {
    quick: "Быстрый: один запрос по выбранным источникам. Подходит для быстрой проверки идеи.",
    smart: "Умный: несколько запросов по объявлениям, продавцам и товарам с сортировкой по свежести. Режим по умолчанию.",
    deep: "Глубокий: отдельный поиск по объявлениям, производителям, соцсетям и картам; первые 5 открытых страниц дополнительно читаются для извлечения адреса, контакта и условий рассрочки. Расходует больше лимита."
  };
  document.querySelectorAll("#search-modes [data-mode]").forEach((button) => {
    button.classList.toggle("selected", button.dataset.mode === state.searchMode);
    button.addEventListener("click", () => {
      state.searchMode = button.dataset.mode;
      document.querySelectorAll("#search-modes [data-mode]").forEach((item) =>
        item.classList.toggle("selected", item === button)
      );
      $("#mode-description").textContent = descriptions[state.searchMode] || descriptions.smart;
    });
  });
  $("#mode-description").textContent = descriptions[state.searchMode];
}
function importJson(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  file.text().then((raw) => {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.some((item) =>
      !item || typeof item !== "object" || typeof item.id !== "string" ||
      typeof item.name !== "string" || typeof item.sourceUrl !== "string"
    )) throw new Error("Неверный формат резервной копии");
    if (!confirm("Заменить текущую базу данными из файла?")) return;
    state.leads = parsed;
    save();
    refresh();
    toast("База восстановлена.");
  }).catch((error) => toast("Не удалось импортировать: " + error.message))
    .finally(() => { event.target.value = ""; });
}
function bindEvents() {
  document.querySelectorAll("[data-tab]").forEach((button) =>
    button.addEventListener("click", () => setTab(button.dataset.tab))
  );
  document.querySelectorAll("[data-open-tab]").forEach((button) =>
    button.addEventListener("click", () => setTab(button.dataset.openTab))
  );

  $("#quick-search").addEventListener("click", () => {
    $("#query-product").value = $("#quick-query").value.trim();
    setTab("search");
    generateSearch();
  });
  $("#quick-query").addEventListener("keydown", (event) => {
    if (event.key === "Enter") $("#quick-search").click();
  });
  document.querySelectorAll("[data-quick-query]").forEach((button) => button.addEventListener("click", () => {
    $("#quick-query").value = button.dataset.quickQuery;
    $("#quick-search").click();
  }));
  $("#add-lead").addEventListener("click", () => openModal());
  $("#generate-search").addEventListener("click", generateSearch);
  $("#query-product").addEventListener("keydown", (event) => {
    if (event.key === "Enter") generateSearch();
  });
  document.querySelectorAll("[data-query]").forEach((button) =>
    button.addEventListener("click", () => {
      $("#query-product").value = button.dataset.query;
      generateSearch();
    })
  );
  $("#select-all-sources").addEventListener("click", () => {
    document.querySelectorAll("[data-search-source]").forEach((input) => { input.checked = true; });
  });
  $("#save-firecrawl-key").addEventListener("click", () => {
    const key = $("#firecrawl-key").value.trim();
    if (key) localStorage.setItem(FIRECRAWL_KEY, key);
    else localStorage.removeItem(FIRECRAWL_KEY);
    toast(key ? "Ключ сохранён только в этом браузере." : "Поиск будет работать без ключа, с ограничениями.");
  });
  $("#parse-paste").addEventListener("click", parsePaste);
  $("#lead-form").addEventListener("submit", saveLead);
  $("#close-modal").addEventListener("click", closeModal);
  $("#cancel-modal").addEventListener("click", closeModal);
  $("#lead-modal").addEventListener("click", (event) => {
    if (event.target.id === "lead-modal") closeModal();
  });
  $("#favorites-filter").addEventListener("click", () => {
    state.favoritesOnly = !state.favoritesOnly;
    $("#favorites-filter").classList.toggle("active", state.favoritesOnly);
    $("#favorites-filter").setAttribute("aria-pressed", String(state.favoritesOnly));
    $("#favorites-filter").textContent = state.favoritesOnly ? "★ Показаны избранные" : "☆ Только избранное";
    renderLeads();
  });
  $("#compare-open").addEventListener("click", () => {
    const panel = $("#compare-panel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden) panel.scrollIntoView({behavior:"smooth",block:"start"});
  });
  $("#compare-clear").addEventListener("click", () => {
    state.compareIds = [];
    localStorage.removeItem(COMPARE_KEY);
    renderLeads();
    renderComparePanel();
  });
  $("#filter-text").addEventListener("input", renderLeads);
  ["filter-region", "filter-category", "filter-status", "filter-activity"].forEach((id) =>
    $("#" + id).addEventListener("change", renderLeads)
  );
  ["activity-window","sort-results","hide-stale-results","show-unknown-results","only-contact-results"].forEach((id) => {
    $("#" + id)?.addEventListener("change", () => {
      renderDiscoveryResults();
      renderStats();
    });
  });
  document.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit]");
    if (edit) {
      const lead = state.leads.find((item) => item.id === edit.dataset.edit);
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
    const saveResult = event.target.closest("[data-save-result]");
    if (saveResult) saveDiscoveryResult(Number(saveResult.dataset.saveResult));
    const messageResult = event.target.closest("[data-message-result]");
    if (messageResult) openMessageForSearchResult(Number(messageResult.dataset.messageResult));
    const message = event.target.closest("[data-message-id]");
    if (message) openMessageForLead(message.dataset.messageId);
    const favorite = event.target.closest("[data-toggle-favorite]");
    if (favorite) toggleFavorite(favorite.dataset.toggleFavorite);
    const compare = event.target.closest("[data-toggle-compare]");
    if (compare) toggleCompare(compare.dataset.toggleCompare);
  });
  $("#export-csv").addEventListener("click", exportCsv);
  $("#export-json").addEventListener("click", exportJson);
  $("#export-quick").addEventListener("click", exportJson);
  $("#import-button").addEventListener("click", () => $("#import-json").click());
  $("#import-json").addEventListener("change", importJson);

  $("#message-lead").addEventListener("change", () => {
    const lead = state.leads.find((item) => item.id === $("#message-lead").value);
    if (lead) fillMessageFromLead(lead);
  });
  $("#message-template").addEventListener("change", () => {
    state.messageManuallyEdited = false;
    generateMessage(true);
  });
  $("#message-preview").addEventListener("input", () => { state.messageManuallyEdited = true; });
  ["message-name", "message-product", "message-source"].forEach((id) =>
    $("#" + id).addEventListener("input", () => generateMessage())
  );
  $("#copy-message").addEventListener("click", async () => {
    const ok = await copyText($("#message-preview").value);
    toast(ok ? "Текст скопирован." : "Не удалось скопировать текст.");
  });
  $("#open-contact").addEventListener("click", openContact);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeModal();
  });
}

function startApp() {
  state.leads = safeLoad();
  try {
    const storedCompare = JSON.parse(localStorage.getItem(COMPARE_KEY) || "[]");
    state.compareIds = Array.isArray(storedCompare) ? storedCompare.slice(0,3) : [];
  } catch { state.compareIds = []; }
  renderDirectorySources();
  refresh();
  initSearchModes();
  bindEvents();
  generateMessage(true);
  const savedKey = localStorage.getItem(FIRECRAWL_KEY) || "";
  $("#firecrawl-key").value = savedKey;
  if (state.leads.length) {
    setDiscoveryStatus("База загружена: " + state.leads.length + " записей. Умный поиск готов к запуску.");
  }
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }
}
startApp();
