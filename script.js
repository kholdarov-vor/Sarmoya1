(() => {
  "use strict";

  const STORAGE_KEY = "sarmoya-finance-v1";
  const incomeCategories = ["Oylik maosh", "Biznes", "Qo‘shimcha daromad", "Sovg‘a"];
  const expenseCategories = ["Oziq-ovqat", "Transport", "Kommunal", "Kiyim-kechak", "Sog‘liq", "O‘yin-kulgi", "Ta’lim", "Boshqa"];
  const monthNames = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const weekdayNames = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
  const categoryColors = ["#00b979", "#38bdf8", "#83c2a0", "#e98e83", "#ffce20", "#38bdf8", "#f0a34a", "#dd8fbd", "#00d285", "#9d83eb", "#6db9d0", "#a9b198"];
  const categoryIcons = { "Oylik maosh": "💼", Biznes: "🏪", "Qo‘shimcha daromad": "✨", "Sovg‘a": "🎁", "Oziq-ovqat": "🍔", Transport: "🚗", Kommunal: "💡", "Kiyim-kechak": "👕", "Sog‘liq": "💊", "O‘yin-kulgi": "🎬", "Ta’lim": "📚", Boshqa: "✦" };
  const $ = selector => document.querySelector(selector);
  const modal = $("#app-modal");
  let selectedMonths = 1;
  let toastTimer = 0;
  let clearUnconfiguredBudget = false;
  let state = {
    transactions: [],
    goals: [],
    debts: [],
    budget: { monthlyIncome: 0, spendingLimit: 0 },
    budgetConfigured: false,
    profileName: "Shaxsiy hisob",
    theme: "light"
  };

  const isValidState = value => value && typeof value === "object"
    && Array.isArray(value.transactions) && Array.isArray(value.goals) && Array.isArray(value.debts)
    && value.budget && typeof value.budget === "object";

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (isValidState(parsed)) {
        clearUnconfiguredBudget = !parsed.budgetConfigured
          && (positiveNumber(parsed.budget.monthlyIncome) > 0 || positiveNumber(parsed.budget.spendingLimit) > 0);
        state = {
          ...state,
          ...parsed,
          budgetConfigured: Boolean(parsed.budgetConfigured),
          budget: parsed.budgetConfigured ? {
            monthlyIncome: positiveNumber(parsed.budget.monthlyIncome),
            spendingLimit: positiveNumber(parsed.budget.spendingLimit)
          } : { monthlyIncome: 0, spendingLimit: 0 },
          transactions: parsed.transactions.filter(item => item && ["income", "expense"].includes(item.type) && Number.isFinite(Number(item.amount)) && typeof item.date === "string"),
          goals: parsed.goals.filter(item => item && Number.isFinite(Number(item.target)) && Number(item.target) > 0),
          debts: parsed.debts.filter(item => item && Number.isFinite(Number(item.amount)) && Number(item.amount) > 0)
        };
      } else {
        throw new Error("Saqlangan ma’lumotlar formati noto‘g‘ri.");
      }
    }
  } catch (error) {
    console.error("Sarmoya: saqlangan ma’lumotlarni o‘qib bo‘lmadi.", error);
    window.setTimeout(() => showToast("Saqlangan ma’lumotlarni o‘qib bo‘lmadi. Brauzer xotirasi bilan bog‘liq muammoni tekshiring."), 0);
  }
  state.profileName = typeof state.profileName === "string" && state.profileName.trim()
    ? state.profileName.trim()
    : "Shaxsiy hisob";
  if (clearUnconfiguredBudget) saveState();

  function positiveNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : 0;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.error("Sarmoya: ma’lumotlarni saqlab bo‘lmadi.", error);
      showToast("Ma’lumotlarni saqlab bo‘lmadi. Brauzer xotirasida joy borligini tekshiring.");
      return false;
    }
  }

  function formatMoney(value) {
    const amount = Math.round(Number(value) || 0);
    const grouped = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.abs(amount)).replace(/,/g, " ");
    return `${grouped} so‘m`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function dateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3600);
  }

  function dateLabel(date) {
    const parsed = new Date(`${date}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? date : `${parsed.getDate()}-${monthNames[parsed.getMonth()]}, ${parsed.getFullYear()}`;
  }

  function addMonths(date, amount) {
    const result = new Date(date.getFullYear(), date.getMonth() + amount, 1);
    return result;
  }

  function inSelectedPeriod(transaction) {
    const transactionDate = new Date(`${transaction.date}T00:00:00`);
    if (Number.isNaN(transactionDate.getTime())) return false;
    const now = new Date();
    const start = addMonths(now, -(selectedMonths - 1));
    start.setDate(1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return transactionDate >= start && transactionDate < end;
  }

  function currentMonthTransactions() {
    const now = new Date();
    return state.transactions.filter(item => {
      const date = new Date(`${item.date}T00:00:00`);
      return !Number.isNaN(date.getTime()) && date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    });
  }

  function hasFinanceData() {
    return state.transactions.some(item => Number(item.amount) > 0)
      || (state.budgetConfigured && (state.budget.monthlyIncome > 0 || state.budget.spendingLimit > 0));
  }

  const emptyFinanceMessage = "Hali hech qanday ma’lumot kiritilmagan. Boshlash uchun oylik daromadingiz yoki xarajatingizni kiriting.";

  function financeEmptyMarkup(message = emptyFinanceMessage, showProfileButton = true) {
    const profileButton = showProfileButton
      ? '<button class="button button-primary" type="button" data-open-profile>Shaxsiy hisobni to‘ldirish</button>'
      : "";
    return `<div class="finance-empty-state"><span class="finance-empty-icon">✦</span><strong>${escapeHtml(message)}</strong>${profileButton}</div>`;
  }

  function renderSummary() {
    const transactions = state.transactions.filter(inSelectedPeriod);
    const income = transactions.reduce((sum, item) => sum + (item.type === "income" ? Number(item.amount) : 0), 0);
    const expenses = transactions.reduce((sum, item) => sum + (item.type === "expense" ? Number(item.amount) : 0), 0);
    const balance = state.transactions.reduce((sum, item) => sum + (item.type === "income" ? 1 : -1) * Number(item.amount), 0);
    $("#total-balance").textContent = formatMoney(balance);
    $("#total-income").textContent = formatMoney(income);
    $("#total-expense").textContent = formatMoney(expenses);
    $("#income-period").textContent = `Oxirgi ${selectedMonths === 12 ? "1 yil" : `${selectedMonths} oy`}`;
    $("#expense-period").textContent = `Oxirgi ${selectedMonths === 12 ? "1 yil" : `${selectedMonths} oy`}`;

    const monthTransactions = currentMonthTransactions();
    const monthIncome = monthTransactions.reduce((sum, item) => sum + (item.type === "income" ? Number(item.amount) : 0), 0);
    const monthExpenses = monthTransactions.reduce((sum, item) => sum + (item.type === "expense" ? Number(item.amount) : 0), 0);
    const active = hasFinanceData();
    const usableLimit = active ? state.budget.spendingLimit || state.budget.monthlyIncome : 0;
    const daysLeft = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() - new Date().getDate() + 1;
    const safeLimit = usableLimit ? Math.max(0, usableLimit - monthExpenses) / daysLeft : 0;
    $("#daily-limit").textContent = formatMoney(safeLimit);
    $("#days-left").textContent = `${daysLeft} kun qoldi`;

    const net = monthIncome - monthExpenses;
    const netBanner = $("#net-banner");
    netBanner.hidden = !active;
    netBanner.classList.toggle("negative", net < 0);
    netBanner.textContent = !active ? "" : net >= 0
      ? `Siz bu oy ${formatMoney(net)} FOYDADASIZ 🎉`
      : `Siz bu oy ${formatMoney(net)} ZIYONDASIZ ⚠️`;

    const alerts = [];
    if (active && state.budget.spendingLimit > 0 && monthExpenses >= state.budget.spendingLimit * .8 && monthExpenses <= state.budget.spendingLimit) {
      alerts.push(`<div class="alert-banner"><span class="alert-symbol">⚠</span><span>Diqqat! Oylik byudjetingizning 80% ini ishlatib bo‘ldingiz — ${formatMoney(monthExpenses)} / ${formatMoney(state.budget.spendingLimit)}.</span></div>`);
    }
    if (active && state.budget.spendingLimit > 0 && monthExpenses > state.budget.spendingLimit) {
      alerts.push(`<div class="alert-banner danger"><span class="alert-symbol">!</span><span>Oylik xarajat limitingizdan ${formatMoney(monthExpenses - state.budget.spendingLimit)} oshib ketdingiz.</span></div>`);
    }
    if (active && state.budget.monthlyIncome > 0 && monthExpenses > state.budget.monthlyIncome) {
      alerts.push(`<div class="alert-banner danger"><span class="alert-symbol">!</span><span>Jiddiy ogohlantirish: xarajatlaringiz daromadingizdan ${formatMoney(monthExpenses - state.budget.monthlyIncome)} oshdi.</span></div>`);
    }
    $("#alerts").innerHTML = alerts.join("");
  }

  function renderBarChart() {
    const chart = $("#bar-chart");
    if (state.transactions.length === 0) {
      chart.classList.add("is-empty");
      chart.innerHTML = financeEmptyMarkup(
        hasFinanceData()
          ? "Hozircha tranzaksiyalar yo‘q. Grafikni ko‘rish uchun kirim yoki chiqim tranzaksiyasini qo‘shing."
          : emptyFinanceMessage,
        !hasFinanceData()
      );
      return;
    }
    chart.classList.remove("is-empty");
    const now = new Date();
    const monthData = [];
    for (let offset = selectedMonths - 1; offset >= 0; offset -= 1) {
      const date = addMonths(now, -offset);
      const matching = state.transactions.filter(item => {
        const transactionDate = new Date(`${item.date}T00:00:00`);
        return !Number.isNaN(transactionDate.getTime()) && transactionDate.getFullYear() === date.getFullYear() && transactionDate.getMonth() === date.getMonth();
      });
      monthData.push({
        label: monthNames[date.getMonth()].slice(0, 3),
        income: matching.reduce((sum, item) => sum + (item.type === "income" ? Number(item.amount) : 0), 0),
        expense: matching.reduce((sum, item) => sum + (item.type === "expense" ? Number(item.amount) : 0), 0)
      });
    }
    const max = Math.max(1, ...monthData.flatMap(item => [item.income, item.expense]));
    chart.style.gridTemplateColumns = `repeat(${monthData.length}, minmax(22px, 1fr))`;
    chart.innerHTML = monthData.map(item => {
      const incomeHeight = Math.max(item.income ? 4 : 0, item.income / max * 100);
      const expenseHeight = Math.max(item.expense ? 4 : 0, item.expense / max * 100);
      return `<div class="bar-month" title="${escapeHtml(item.label)}: kirim ${formatMoney(item.income)}, chiqim ${formatMoney(item.expense)}"><div class="bar-pair"><i class="bar income" style="height:${incomeHeight}%"></i><i class="bar expense" style="height:${expenseHeight}%"></i></div><span class="bar-label">${escapeHtml(item.label)}</span></div>`;
    }).join("");
  }

  function renderCategories() {
    const expenses = state.transactions.filter(item => item.type === "expense" && inSelectedPeriod(item));
    const hasExpenses = expenses.length > 0;
    $(".donut-wrap").hidden = !hasExpenses;
    $("#category-empty").hidden = hasExpenses;
    $("#category-legend").hidden = !hasExpenses;
    if (!hasExpenses) {
      const message = state.transactions.length
        ? "Hozircha chiqimlar yo‘q. Chiqim kiritilgach xarajatlar tahlili ko‘rinadi."
        : hasFinanceData()
          ? "Xarajatlar tahlili uchun chiqim tranzaksiyasini qo‘shing."
          : emptyFinanceMessage;
      $("#category-empty").innerHTML = financeEmptyMarkup(message, !hasFinanceData());
    }
    const totals = new Map();
    expenses.forEach(item => totals.set(item.category, (totals.get(item.category) || 0) + Number(item.amount)));
    const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((sum, [, amount]) => sum + amount, 0);
    $("#donut-total").textContent = new Intl.NumberFormat("uz-UZ", { notation: "compact", maximumFractionDigits: 1 }).format(total);
    let degree = 0;
    const segments = sorted.map(([, amount], index) => {
      const next = degree + (total ? amount / total * 360 : 0);
      const segment = `${categoryColors[index % categoryColors.length]} ${degree}deg ${next}deg`;
      degree = next;
      return segment;
    });
    $("#donut-chart").style.background = segments.length ? `conic-gradient(${segments.join(", ")})` : "conic-gradient(var(--panel-raised) 0deg 360deg)";
    $("#category-legend").innerHTML = sorted.length ? sorted.slice(0, 6).map(([name, amount], index) => `
      <div class="category-item"><i style="background:${categoryColors[index % categoryColors.length]}"></i><span>${escapeHtml(name)}</span><strong>${Math.round(amount / total * 100)}%</strong></div>`).join("")
      : '<div class="empty-inline" style="grid-column:1/-1">Chiqim kiritilgach tahlil ko‘rinadi.</div>';
  }

  function renderTransactions() {
    const sorted = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
    $("#transactions-empty").hidden = sorted.length > 0;
    document.querySelector(".transaction-table-wrap table").hidden = sorted.length === 0;
    if (sorted.length === 0) {
      $("#transactions-empty").querySelector("[data-empty-message]").textContent = hasFinanceData()
        ? "Hozircha tranzaksiyalar yo‘q. Boshlash uchun kirim yoki chiqimni kiriting."
        : emptyFinanceMessage;
    }
    $("#transaction-list").innerHTML = sorted.slice(0, 8).map(item => `
      <tr>
        <td><span class="transaction-name"><span class="transaction-icon ${item.type}" style="--category-color:${categoryColors[Math.max(0, [...incomeCategories, ...expenseCategories].indexOf(item.category)) % categoryColors.length]}">${categoryIcons[item.category] || "✦"}</span><span>${escapeHtml(item.note || item.category)}</span></span></td>
        <td>${escapeHtml(item.category)}</td>
        <td>${escapeHtml(dateLabel(item.date))}</td>
        <td class="amount ${item.type}">${item.type === "income" ? "+" : "−"} ${formatMoney(item.amount)}</td>
        <td><button class="delete-transaction" type="button" data-delete-transaction="${escapeHtml(item.id)}" aria-label="Tranzaksiyani o‘chirish">×</button></td>
      </tr>`).join("");
  }

  function renderGoals() {
    $("#goals-empty").hidden = state.goals.length > 0;
    $("#goal-list").innerHTML = state.goals.map(goal => {
      const target = Number(goal.target);
      const saved = Math.min(Number(goal.saved) || 0, target);
      const percent = Math.min(100, Math.round(saved / target * 100));
      const months = Math.max(1, Math.ceil((new Date(`${goal.deadline}T00:00:00`) - new Date(`${dateString(new Date())}T00:00:00`)) / (1000 * 60 * 60 * 24 * 30.44)));
      const monthly = Math.max(0, target - saved) / months;
      return `<div class="goal-item"><div class="goal-meta"><span class="goal-name">${escapeHtml(goal.name)}</span><span class="goal-amount">${formatMoney(saved)} / ${formatMoney(target)}</span></div><div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div><div class="goal-foot"><span>${percent}% bajarildi · Oyiga ${formatMoney(monthly)}</span><button class="delete-transaction" type="button" data-delete-goal="${escapeHtml(goal.id)}" aria-label="Maqsadni o‘chirish">×</button></div></div>`;
    }).join("");
  }

  function renderDebts() {
    const owed = state.debts.filter(item => item.direction === "owed").reduce((sum, item) => sum + Number(item.amount), 0);
    const owing = state.debts.filter(item => item.direction === "owing").reduce((sum, item) => sum + Number(item.amount), 0);
    $("#owed-to-me").textContent = formatMoney(owed);
    $("#i-owe").textContent = formatMoney(owing);
    $("#debts-empty").hidden = state.debts.length > 0;
    $("#debt-list").innerHTML = state.debts.map(item => `<div class="debt-row"><div><div class="debt-name">${escapeHtml(item.person)}</div><div class="debt-side">${item.direction === "owed" ? "Sizga qarzdor" : "Siz qarzdorsiz"}${item.dueDate ? ` · ${escapeHtml(dateLabel(item.dueDate))}` : ""}</div></div><strong class="debt-amount">${formatMoney(item.amount)}</strong><button class="settle-debt" type="button" data-settle-debt="${escapeHtml(item.id)}">Yopildi</button></div>`).join("");
  }

  function renderAll() {
    renderSummary();
    renderBarChart();
    renderCategories();
    renderTransactions();
    renderGoals();
    renderDebts();
  }

  function openModal(title, content) {
    $("#modal-title").textContent = title;
    $("#modal-body").innerHTML = content;
    modal.showModal();
  }

  function closeModal() {
    if (modal.open) modal.close();
  }

  function transactionForm(type) {
    const isIncome = type === "income";
    const categories = isIncome ? incomeCategories : expenseCategories;
    return `<form class="form-grid" data-form="transaction" data-type="${type}">
      <div class="form-field"><label for="transaction-amount">Summa (so‘m)</label><input id="transaction-amount" name="amount" type="number" min="1" step="1" placeholder="Masalan, 1 500 000" required></div>
      <div class="form-field"><label for="transaction-category">Kategoriya</label><select id="transaction-category" name="category" required>${categories.map(name => `<option>${escapeHtml(name)}</option>`).join("")}</select></div>
      <div class="form-field"><label for="transaction-note">Izoh (ixtiyoriy)</label><input id="transaction-note" name="note" maxlength="80" placeholder="Masalan, May oyi maoshi"></div>
      <div class="form-field"><label for="transaction-date">Sana</label><input id="transaction-date" name="date" type="date" value="${dateString(new Date())}" required></div>
      <div class="form-actions"><button class="button button-secondary" type="button" data-cancel>Bekor qilish</button><button class="button button-primary" type="submit">${isIncome ? "Kirimni saqlash" : "Chiqimni saqlash"}</button></div>
    </form>`;
  }

  function budgetForm() {
    return `<form class="form-grid" data-form="budget">
      <div class="form-field"><label for="monthly-income">Oylik daromad (so‘m)</label><input id="monthly-income" name="monthlyIncome" type="number" min="0" step="1" value="${state.budget.monthlyIncome || ""}" placeholder="Masalan, 5 000 000"></div>
      <div class="form-field"><label for="spending-limit">Oylik xarajat limiti (so‘m)</label><input id="spending-limit" name="spendingLimit" type="number" min="0" step="1" value="${state.budget.spendingLimit || ""}" placeholder="Masalan, 3 000 000"></div>
      <small class="empty-inline">Limitning 80% iga yetganda ogohlantiramiz. Xarajatlaringiz daromaddan oshsa, qizil xabar chiqadi. Kunlik limit uchun xarajat limiti, u kiritilmasa oylik daromad ishlatiladi.</small>
      <div class="form-actions"><button class="button button-secondary" type="button" data-cancel>Bekor qilish</button><button class="button button-primary" type="submit">Byudjetni saqlash</button></div>
    </form>`;
  }

  function goalForm() {
    return `<form class="form-grid" data-form="goal">
      <div class="form-field"><label for="goal-name">Maqsad nomi</label><input id="goal-name" name="name" maxlength="50" placeholder="Masalan, Yangi telefon" required></div>
      <div class="form-field"><label for="goal-target">Maqsad summasi (so‘m)</label><input id="goal-target" name="target" type="number" min="1" step="1" required></div>
      <div class="form-field"><label for="goal-saved">Hozir yig‘ilgan (so‘m)</label><input id="goal-saved" name="saved" type="number" min="0" step="1" value="0" required></div>
      <div class="form-field"><label for="goal-deadline">Maqsad sanasi</label><input id="goal-deadline" name="deadline" type="date" min="${dateString(new Date())}" required></div>
      <div class="form-actions"><button class="button button-secondary" type="button" data-cancel>Bekor qilish</button><button class="button button-primary" type="submit">Maqsadni saqlash</button></div>
    </form>`;
  }

  function debtForm() {
    return `<form class="form-grid" data-form="debt">
      <div class="form-field"><label for="debt-person">Ism</label><input id="debt-person" name="person" maxlength="50" placeholder="Masalan, Anvar" required></div>
      <div class="form-field"><label for="debt-direction">Qarz turi</label><select id="debt-direction" name="direction"><option value="owed">Menga qarzdor</option><option value="owing">Men qarzdorman</option></select></div>
      <div class="form-field"><label for="debt-amount">Summa (so‘m)</label><input id="debt-amount" name="amount" type="number" min="1" step="1" required></div>
      <div class="form-field"><label for="debt-due">Qaytarish sanasi (ixtiyoriy)</label><input id="debt-due" name="dueDate" type="date"></div>
      <div class="form-actions"><button class="button button-secondary" type="button" data-cancel>Bekor qilish</button><button class="button button-primary" type="submit">Qarzni saqlash</button></div>
    </form>`;
  }

  function profileForm() {
    const editableAmount = (key, label, amount) => `
      <div class="form-field profile-edit-field">
        <label for="profile-${key}">${label}</label>
        <button class="profile-value-trigger" type="button" data-profile-edit="${key}" aria-label="${label}: ${escapeHtml(formatMoney(amount))}. Tahrirlash uchun bosing">
          <span>${escapeHtml(formatMoney(amount))}</span><span class="profile-edit-icon" aria-hidden="true">✎</span>
        </button>
        <input id="profile-${key}" type="number" min="0" step="1" data-profile-input="${key}" hidden>
      </div>`;
    return `<form class="form-grid" data-form="profile">
      ${editableAmount("monthlyIncome", "Oylik daromad yoki limit", state.budget.monthlyIncome)}
      ${editableAmount("spendingLimit", "Oylik xarajat limiti (so‘m)", state.budget.spendingLimit)}
      <small class="empty-inline">Bu profil ushbu qurilmada saqlanadi. Chiqish hisob nomini tozalaydi, moliyaviy yozuvlaringizni o‘chirmaydi.</small>
      <div class="form-actions profile-actions">
        <button class="button button-secondary" type="button" data-profile-logout>Chiqish</button>
        <button class="button button-primary" type="submit">Saqlash</button>
      </div>
    </form>`;
  }

  function renderProfileName() {
    $("#profile-name").textContent = state.profileName;
    $(".avatar").textContent = state.profileName.slice(0, 1).toLocaleUpperCase("uz-UZ") || "S";
  }

  function createId() {
    return typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function exportCsv() {
    const rows = [["Yozuv turi", "Sana", "Nomi", "Kategoriya / yo‘nalish", "Izoh", "Summa (UZS)", "Maqsad (UZS)", "Yig‘ilgan (UZS)", "Muddat"]];
    [...state.transactions].sort((a, b) => a.date.localeCompare(b.date)).forEach(item => rows.push([
      item.type === "income" ? "Kirim" : "Chiqim",
      item.date,
      item.note || item.category,
      item.category,
      item.note || "",
      String(Math.round(Number(item.amount))),
      "",
      "",
      ""
    ]));
    state.goals.forEach(goal => rows.push([
      "Maqsad", "", goal.name, "Jamg‘arma", "", "",
      String(Math.round(Number(goal.target))), String(Math.round(Number(goal.saved) || 0)), goal.deadline
    ]));
    state.debts.forEach(debt => rows.push([
      "Qarz", "", debt.person, debt.direction === "owed" ? "Menga qarzdor" : "Men qarzdorman", "", String(Math.round(Number(debt.amount))), "", "", debt.dueDate || ""
    ]));
    if (state.budget.monthlyIncome) rows.push(["Byudjet", "", "Oylik daromad", "", "", String(Math.round(state.budget.monthlyIncome)), "", "", ""]);
    if (state.budget.spendingLimit) rows.push(["Byudjet", "", "Oylik xarajat limiti", "", "", String(Math.round(state.budget.spendingLimit)), "", "", ""]);
    const csv = "\uFEFF" + rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sarmoya-tranzaksiyalar-${dateString(new Date())}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Moliyaviy ma’lumotlar CSV fayliga yuklab olindi.");
  }

  const today = new Date();
  $("#today-label").textContent = `${weekdayNames[today.getDay()]}, ${today.getDate()}-${monthNames[today.getMonth()]} ${today.getFullYear()}`;
  $("#current-year").textContent = String(new Date().getFullYear());
  document.body.classList.toggle("dark-theme", state.theme === "dark");
  $("#theme-toggle").textContent = state.theme === "dark" ? "☼" : "☾";
  renderProfileName();
  renderAll();

  document.querySelectorAll("[data-open-transaction]").forEach(button => button.addEventListener("click", () => {
    const type = button.dataset.openTransaction;
    openModal(type === "income" ? "Kirim qo‘shish" : "Chiqim qo‘shish", transactionForm(type));
  }));
  document.addEventListener("click", event => {
    if (event.target.closest("[data-open-profile]")) openModal("Shaxsiy hisob", profileForm());
  });
  $("#budget-button").addEventListener("click", () => openModal("Oylik byudjet", budgetForm()));
  $("#goal-button").addEventListener("click", () => openModal("Yangi moliyaviy maqsad", goalForm()));
  $("#debt-button").addEventListener("click", () => openModal("Qarz qo‘shish", debtForm()));
  $("#profile-button").addEventListener("click", () => openModal("Shaxsiy hisob", profileForm()));
  $("#export-button").addEventListener("click", exportCsv);
  $(".modal-close").addEventListener("click", closeModal);
  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });
  modal.addEventListener("click", event => {
    if (event.target.closest("[data-cancel]")) closeModal();
  });
  modal.addEventListener("click", event => {
    if (!event.target.closest("[data-profile-logout]")) return;
    const confirmed = window.confirm("Hisob nomini tozalaysizmi? Moliyaviy yozuvlaringiz ushbu qurilmada saqlanib qoladi.");
    if (!confirmed) return;
    state.profileName = "Shaxsiy hisob";
    if (!saveState()) return;
    renderProfileName();
    closeModal();
    showToast("Profil nomi tozalandi. Moliyaviy ma’lumotlaringiz saqlanib qoldi.");
  });
  modal.addEventListener("click", event => {
    const trigger = event.target.closest("[data-profile-edit]");
    if (!trigger) return;
    const key = trigger.dataset.profileEdit;
    const input = modal.querySelector(`[data-profile-input="${key}"]`);
    if (!input) return;
    trigger.hidden = true;
    input.name = key;
    input.required = true;
    input.hidden = false;
    input.value = "";
    input.focus();
  });

  modal.addEventListener("submit", event => {
    const form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();
    const values = new FormData(form);
    const formType = form.dataset.form;
    if (formType === "transaction") {
      const amount = positiveNumber(values.get("amount"));
      if (!amount || !values.get("date")) return showToast("Summa va sanani to‘g‘ri kiriting.");
      state.transactions.push({
        id: createId(),
        type: form.dataset.type,
        amount,
        category: String(values.get("category")),
        note: String(values.get("note") || "").trim(),
        date: String(values.get("date")),
        createdAt: Date.now()
      });
      if (!saveState()) return;
      closeModal();
      renderAll();
      showToast("Tranzaksiya muvaffaqiyatli saqlandi.");
    } else if (formType === "budget") {
      state.budget = {
        monthlyIncome: positiveNumber(values.get("monthlyIncome")),
        spendingLimit: positiveNumber(values.get("spendingLimit"))
      };
      state.budgetConfigured = true;
      if (!saveState()) return;
      closeModal();
      renderAll();
      showToast("Oylik byudjet saqlandi.");
    } else if (formType === "profile") {
      state.budget = {
        monthlyIncome: values.has("monthlyIncome") ? positiveNumber(values.get("monthlyIncome")) : state.budget.monthlyIncome,
        spendingLimit: values.has("spendingLimit") ? positiveNumber(values.get("spendingLimit")) : state.budget.spendingLimit
      };
      state.budgetConfigured = true;
      if (!saveState()) return;
      closeModal();
      renderSummary();
      showToast("Profil ma’lumotlari saqlandi.");
    } else if (formType === "goal") {
      const target = positiveNumber(values.get("target"));
      const saved = positiveNumber(values.get("saved"));
      if (!target || saved > target || !values.get("deadline")) return showToast("Maqsad summasi va sanasini tekshiring. Yig‘ilgan summa maqsaddan oshmasin.");
      state.goals.push({ id: createId(), name: String(values.get("name")).trim(), target, saved, deadline: String(values.get("deadline")) });
      if (!saveState()) return;
      closeModal();
      renderGoals();
      showToast("Maqsadingiz saqlandi. Har oylik jamg‘arma miqdori hisoblandi.");
    } else if (formType === "debt") {
      const amount = positiveNumber(values.get("amount"));
      const person = String(values.get("person")).trim();
      if (!amount || !person) return showToast("Ism va summani to‘g‘ri kiriting.");
      state.debts.push({ id: createId(), person, amount, direction: String(values.get("direction")), dueDate: String(values.get("dueDate") || "") });
      if (!saveState()) return;
      closeModal();
      renderDebts();
      showToast("Qarz daftarga qo‘shildi.");
    }
  });

  document.querySelectorAll("[data-period]").forEach(button => button.addEventListener("click", () => {
    selectedMonths = Number(button.dataset.period);
    document.querySelectorAll("[data-period]").forEach(item => item.classList.toggle("is-selected", item === button));
    renderSummary();
    renderBarChart();
    renderCategories();
  }));

  $("#transaction-list").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-transaction]");
    if (!button) return;
    state.transactions = state.transactions.filter(item => item.id !== button.dataset.deleteTransaction);
    if (saveState()) {
      renderAll();
      showToast("Tranzaksiya o‘chirildi.");
    }
  });
  $("#goal-list").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-goal]");
    if (!button) return;
    state.goals = state.goals.filter(item => item.id !== button.dataset.deleteGoal);
    if (saveState()) renderGoals();
  });
  $("#debt-list").addEventListener("click", event => {
    const button = event.target.closest("[data-settle-debt]");
    if (!button) return;
    state.debts = state.debts.filter(item => item.id !== button.dataset.settleDebt);
    if (saveState()) {
      renderDebts();
      showToast("Qarz yopilgan deb belgilandi.");
    }
  });

  $("#theme-toggle").addEventListener("click", () => {
    state.theme = document.body.classList.contains("dark-theme") ? "light" : "dark";
    document.body.classList.toggle("dark-theme", state.theme === "dark");
    $("#theme-toggle").textContent = state.theme === "dark" ? "☼" : "☾";
    saveState();
  });

  const menuButton = $("#mobile-menu");
  function closeMobileMenu() {
    $("#sidebar").classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
  }
  menuButton.addEventListener("click", () => {
    const expanded = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(expanded));
    $("#sidebar").classList.toggle("is-open", expanded);
  });
  $("#sidebar-close").addEventListener("click", closeMobileMenu);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMobileMenu();
  });
  document.querySelectorAll(".side-nav .side-link").forEach(link => link.addEventListener("click", () => {
    closeMobileMenu();
  }));

  const bottomLinks = Array.from(document.querySelectorAll(".bottom-nav-link"));
  function activateBottomLink(hash) {
    bottomLinks.forEach(item => {
      const active = item.hash === hash;
      item.classList.toggle("is-active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
  }
  bottomLinks.forEach(link => link.addEventListener("click", event => {
    if (link.hash === "#profile-view") {
      event.preventDefault();
      activateBottomLink(link.hash);
      openModal("Shaxsiy hisob", profileForm());
      return;
    }
    activateBottomLink(link.hash);
  }));
  document.querySelectorAll(".side-nav .side-link").forEach(link => link.addEventListener("click", () => {
    if (bottomLinks.some(item => item.hash === link.hash)) activateBottomLink(link.hash);
  }));
})();
