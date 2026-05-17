// ========== PARTÍCULAS ==========
; (function () {
  const canvas = document.getElementById("particles-canvas")
  if (!canvas) return
  const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  const ctx = canvas.getContext("2d")
  let particles = []
  const FRAME_INTERVAL = prefersReducedMotion ? 90 : 50
  const LINK_DISTANCE = prefersReducedMotion ? 52 : 68
  const LINK_DISTANCE_SQ = LINK_DISTANCE * LINK_DISTANCE
  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight }
  function mkP() {
    const speed = prefersReducedMotion ? 0.12 : 0.2
    return {
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() * 1.5 + .35,
      sx: (Math.random() - .5) * speed,
      sy: (Math.random() - .5) * speed,
      op: Math.random() * .35 + .15,
      pulse: Math.random() * Math.PI * 2
    }
  }
  function init() {
    particles = []
    const area = canvas.width * canvas.height
    const density = prefersReducedMotion ? 52000 : 42000
    const maxParticles = window.innerWidth < 900 ? 18 : 30
    const n = Math.min(maxParticles, Math.max(10, Math.floor(area / density)))
    for (let i = 0; i < n; i++) particles.push(mkP())
  }
  let last = 0
  function draw(now) {
    if (document.hidden) { requestAnimationFrame(draw); return }
    if (now && now - last < FRAME_INTERVAL) { requestAnimationFrame(draw); return }
    last = now || performance.now()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      p.x += p.sx; p.y += p.sy; p.pulse += .014
      if (p.x < 0) p.x = canvas.width; if (p.x > canvas.width) p.x = 0
      if (p.y < 0) p.y = canvas.height; if (p.y > canvas.height) p.y = 0
      const op = p.op * (.5 + .5 * Math.sin(p.pulse))
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(212,175,55,${op})`; ctx.fill()
      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j]
        const dx = p.x - p2.x, dy = p.y - p2.y, distSq = dx * dx + dy * dy
        if (distSq > LINK_DISTANCE_SQ) continue
        const ratio = 1 - distSq / LINK_DISTANCE_SQ
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p2.x, p2.y)
        ctx.strokeStyle = `rgba(212,175,55,${0.06 * ratio})`
        ctx.lineWidth = .3
        ctx.stroke()
      }
    }
    requestAnimationFrame(draw)
  }
  window.addEventListener("resize", () => { resize(); init() })
  resize(); init(); requestAnimationFrame(draw)
})()

// ========== CONSTANTES ==========
const MONTH_NAMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
const YEAR_START = 2025
const YEAR_END = 2040
const NAV_BYPASS_KEY = "fin-nav-bypass"
let selectedYear = new Date().getFullYear()
if (selectedYear < YEAR_START) selectedYear = YEAR_START
if (selectedYear > YEAR_END) selectedYear = YEAR_END

// ========== DADOS ==========
let appData = { period: new Date().getMonth().toString(), months: {} }
let pendingSaveSnapshot = null
let saveTimer = null

function initMonth(m) {
  if (!appData.months[m]) appData.months[m] = { categories: [], data: {} }
}

function getKey(year) { return `fin-data-${APP_NAME}-${year || selectedYear}` }

function loadData() {
  const raw = localStorage.getItem(getKey()) || localStorage.getItem("barbearia-data-" + APP_NAME)
  if (raw) {
    try {
      const p = JSON.parse(raw)
      // migração formato antigo
      if (p.categories && !p.months) {
        const cm = p.period || new Date().getMonth().toString()
        appData = { period: cm, months: { [cm]: { categories: p.categories, data: p.data || {} } } }
      } else {
        appData = p
      }
      if (!appData.months) appData.months = {}
      if (!appData.period) appData.period = new Date().getMonth().toString()
    } catch (e) { appData = { period: new Date().getMonth().toString(), months: {} } }
  }
  initMonth(appData.period)
  render()
}

function writeSnapshot(snapshot) {
  if (!snapshot) return
  localStorage.setItem(snapshot.key, snapshot.serialized)
}

function saveData(immediate = false) {
  const snapshot = { key: getKey(), serialized: JSON.stringify(appData) }
  if (immediate) {
    if (saveTimer) {
      clearTimeout(saveTimer)
      saveTimer = null
    }
    pendingSaveSnapshot = null
    writeSnapshot(snapshot)
    return
  }
  pendingSaveSnapshot = snapshot
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    writeSnapshot(pendingSaveSnapshot)
    pendingSaveSnapshot = null
    saveTimer = null
  }, 120)
}

// Carrega dados de outro ano sem alterar appData
function loadYearData(year) {
  const raw = localStorage.getItem(getKey(year))
  if (!raw) return { period: "0", months: {} }
  try {
    const p = JSON.parse(raw)
    if (!p.months) p.months = {}
    return p
  } catch (e) { return { period: "0", months: {} } }
}
function saveYearData(year, data) { localStorage.setItem(getKey(year), JSON.stringify(data)) }

// ========== LOADING & LOGIN ==========
function simulateLoadingAndStart() {
  const overlay = document.getElementById("loading-overlay")
  const pct = document.getElementById("loading-percent")
  const fill = document.getElementById("loading-fill")
  const dur = 700, start = performance.now()
  const animate = now => {
    const t = Math.min(1, (now - start) / dur)
    const p = Math.round(t * 100)
    if (pct) pct.textContent = p + "%"
    if (fill) fill.style.width = p + "%"
    if (t < 1) { requestAnimationFrame(animate) }
    else {
      if (overlay) overlay.classList.add("hidden")
      setTimeout(() => {
        if (consumeNavigationBypass()) { loadData() }
        else { showLogin() }
      }, 140)
    }
  }
  requestAnimationFrame(animate)
}

function consumeNavigationBypass() {
  const raw = sessionStorage.getItem(NAV_BYPASS_KEY)
  if (!raw) return false
  sessionStorage.removeItem(NAV_BYPASS_KEY)
  const expiresAt = parseInt(raw, 10)
  return Number.isFinite(expiresAt) && Date.now() <= expiresAt
}

function bindNavigationBypass() {
  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      sessionStorage.setItem(NAV_BYPASS_KEY, String(Date.now() + 5000))
    })
  })
}

function showLogin() {
  const ov = document.getElementById("login-overlay")
  const u = document.getElementById("login-username")
  if (ov) { ov.classList.add("active"); ov.style.visibility = "visible" }
  setTimeout(() => { if (u) u.focus() }, 100)
}

function bindLoginForm() {
  const form = document.getElementById("login-form")
  if (!form) return
  form.addEventListener("submit", e => {
    e.preventDefault()
    const p = document.getElementById("login-password").value
    const err = document.getElementById("login-error")
    const card = document.querySelector(".login-card")
    if (p === LOGIN_PASS) {
      const ov = document.getElementById("login-overlay")
      if (ov) { ov.classList.remove("active"); ov.style.visibility = "hidden" }
      loadData()
    } else {
      if (err) err.textContent = "Senha incorreta."
      if (card) { card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake") }
    }
  })
}

// ========== UTILIDADES ==========
function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2) }

function fmt(v) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0)
}

function getDaysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate()
}

function getLabels() {
  const m = parseInt(appData.period), days = getDaysInMonth(selectedYear, m)
  const labels = []
  for (let d = 1; d <= days; d++) labels.push(`${String(d).padStart(2, "0")}/${String(m + 1).padStart(2, "0")}`)
  return labels
}

// ========== MODAL ==========
function openModal(type) {
  const modal = document.getElementById("modal")
  const title = document.getElementById("modal-title")
  const typeInput = document.getElementById("cat-type")
  const dueDateGroup = document.getElementById("due-date-group")
  const installmentArea = document.getElementById("installment-area")
  const paymentGroup = document.getElementById("payment-group")
  const hasInstCb = document.getElementById("cat-has-installments")
  const instFields = document.getElementById("installment-fields")
  const fixedCb = document.getElementById("cat-fixed-contract")
  const fixedFields = document.getElementById("fixed-contract-fields")

  typeInput.value = type
  document.getElementById("category-form").reset()
  document.getElementById("interest-rate-group").style.display = "none"
  if (instFields) instFields.style.display = "none"
  if (fixedFields) fixedFields.style.display = "none"

  if (type === "income") {
    title.textContent = "➕ NOVA RECEITA"
    dueDateGroup.style.display = "none"
    installmentArea.style.display = "none"
    paymentGroup.style.display = ""
  } else {
    title.textContent = "➖ NOVA DESPESA"
    dueDateGroup.style.display = "block"
    installmentArea.style.display = "block"
    paymentGroup.style.display = "none"
    if (hasInstCb) hasInstCb.checked = false
    if (fixedCb) fixedCb.checked = false
  }

  updateInstallmentPreview()
  modal.classList.add("active")
  setTimeout(() => document.getElementById("cat-name").focus(), 100)
}

function closeModal() {
  document.getElementById("modal").classList.remove("active")
  document.getElementById("category-form").reset()
  document.getElementById("due-date-group").style.display = "none"
  document.getElementById("installment-area").style.display = "none"
  document.getElementById("interest-rate-group").style.display = "none"
  const f = document.getElementById("installment-fields")
  if (f) f.style.display = "none"
  const ff = document.getElementById("fixed-contract-fields")
  if (ff) ff.style.display = "none"
}

// ========== DETALHES E QUITAR ==========
function openDetail(id) {
  initMonth(appData.period)
  const cat = appData.months[appData.period].categories.find(c => c.id === id)
  if (!cat) return

  const modal = document.getElementById("detail-modal")
  const title = document.getElementById("detail-title")
  const content = document.getElementById("detail-content")
  const settleBtn = document.getElementById("settle-btn-detail")

  title.textContent = cat.name.toUpperCase()

  let html = `
    <div class="report-item"><span>Tipo</span><strong>${cat.type === 'income' ? 'Receita' : 'Despesa'}</strong></div>
    <div class="report-item"><span>Modo</span><strong>${cat.mode === 'unit' ? 'Fixo' : 'Variável'}</strong></div>
  `

  if (cat.mode === 'unit') {
    html += `<div class="report-item"><span>Valor</span><strong>${fmt(cat.value)}</strong></div>`
  }

  if (cat.dueDay) {
    html += `<div class="report-item"><span>Vencimento</span><strong>Dia ${cat.dueDay}</strong></div>`
  }

  if (cat.type === "expense" && cat.hasInstallments) {
    html += `<div class="report-item"><span>Parcelas</span><strong>${cat.installments}x</strong></div>`
  }

  content.innerHTML = `<div class="movement-report">${html}</div>`

  if (cat.type === "expense" && !cat.isSettled) {
    settleBtn.style.display = "flex"
    settleBtn.onclick = () => settleCategory(id)
  } else {
    settleBtn.style.display = "none"
  }

  modal.classList.add("active")
}

function closeDetailModal() {
  document.getElementById("detail-modal").classList.remove("active")
}

function settleCategory(id) {
  if (!confirm("Marcar esta despesa como QUITADA? Ela sairá das listagens principais, mas continuará salva no sistema.")) return

  // Marcar como quitada em todos os meses
  Object.keys(appData.months).forEach(mk => {
    const cat = appData.months[mk].categories.find(c => c.id === id)
    if (cat) cat.isSettled = true
  })

  saveData()
  closeDetailModal()
  render()
}

function updateInstallmentPreview() {
  const preview = document.getElementById("installment-preview")
  if (!preview) return
  const type = document.getElementById("cat-type")?.value
  if (type !== "expense") { preview.innerHTML = ""; return }
  const val = parseFloat(document.getElementById("cat-value")?.value) || 0
  const mode = document.getElementById("cat-mode")?.value
  const hasInst = document.getElementById("cat-has-installments")?.checked
  if (!hasInst || mode !== "unit" || val <= 0) { preview.innerHTML = ""; return }
  const instMode = document.getElementById("installment-mode")?.value || "total"
  const count = parseInt(document.getElementById("cat-installments")?.value) || 1
  if (count <= 1) { preview.innerHTML = ""; return }
  let perMonth, totalVal
  if (instMode === "total") {
    perMonth = val / count; totalVal = val
  } else {
    perMonth = val; totalVal = val * count
  }
  preview.innerHTML = `<div class="info-box">📊 ${count}x de ${fmt(perMonth)} = Total: ${fmt(totalVal)}</div>`
}

// ========== ADICIONAR CATEGORIA ==========
function addCategory(e) {
  e.preventDefault()
  const name = document.getElementById("cat-name").value.trim()
  const mode = document.getElementById("cat-mode").value
  const type = document.getElementById("cat-type").value
  const rawVal = parseFloat(document.getElementById("cat-value").value) || 0
  const dueDay = parseInt(document.getElementById("cat-due-day").value) || null

  // Pagamento (receita)
  let payment = "pix"
  if (type === "income") {
    payment = document.getElementById("cat-payment").value
  }

  // Parcelas (despesa)
  let hasInstallments = false, installments = 1, installmentMode = "total", interestType = "none", interestRate = 0
  if (type === "expense") {
    hasInstallments = document.getElementById("cat-has-installments")?.checked || false
    if (hasInstallments) {
      installments = parseInt(document.getElementById("cat-installments")?.value) || 1
      installmentMode = document.getElementById("installment-mode")?.value || "total"
      interestType = document.getElementById("cat-interest-type")?.value || "none"
      interestRate = parseFloat(document.getElementById("cat-interest-rate")?.value) || 0
    }
  }

  // Contrato fixo
  const fixedContract = document.getElementById("cat-fixed-contract")?.checked || false
  const contractDuration = parseInt(document.getElementById("cat-contract-duration")?.value) || 0
  const contractUnit = document.getElementById("cat-contract-unit")?.value || null

  if (!name) { alert("Informe o nome da categoria."); return }
  if (mode === "unit" && rawVal <= 0) { alert("Informe um valor maior que zero."); return }

  // Calcular valor por mês (o que o sistema vai registrar por entrada)
  let monthlyValue = rawVal // para variável, não importa
  if (mode === "unit" && type === "expense" && hasInstallments && installments > 1) {
    if (installmentMode === "total") {
      // valor total: parcela = val/count
      monthlyValue = rawVal / installments
    } else {
      // parcela fixa: o valor JÁ É a parcela mensal
      monthlyValue = rawVal
    }
    // Juros
    if (interestType === "monthly" && interestRate > 0) {
      monthlyValue = monthlyValue * (1 + interestRate / 100)
    }
  }

  initMonth(appData.period)
  const cat = {
    id: genId(), name, mode, type, payment,
    value: monthlyValue,           // valor por parcela (ou total se não parcelado)
    originalValue: rawVal,          // valor digitado originalmente
    dueDay, hasInstallments, installments: hasInstallments ? installments : 1,
    installmentMode, interestType, interestRate,
    fixedContract, contractDuration: contractDuration > 0 ? contractDuration : null,
    contractUnit: contractUnit || null,
    isFixed: false, // será true se for dado fixo propagado
    isSettled: false // Nova propriedade para soft delete
  }

  appData.months[appData.period].categories.push(cat)
  saveData()
  closeModal()

  // Propagar para outros meses se tiver parcelas ou contrato fixo
  if (type === "expense" && mode === "unit") {
    if (hasInstallments && installments > 1 && dueDay) {
      scheduleInstallments(cat, parseInt(appData.period))
    }
    if (fixedContract && contractDuration > 0 && contractUnit) {
      applyFixedContract(cat, parseInt(appData.period))
    }
  }

  // Itens fixos mensais: propagar categoria para todos os meses do ano
  const isParcelado = hasInstallments && installments > 1
  const isContratoDeterminado = fixedContract && contractDuration > 0

  if (mode === "unit" && !isParcelado && !isContratoDeterminado) {
    propagateCategoryToAllMonths(cat)
  }

  // Marcar o dia de vencimento no mês atual se for modo fixo
  if (mode === "unit" && dueDay) {
    const dayIdx = Math.max(0, Math.min(30, dueDay - 1))
    if (!appData.months[appData.period].data[cat.id]) appData.months[appData.period].data[cat.id] = {}
    appData.months[appData.period].data[cat.id][dayIdx] = 1
  }

  // Marcar o dia de vencimento no mês atual se for modo fixo
  if (mode === "unit" && dueDay) {
    const dayIdx = Math.max(0, Math.min(30, dueDay - 1))
    if (!appData.months[appData.period].data[cat.id]) appData.months[appData.period].data[cat.id] = {}
    appData.months[appData.period].data[cat.id][dayIdx] = 1
  }

  saveData()
  render()
}

// ========== PROPAGAR CATEGORIA PARA TODOS OS MESES ==========
function propagateCategoryToAllMonths(cat) {
  const dueDayIdx = cat.dueDay ? Math.max(0, Math.min(30, cat.dueDay - 1)) : null

  for (let m = 0; m < 12; m++) {
    const mk = m.toString()
    if (!appData.months[mk]) appData.months[mk] = { categories: [], data: {} }

    // Garantir que a categoria existe no mês
    let existingCat = appData.months[mk].categories.find(c => c.id === cat.id)
    if (!existingCat) {
      existingCat = { ...cat }
      appData.months[mk].categories.push(existingCat)
    }

    // Se tiver dia de vencimento e for modo fixo, marcar automaticamente em todos os meses
    if (dueDayIdx !== null && cat.mode === "unit") {
      if (!appData.months[mk].data[cat.id]) appData.months[mk].data[cat.id] = {}
      appData.months[mk].data[cat.id][dueDayIdx] = 1
    }
  }
  saveData()
}

// ========== AGENDAR PARCELAS ==========
function scheduleInstallments(cat, startMonth) {
  const installments = cat.installments
  if (!(installments > 0) || !cat.dueDay) return
  const dueDayIdx = Math.max(0, Math.min(30, (parseInt(cat.dueDay) || 1) - 1))
  const cache = {}
  const getYD = (year) => {
    if (year === selectedYear) return appData
    if (!cache[year]) cache[year] = loadYearData(year)
    return cache[year]
  }
  const ensure = (year, mk) => {
    const d = getYD(year)
    if (!d.months[mk]) d.months[mk] = { categories: [], data: {} }
    if (!d.months[mk].categories.some(c => c.id === cat.id)) d.months[mk].categories.push({ ...cat })
    if (!d.months[mk].data[cat.id]) d.months[mk].data[cat.id] = {}
  }
  for (let k = 0; k < installments; k++) {
    const total = startMonth + k
    const yo = Math.floor(total / 12)
    const ty = selectedYear + yo
    if (ty < YEAR_START || ty > YEAR_END) continue
    const mi = total % 12, mk = mi.toString()
    ensure(ty, mk)
    const d = getYD(ty)
    d.months[mk].data[cat.id][dueDayIdx] = 1 // 1 = presente (valor já calculado em cat.value)
  }
  Object.keys(cache).forEach(y => { if (parseInt(y) !== selectedYear) saveYearData(parseInt(y), cache[y]) })
  saveData()
}

// ========== CONTRATO FIXO ==========
function applyFixedContract(cat, startMonth) {
  if (!cat.contractDuration || !cat.contractUnit || !cat.dueDay) return
  const duration = parseInt(cat.contractDuration)
  if (!(duration > 0)) return
  const dueDayIdx = Math.max(0, Math.min(30, (parseInt(cat.dueDay) || 1) - 1))
  if (cat.contractUnit === "months") {
    const cache = {}
    const getYD = (year) => { if (year === selectedYear) return appData; if (!cache[year]) cache[year] = loadYearData(year); return cache[year] }
    const ensure = (year, mk) => {
      const d = getYD(year)
      if (!d.months[mk]) d.months[mk] = { categories: [], data: {} }
      if (!d.months[mk].categories.some(c => c.id === cat.id)) d.months[mk].categories.push({ ...cat })
      if (!d.months[mk].data[cat.id]) d.months[mk].data[cat.id] = {}
    }
    for (let k = 0; k < duration; k++) {
      const total = startMonth + k
      const yo = Math.floor(total / 12), ty = selectedYear + yo
      if (ty < YEAR_START || ty > YEAR_END) continue
      const mi = total % 12, mk = mi.toString()
      ensure(ty, mk)
      const d = getYD(ty)
      if (d.months[mk].data[cat.id][dueDayIdx] == null) d.months[mk].data[cat.id][dueDayIdx] = 1
    }
    Object.keys(cache).forEach(y => { if (parseInt(y) !== selectedYear) saveYearData(parseInt(y), cache[y]) })
  } else if (cat.contractUnit === "days") {
    const m = parseInt(appData.period)
    const daysInMonth = getDaysInMonth(selectedYear, m)
    const startDayIdx = Math.max(0, Math.min(daysInMonth - 1, dueDayIdx))
    initMonth(appData.period)
    if (!appData.months[appData.period].data[cat.id]) appData.months[appData.period].data[cat.id] = {}
    for (let i = 0; i < duration; i++) {
      const d = startDayIdx + i
      if (d >= daysInMonth) break
      appData.months[appData.period].data[cat.id][d] = 1
    }
  }
  saveData()
}

// ========== REMOVER CATEGORIA ==========
function removeCategory(id) {
  if (!confirm("Remover esta categoria de TODOS os meses?")) return
  // Remove de todos os meses do ano atual
  Object.keys(appData.months).forEach(mk => {
    appData.months[mk].categories = appData.months[mk].categories.filter(c => c.id !== id)
    delete appData.months[mk].data[id]
  })
  saveData()
  render()
}

// ========== RENDERIZAR CATEGORIAS ==========
function renderCategories() {
  const container = document.getElementById("categories-container")
  initMonth(appData.period)
  const cats = appData.months[appData.period].categories.filter(c => !c.isSettled)
  if (!cats.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📋</div><p>Nenhuma categoria cadastrada.<br><small style="font-size:.8rem">Use os botões abaixo para adicionar receitas e despesas.</small></p></div>`
    return
  }
  const income = cats.filter(c => c.type === "income")
  const expense = cats.filter(c => c.type === "expense")
  let html = '<div class="categories-grid">'
  const renderCat = (cat) => {
    const payLabel = cat.payment === "pix" ? "📱 PIX" : cat.payment === "card" ? "💳 Cartão" : cat.payment === "cash" ? "💵 Dinheiro" : cat.payment === "all" ? "💰 Todos" : "—"
    const instInfo = cat.type === "expense" && cat.hasInstallments && cat.installments > 1
      ? `<div class="hint-text">💳 ${cat.installments}x de ${fmt(cat.value)} = ${fmt(cat.value * cat.installments)}</div>`
      : ''
    const contractInfo = cat.fixedContract && cat.contractDuration
      ? `<div class="hint-text">📅 Contrato: ${cat.contractDuration} ${cat.contractUnit === "months" ? "meses" : "dias"}</div>`
      : ''
    const dueDateHtml = cat.dueDay ? `<div class="category-due-date">📅 Vencimento: dia ${cat.dueDay}</div>` : ''
    return `<div class="category-card ${cat.type}" onclick="openDetail('${cat.id}')" style="cursor:pointer">
      <div class="category-header">
        <div>
          <div class="category-name">${cat.name}</div>
          ${cat.mode === "unit"
        ? `<div class="category-value ${cat.type}">${cat.type === "income" ? "+" : "-"} ${fmt(cat.value)}</div>`
        : `<div class="category-value ${cat.type}" style="font-size:.9rem;opacity:.8">Valor variável</div>`}
          ${instInfo}${contractInfo}
          <span class="category-badge ${cat.type}">${cat.type === "income" ? "📈 Receita" : "📉 Despesa"}</span>
          ${cat.type === "income" ? `<span class="category-badge ${cat.payment === "all" ? "all" : cat.payment}">${payLabel}</span>` : ''}
          ${dueDateHtml}
        </div>
        <button class="delete-btn" onclick="event.stopPropagation(); removeCategory('${cat.id}')" data-tooltip="Remover">🗑️</button>
      </div>
    </div>`
  }
  if (income.length) {
    html += `<div style="grid-column:1/-1;font-size:.75rem;color:var(--success);text-transform:uppercase;letter-spacing:2px;font-weight:600;margin-bottom:4px;">📈 Receitas (${income.length})</div>`
    income.forEach(c => { html += renderCat(c) })
  }
  if (expense.length) {
    html += `<div style="grid-column:1/-1;font-size:.75rem;color:var(--destructive);text-transform:uppercase;letter-spacing:2px;font-weight:600;margin-top:${income.length ? 12 : 0}px;margin-bottom:4px;">📉 Despesas (${expense.length})</div>`
    expense.forEach(c => { html += renderCat(c) })
  }
  html += '</div>'
  container.innerHTML = html
}

// ========== PERÍODO ==========
function setMonth(m) {
  appData.period = m.toString()
  initMonth(appData.period)
  saveData()
  render()
}
function setYear(y) {
  saveData(true)
  selectedYear = y
  const saved = localStorage.getItem(getKey())
  if (saved) {
    try { appData = JSON.parse(saved); if (!appData.months) appData.months = {}; if (!appData.period) appData.period = new Date().getMonth().toString() }
    catch (e) { appData = { period: new Date().getMonth().toString(), months: {} } }
  } else {
    appData = { period: appData.period || new Date().getMonth().toString(), months: {} }
  }
  initMonth(appData.period)
  render()
}
function renderMonthButtons() {
  const c = document.getElementById("month-selector")
  if (!c) return
  c.innerHTML = MONTH_NAMES.map((n, i) => `<button class="btn btn-outline ${appData.period === i.toString() ? "active" : ""}" onclick="setMonth(${i})">${n}</button>`).join("")
}
function renderYearButtons() {
  const c = document.getElementById("year-selector")
  if (!c) return
  let html = ""
  for (let y = YEAR_START; y <= YEAR_END; y++) html += `<button class="btn btn-outline ${y === selectedYear ? "active" : ""}" onclick="setYear(${y})">${y}</button>`
  c.innerHTML = html
}

// ========== VALORES ==========
function getValue(cid, i) {
  initMonth(appData.period)
  if (!appData.months[appData.period].data[cid]) appData.months[appData.period].data[cid] = {}
  return appData.months[appData.period].data[cid][i] || 0
}
function setValue(cid, i, v) {
  initMonth(appData.period)
  if (!appData.months[appData.period].data[cid]) appData.months[appData.period].data[cid] = {}
  const cat = appData.months[appData.period].categories.find(c => c.id === cid)
  const parsed = cat?.mode === "variable" ? parseFloat(v) : parseInt(v)
  appData.months[appData.period].data[cid][i] = isNaN(parsed) ? 0 : Math.max(0, parsed)
  saveData()
  updateRowTotal(cid)
  updateStats()
}

// Atualiza total de linha sem re-renderizar tudo
function updateRowTotal(cid) {
  const totalCell = document.getElementById(`total-${cid}`)
  if (!totalCell) return
  const t = calcCatTotal(cid)
  totalCell.textContent = fmt(t)
}

// ========== CÁLCULOS ==========
function calcCatTotal(cid) {
  const labels = getLabels()
  initMonth(appData.period)
  const cat = appData.months[appData.period].categories.find(c => c.id === cid)
  if (!cat) return 0
  let t = 0
  for (let i = 0; i < labels.length; i++) {
    const base = getValue(cid, i)
    if (cat.mode === "variable") {
      t += base
    } else {
      // base = quantidade de vezes, cat.value = valor por ocorrência
      t += base * cat.value
    }
  }
  return t
}

function calcGrandTotals(includeSettled = false) {
  let inc = 0, exp = 0, pix = 0, card = 0, cash = 0
  initMonth(appData.period)
  let cats = appData.months[appData.period].categories
  if (!includeSettled) cats = cats.filter(c => !c.isSettled)
  cats.forEach(c => {
    const v = calcCatTotal(c.id)
    if (c.type === "income") {
      inc += v
      if (c.payment === "pix") pix += v
      else if (c.payment === "card") card += v
      else if (c.payment === "cash") cash += v
      else if (c.payment === "all") { pix += v / 3; card += v / 3; cash += v / 3 }
    } else {
      exp += v
    }
  })
  return { income: inc, expense: exp, profit: inc - exp, pix, card, cash }
}

function calcPeriodTotals() {
  const labels = getLabels()
  const t = { income: [], expense: [] }
  initMonth(appData.period)
  const cats = appData.months[appData.period].categories.filter(c => !c.isSettled)
  for (let i = 0; i < labels.length; i++) {
    let inc = 0, exp = 0
    cats.forEach(c => {
      const base = getValue(c.id, i)
      if (c.type === "income") {
        inc += c.mode === "variable" ? base : base * c.value
      } else {
        exp += c.mode === "variable" ? base : base * c.value
      }
    })
    t.income.push(inc)
    t.expense.push(exp)
  }
  return t
}

function calcMonthlyTotals() {
  const income = [], expense = []
  for (let m = 0; m < 12; m++) {
    const mk = m.toString()
    let inc = 0, exp = 0
    if (appData.months[mk]) {
      const cats = appData.months[mk].categories.filter(c => !c.isSettled)
      const data = appData.months[mk].data
      const days = getDaysInMonth(selectedYear, m)
      cats.forEach(c => {
        let tot = 0
        for (let d = 0; d < days; d++) {
          const val = data[c.id]?.[d] || 0
          tot += c.mode === "variable" ? val : val * c.value
        }
        if (c.type === "income") inc += tot
        else exp += tot
      })
    }
    income.push(inc)
    expense.push(exp)
  }
  return { income, expense }
}

function calcAnnualRows() {
  const rows = []
  for (let year = YEAR_START; year <= YEAR_END; year++) {
    const data = year === selectedYear ? appData : loadYearData(year)
    if (!data || !data.months) continue
    let inc = 0, exp = 0
    for (let m = 0; m < 12; m++) {
      const mk = m.toString()
      if (!data.months[mk]) continue
      const cats = data.months[mk].categories
      const mdata = data.months[mk].data
      const days = getDaysInMonth(year, m)
      cats.forEach(c => {
        let tot = 0
        for (let d = 0; d < days; d++) {
          const val = mdata[c.id]?.[d] || 0
          tot += c.mode === "variable" ? val : val * c.value
        }
        if (c.type === "income") inc += tot
        else exp += tot
      })
    }
    if (inc === 0 && exp === 0) continue
    rows.push([String(year), fmt(inc), fmt(exp), fmt(inc - exp)])
  }
  return rows
}

// ========== PLANILHAS ==========
function renderSpreadsheet() {
  const labels = getLabels()
  initMonth(appData.period)
  const cats = appData.months[appData.period].categories.filter(c => !c.isSettled)
  renderTable("pix", labels, c => c.payment === "pix" && c.type === "income", cats)
  renderTable("card", labels, c => c.payment === "card" && c.type === "income", cats)
  renderTable("cash", labels, c => c.payment === "cash" && c.type === "income", cats)
  renderTable("allincome", labels, c => c.payment === "all" && c.type === "income", cats)
  renderTable("expense", labels, c => c.type === "expense", cats)
  renderMonthlyExpenseTable()
  renderMovementReport()
}

function renderTable(type, labels, filterFn, cats) {
  const header = document.getElementById(`${type}-header`)
  const body = document.getElementById(`${type}-body`)
  if (!header || !body) return
  const filtered = cats.filter(filterFn)
  if (!filtered.length) {
    header.innerHTML = ""
    body.innerHTML = `<tr><td colspan="33" class="empty-state" style="padding:24px;text-align:center;color:var(--muted-foreground);font-size:.85rem;">Nenhuma categoria cadastrada para esta planilha.</td></tr>`
    return
  }
  header.innerHTML = `<tr><th>Categoria</th>${labels.map(l => `<th>${l}</th>`).join("")}<th>Total</th></tr>`
  body.innerHTML = filtered.map(c => renderRow(c, labels)).join("")
}

function renderRow(c, labels) {
  const t = calcCatTotal(c.id)
  const isExp = c.type === "expense"
  const isVar = c.mode === "variable"
  const detailHtml = isExp && c.hasInstallments && c.installments > 1
    ? `<div class="expense-detail">${c.installments}x${isVar ? "" : ` ${fmt(c.value)}`}</div>` : ''
  return `<tr class="row-${c.type}">
    <td><span class="category-label ${c.type}" onclick="openDetail('${c.id}')" style="cursor:pointer">${isExp ? "➖" : "➕"} ${c.name}</span>${detailHtml}</td>
    ${labels.map((_, i) => `<td><input type="number" ${isVar ? 'step="0.01"' : 'step="1"'} min="0"
      value="${getValue(c.id, i) || ""}"
      onchange="setValue('${c.id}',${i},this.value)"
      placeholder="0"></td>`).join("")}
    <td class="total-cell ${c.type}" id="total-${c.id}">${fmt(t)}</td>
  </tr>`
}

function renderMonthlyExpenseTable() {
  const body = document.getElementById("monthly-expenses-body")
  if (!body) return
  body.innerHTML = MONTH_NAMES.map((name, m) => {
    const mk = m.toString()
    let total = 0
    if (appData.months[mk]) {
      const cats = appData.months[mk].categories.filter(c => c.type === "expense" && !c.isSettled)
      const data = appData.months[mk].data
      const days = getDaysInMonth(selectedYear, m)
      cats.forEach(c => {
        for (let d = 0; d < days; d++) {
          const val = data[c.id]?.[d] || 0
          total += c.mode === "variable" ? val : val * c.value
        }
      })
    }
    const isCurrent = m.toString() === appData.period
    return `<tr ${isCurrent ? 'style="background:rgba(212,175,55,.07);font-weight:600"' : ''}>
      <td>${name}${isCurrent ? ' ◀' : ''}</td>
      <td style="color:var(--destructive);font-weight:bold;">${fmt(total)}</td>
    </tr>`
  }).join("")
}

function renderMovementReport() {
  const c = document.getElementById("movement-report-container")
  if (!c) return
  const t = calcGrandTotals(false)
  const profit = t.income - t.expense
  c.innerHTML = `<div class="movement-report">
    <div class="report-item"><span>📈 Receitas Totais</span><strong style="color:var(--success)">${fmt(t.income)}</strong></div>
    <div class="report-item"><span>📉 Despesas Totais</span><strong style="color:var(--destructive)">${fmt(t.expense)}</strong></div>
    <hr style="border:0;border-top:1px solid var(--border);margin:15px 0">
    <div class="report-item"><span>📱 Via PIX</span><strong>${fmt(t.pix)}</strong></div>
    <div class="report-item"><span>💳 Via Cartão</span><strong>${fmt(t.card)}</strong></div>
    <div class="report-item"><span>💵 Via Dinheiro</span><strong>${fmt(t.cash)}</strong></div>
    <div class="report-total"><span>💰 LUCRO LÍQUIDO</span><strong style="color:var(--gold); font-size:1.4rem">${fmt(profit)}</strong></div>
    <div style="margin-top:15px; font-size:0.75rem; color:var(--muted-foreground); text-align:center; font-style:italic">
      * Itens marcados como "Quitados" não são somados neste relatório.
    </div>
  </div>`
}

// ========== STATS COM ANIMAÇÃO ==========
function animateValue(el, end, dur) {
  if (!el) return
  if (el._animFrame) cancelAnimationFrame(el._animFrame)
  const start = parseFloat(el.dataset.current || "0") || 0
  if (Math.abs(start - end) < 0.01) {
    el.dataset.current = end
    el.textContent = fmt(end)
    return
  }
  el.dataset.current = end
  const t0 = performance.now()
  const update = now => {
    const prog = Math.min(1, (now - t0) / dur)
    const ease = 1 - Math.pow(1 - prog, 3)
    el.textContent = fmt(start + (end - start) * ease)
    if (prog < 1) el._animFrame = requestAnimationFrame(update)
    else el._animFrame = null
  }
  el._animFrame = requestAnimationFrame(update)
}

function updateStats() {
  const t = calcGrandTotals()
  animateValue(document.getElementById("total-income"), t.income, 600)
  animateValue(document.getElementById("total-pix"), t.pix, 600)
  animateValue(document.getElementById("total-card"), t.card, 600)
  animateValue(document.getElementById("total-cash"), t.cash, 600)
  animateValue(document.getElementById("total-expenses"), t.expense, 600)
  animateValue(document.getElementById("total-profit"), t.profit, 600)
  renderMovementReport()
  updateAIAnalysis()
}

// ========== GRÁFICOS ==========
let charts = {}
function destroyCharts() { Object.values(charts).forEach(c => { if (c) c.destroy() }); charts = {} }

const PALETTE_GREEN = ["#22c55e", "#16a34a", "#15803d", "#166534", "#14532d", "#052e16"]
const PALETTE_RED = ["#ef4444", "#dc2626", "#b91c1c", "#991b1b", "#7f1d1d", "#450a0a"]
const PALETTE_MIXED = ["#22c55e", "#3b82f6", "#d4af37", "#ef4444", "#8b5cf6", "#f97316", "#06b6d4", "#ec4899"]

const chartDefaults = {
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { position: "bottom", labels: { color: "#e5e5e5", padding: 16, font: { size: 12, family: "Inter" }, usePointStyle: true, pointStyle: "circle" } } },
  animation: { duration: 700, easing: "easeOutCubic" }
}

function mkDoughnut(id, labels, data, colors) {
  const canvas = document.getElementById(id); if (!canvas) return null
  return new window.Chart(canvas, {
    type: "doughnut",
    data: { labels, datasets: [{ data, backgroundColor: colors, borderColor: "#050505", borderWidth: 3, hoverOffset: 12 }] },
    options: {
      ...chartDefaults, cutout: "62%", plugins: {
        ...chartDefaults.plugins,
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${fmt(ctx.parsed)}` } }
      }
    }
  })
}

function renderCharts() {
  destroyCharts()
  initMonth(appData.period)
  const cats = appData.months[appData.period].categories
  const ic = cats.filter(c => c.type === "income")
  const ec = cats.filter(c => c.type === "expense")
  const t = calcGrandTotals()

  // Receitas por categoria
  const incData = ic.map(c => calcCatTotal(c.id)).filter((_, i) => calcCatTotal(ic[i].id) > 0)
  const incLabels = ic.filter(c => calcCatTotal(c.id) > 0).map(c => c.name)
  if (incData.length) charts.income = mkDoughnut("income-pie-chart", incLabels, incData, PALETTE_GREEN)

  // Despesas por categoria
  const expData = ec.map(c => calcCatTotal(c.id)).filter((_, i) => calcCatTotal(ec[i].id) > 0)
  const expLabels = ec.filter(c => calcCatTotal(c.id) > 0).map(c => c.name)
  if (expData.length) charts.expense = mkDoughnut("expense-pie-chart", expLabels, expData, PALETTE_RED)

  // Formas de pagamento
  const payData = [t.pix, t.card, t.cash]
  if (payData.some(v => v > 0)) charts.payment = mkDoughnut("payment-pie-chart", ["📱 PIX", "💳 Cartão", "💵 Dinheiro"], payData, ["#22c55e", "#3b82f6", "#d4af37"])

  // Linha evolução diária
  const labels = getLabels()
  const pt = calcPeriodTotals()
  const profit = pt.income.map((v, i) => v - pt.expense[i])
  const lineCanvas = document.getElementById("line-chart")
  if (lineCanvas) {
    charts.line = new window.Chart(lineCanvas, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Receitas", data: pt.income, backgroundColor: "rgba(34,197,94,.7)", borderColor: "#22c55e", borderWidth: 1.5, borderRadius: 4, yAxisID: "y" },
          { label: "Despesas", data: pt.expense, backgroundColor: "rgba(239,68,68,.7)", borderColor: "#ef4444", borderWidth: 1.5, borderRadius: 4, yAxisID: "y" },
          { label: "Lucro Diário", data: profit, type: "line", borderColor: "#d4af37", backgroundColor: "rgba(212,175,55,.12)", fill: true, tension: .4, borderWidth: 2.5, pointRadius: 3, pointHoverRadius: 6, yAxisID: "y" }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", labels: { color: "#e5e5e5", font: { size: 12, family: "Inter" }, usePointStyle: true } },
          tooltip: { mode: "index", intersect: false, callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}` } }
        },
        scales: {
          x: { grid: { color: "rgba(255,255,255,.04)" }, ticks: { color: "#a1a1aa", font: { family: "Inter", size: 10 }, maxRotation: 45 } },
          y: { grid: { color: "rgba(255,255,255,.06)" }, ticks: { color: "#a1a1aa", font: { family: "Inter" }, callback: v => fmt(v) } }
        },
        animation: { duration: 800, easing: "easeOutQuart" }
      }
    })
  }

  // Linha evolução mensal
  const mt = calcMonthlyTotals()
  const mProfit = mt.income.map((v, i) => v - mt.expense[i])
  const monthlyCanvas = document.getElementById("monthly-line-chart")
  if (monthlyCanvas) {
    charts.monthly = new window.Chart(monthlyCanvas, {
      type: "line",
      data: {
        labels: MONTH_NAMES.map(n => n.slice(0, 3)),
        datasets: [
          { label: "Receitas", data: mt.income, borderColor: "#22c55e", backgroundColor: "rgba(34,197,94,.1)", fill: true, tension: .4, borderWidth: 2.5, pointBackgroundColor: "#22c55e", pointRadius: 5, pointHoverRadius: 8 },
          { label: "Despesas", data: mt.expense, borderColor: "#ef4444", backgroundColor: "rgba(239,68,68,.1)", fill: true, tension: .4, borderWidth: 2.5, pointBackgroundColor: "#ef4444", pointRadius: 5, pointHoverRadius: 8 },
          { label: "Lucro", data: mProfit, borderColor: "#d4af37", backgroundColor: "rgba(212,175,55,.1)", fill: true, tension: .4, borderWidth: 2.5, pointBackgroundColor: "#d4af37", pointRadius: 5, pointHoverRadius: 8 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", labels: { color: "#e5e5e5", font: { size: 12, family: "Inter" }, usePointStyle: true } },
          tooltip: { mode: "index", intersect: false, callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}` } }
        },
        scales: {
          x: { grid: { color: "rgba(255,255,255,.04)" }, ticks: { color: "#a1a1aa", font: { family: "Inter" } } },
          y: { grid: { color: "rgba(255,255,255,.06)" }, ticks: { color: "#a1a1aa", font: { family: "Inter" }, callback: v => fmt(v) } }
        },
        animation: { duration: 900, easing: "easeOutQuart" }
      }
    })
  }
}

// ========== RENDER PRINCIPAL ==========
// ========== NAVEGAÇÃO POR ABAS ==========
function switchTab(tabId) {
  // Esconder todos os conteúdos de abas
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.remove('active')
  })

  // Remover classe ativa de todos os botões de abas
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('active')
  })

  // Mostrar o conteúdo da aba selecionada
  const activeContent = document.getElementById(tabId)
  if (activeContent) activeContent.classList.add('active')

  // Ativar o botão correspondente de forma robusta
  document.querySelectorAll('.tab-btn').forEach(btn => {
    if (btn.getAttribute('onclick')?.includes(`'${tabId}'`)) {
      btn.classList.add('active')
    }
  })

  // Garantir que o conteúdo seja renderizado ao trocar de aba
  if (tabId === 'tab-graficos') {
    setTimeout(renderCharts, 50)
  } else if (tabId === 'tab-periodo') {
    renderYearButtons()
    renderMonthButtons()
  } else if (tabId === 'tab-planilhas') {
    renderSpreadsheet()
  } else if (tabId === 'tab-resumo') {
    updateAIGreeting()
    updateAIAnalysis()
  }

  // Salvar a última aba aberta
  localStorage.setItem('lastTab', tabId)
}

function render() {
  renderYearButtons()
  renderMonthButtons()
  renderCategories()
  renderSpreadsheet()
  updateStats()
  renderCharts()
  updateAIGreeting()
  updateAIAnalysis()

  // Restaurar última aba ou abrir a primeira por padrão (Resumo)
  const lastTab = localStorage.getItem('lastTab') || 'tab-resumo'
  switchTab(lastTab)
}

function updateAIGreeting() {
  const hour = new Date().getHours()
  let greeting = ""
  if (hour >= 5 && hour < 12) greeting = "Bom dia! ☀️"
  else if (hour >= 12 && hour < 18) greeting = "Boa tarde! 🌤️"
  else greeting = "Boa noite! 🌙"

  const greetingArea = document.getElementById("greeting-area")
  if (greetingArea) greetingArea.textContent = greeting
}

function updateAIAnalysis() {
  const content = document.getElementById("ai-analysis-content")
  if (!content) return

  const totals = calcGrandTotals(false)
  const balance = totals.income - totals.expense
  const monthIdx = parseInt(appData.period)
  const monthName = MONTH_NAMES[monthIdx] || "Mês atual"

  let statusText = ""
  let insights = []

  if (totals.income === 0 && totals.expense === 0) {
    statusText = `Olá! Identifiquei que você ainda não registrou movimentações para o mês de <b>${monthName}</b>. <br><br>Para começar sua jornada financeira, cadastre suas fontes de renda e despesas na aba <b>CATEGORIAS</b>.`
  } else {
    if (balance > 0) {
      statusText = `Sua situação financeira em <b>${monthName}</b> está positiva! Você teve uma receita de <b>${fmt(totals.income)}</b> e despesas de <b>${fmt(totals.expense)}</b>, resultando em um lucro líquido de <span class="balance-positive"><b>${fmt(balance)}</b></span>.`
      insights.push("Ótimo trabalho mantendo o saldo positivo! Considere investir uma parte desse lucro.")
    } else if (balance < 0) {
      statusText = `Atenção: Suas despesas (<b>${fmt(totals.expense)}</b>) superaram suas receitas (<b>${fmt(totals.income)}</b>) em <b>${monthName}</b>. Você está com um saldo negativo de <span class="balance-negative"><b>${fmt(Math.abs(balance))}</b></span>.`
      insights.push("Seu saldo está no vermelho. É importante revisar gastos não essenciais imediatamente.")
    } else {
      statusText = `Você está no <b>"zero a zero"</b> em <b>${monthName}</b>. Suas receitas e despesas se equivalem em <b>${fmt(totals.income)}</b>.`
      insights.push("Tente reduzir pequenas despesas variáveis para criar uma margem de segurança.")
    }

    // Analisar despesas altas
    const cats = appData.months[appData.period].categories.filter(c => c.type === "expense" && !c.isSettled)
    if (cats.length > 0) {
      const sortedCats = [...cats].sort((a, b) => calcCatTotal(b.id) - calcCatTotal(a.id))
      const highest = sortedCats[0]
      const highestValue = calcCatTotal(highest.id)

      if (highestValue > (totals.income * 0.4) && totals.income > 0) {
        insights.push(`A categoria <b>${highest.name}</b> representa mais de 40% da sua receita. Verifique se há como renegociar ou reduzir este valor.`)
      }

      const variableExpenses = cats.filter(c => c.mode === "variable")
      const totalVar = variableExpenses.reduce((acc, c) => acc + calcCatTotal(c.id), 0)
      if (totalVar > (totals.expense * 0.5) && totals.expense > 0) {
        insights.push("Mais da metade de suas despesas são <b>variáveis</b>. Geralmente, é nestas categorias que encontramos os maiores desperdícios.")
      }
    }
  }

  let insightsHtml = ""
  if (insights.length > 0) {
    insightsHtml = `
      <div class="ai-insight-box">
        <div class="ai-insight-title">✨ ANÁLISE DE ESTRATÉGIA</div>
        ${insights.map(i => `<div class="ai-insight-item"><span class="ai-insight-icon">💡</span>${i}</div>`).join('')}
      </div>
    `
  }

  content.innerHTML = `
    <div class="ai-status-text">${statusText}</div>
    ${insightsHtml}
  `
}

// ========== LIMPAR DADOS ==========
function clearAllData() {
  if (!confirm("Limpar TODOS os dados deste usuário para o ano " + selectedYear + "? Esta ação não pode ser desfeita.")) return
  appData = { period: appData.period, months: {} }
  initMonth(appData.period)
  saveData()
  render()
}

// ========== AJUDA ==========
const HELP_CONTENT = {
  categorias: {
    title: "Categorias e Serviços",
    html: "<p>Aqui você registra o que entra (receita) e o que sai (despesa).</p><ul><li><strong>➕ Receita:</strong> Serviços, produtos ou qualquer entrada de dinheiro. Escolha a forma de pagamento (PIX, Cartão, Dinheiro ou Todos).</li><li><strong>➖ Despesa:</strong> Contas, compras ou qualquer saída. Para despesas parceladas, marque 'Há parcelas'.</li><li><strong>Fixo:</strong> Valor sempre igual (ex: mensalidade R$500). Variável: você preenche o valor na tabela.</li><li><strong>Parcelas:</strong> 'Valor Total' divide automaticamente (R$1000 em 4x = R$250/mês). 'Parcela Fixa' você informa o valor de cada parcela.</li></ul>"
  },
  selecao_mes: {
    title: "Seleção de Ano e Mês",
    html: "<p>Navegue entre meses e anos para ver os dados de cada período.</p><ul><li>Clique em um mês para ver as planilhas daquele período.</li><li>As categorias cadastradas aparecem em todos os meses automaticamente.</li><li>Cada mês tem seus próprios valores preenchidos nas tabelas.</li></ul>"
  },
  planilha_pix: {
    title: "Planilha PIX",
    html: "<p>Registre quantas vezes cada serviço foi realizado via PIX.</p><ul><li>Para categorias <strong>Fixas</strong>: coloque 1 no dia em que ocorreu.</li><li>Para categorias <strong>Variáveis</strong>: coloque o valor em reais diretamente.</li><li>O total é calculado automaticamente.</li></ul>"
  },
  planilha_despesas: {
    title: "Planilha de Despesas",
    html: "<p>Registro de todas as saídas de dinheiro.</p><ul><li>Para despesas fixas: coloque 1 no dia do pagamento.</li><li>Para despesas variáveis: coloque o valor gasto.</li><li>O sistema já sabe o valor de cada categoria e calcula o total.</li></ul>"
  },
  graficos: {
    title: "Gráficos e Análises",
    html: "<p>Visualize a saúde financeira de forma visual.</p><ul><li><strong>Distribuição:</strong> Quanto cada categoria representa do total.</li><li><strong>Formas de Pagamento:</strong> Quanto veio de PIX, Cartão e Dinheiro.</li><li><strong>Evolução Diária:</strong> Receitas e despesas dia a dia no mês.</li><li><strong>Evolução Mensal:</strong> Comparativo dos 12 meses do ano.</li></ul>"
  }
}
function showHelp(topic) {
  const ov = document.getElementById("help-overlay")
  const t = document.getElementById("help-title")
  const co = document.getElementById("help-content")
  const c = HELP_CONTENT[topic]
  if (!ov || !c) return
  t.textContent = c.title; co.innerHTML = c.html
  ov.classList.add("active")
}
function closeHelp() {
  const ov = document.getElementById("help-overlay")
  if (ov) ov.classList.remove("active")
}

// ========== EXPORT PDF ==========
function getPrintableChart(chart) {
  if (!chart) return null
  const orig = JSON.parse(JSON.stringify(chart.options.plugins.legend.labels))
  chart.options.plugins.legend.labels.color = "#000"
  chart.options.plugins.legend.labels.font = { size: 13, family: "Inter" }
  if (chart.options.scales) {
    ["x", "y"].forEach(ax => {
      if (chart.options.scales[ax]) {
        chart.options.scales[ax].ticks.color = "#000"
        chart.options.scales[ax].grid.color = "rgba(0,0,0,.1)"
      }
    })
  }
  chart.update("none")
  const cv = chart.canvas
  const tmp = document.createElement("canvas"); tmp.width = cv.width; tmp.height = cv.height
  const tc = tmp.getContext("2d"); tc.fillStyle = "#fff"; tc.fillRect(0, 0, tmp.width, tmp.height)
  tc.drawImage(cv, 0, 0)
  const img = tmp.toDataURL("image/png", 1)
  chart.options.plugins.legend.labels.color = orig.color || "#e5e5e5"
  chart.options.plugins.legend.labels.font = orig.font || { size: 12, family: "Inter" }
  if (chart.options.scales) {
    ["x", "y"].forEach(ax => {
      if (chart.options.scales[ax]) {
        chart.options.scales[ax].ticks.color = "#a1a1aa"
        chart.options.scales[ax].grid.color = "rgba(255,255,255,.05)"
      }
    })
  }
  chart.update("none")
  return img
}

function exportPDF() {
  if (!window.jspdf) { alert("Biblioteca PDF não carregada."); return }
  const { jsPDF } = window.jspdf
  const doc = new jsPDF("p", "mm", "a4")
  const labels = getLabels()
  initMonth(appData.period)
  const cats = appData.months[appData.period].categories
  const monthName = MONTH_NAMES[parseInt(appData.period)]

  doc.setFontSize(20); doc.setTextColor(0)
  doc.text(`RELATÓRIO FINANCEIRO — ${DISPLAY_NAME}`, 105, 18, { align: "center" })
  doc.setFontSize(10); doc.setTextColor(80)
  doc.text(`${monthName} / ${selectedYear}   |   Gerado em ${new Date().toLocaleString("pt-BR")}`, 105, 26, { align: "center" })

  const genBody = (filtered) => filtered.map(c => {
    const rowVals = labels.map((_, i) => { const b = getValue(c.id, i); return fmt(c.mode === "variable" ? b : b * c.value) })
    return [c.name, ...rowVals, fmt(calcCatTotal(c.id))]
  })
  const head = [["Categoria", ...labels, "Total"]]
  let y = 35
  const sections = [
    { label: "PLANILHA PIX", filter: c => c.payment === "pix" && c.type === "income", color: [34, 197, 94] },
    { label: "PLANILHA CARTÃO", filter: c => c.payment === "card" && c.type === "income", color: [59, 130, 246] },
    { label: "PLANILHA DINHEIRO", filter: c => c.payment === "cash" && c.type === "income", color: [212, 175, 55] },
    { label: "PLANILHA TODOS OS PAGAMENTOS", filter: c => c.payment === "all" && c.type === "income", color: [180, 140, 40] },
    { label: "PLANILHA DESPESAS", filter: c => c.type === "expense", color: [239, 68, 68] }
  ]
  sections.forEach(s => {
    const f = cats.filter(s.filter)
    if (!f.length) return
    if (y > 240) { doc.addPage(); y = 20 }
    doc.setFontSize(13); doc.setTextColor(0); doc.text(s.label, 14, y)
    doc.autoTable({ head, body: genBody(f), startY: y + 4, theme: "grid", headStyles: { fillColor: s.color, textColor: [255, 255, 255] }, styles: { fontSize: 6 } })
    y = doc.lastAutoTable.finalY + 10
  })
  const gt = calcGrandTotals(true)
  if (y > 240) { doc.addPage(); y = 20 }
  doc.setFontSize(13); doc.setTextColor(0); doc.text("RESUMO FINANCEIRO", 14, y)
  doc.autoTable({ body: [["Receitas Totais", fmt(gt.income)], ["Despesas Totais", fmt(gt.expense)], ["Via PIX", fmt(gt.pix)], ["Via Cartão", fmt(gt.card)], ["Via Dinheiro", fmt(gt.cash)], ["LUCRO LÍQUIDO", fmt(gt.profit)]], startY: y + 4, theme: "plain", styles: { fontSize: 10, fontStyle: "bold" } })
  const annualRows = calcAnnualRows()
  if (annualRows.length) {
    let ay = doc.lastAutoTable.finalY + 10
    if (ay > 240) { doc.addPage(); ay = 20 }
    doc.setFontSize(12); doc.text("EVOLUÇÃO ANUAL", 14, ay)
    doc.autoTable({ head: [["Ano", "Receitas", "Despesas", "Lucro"]], body: annualRows, startY: ay + 4, theme: "grid", styles: { fontSize: 9 } })
  }
  doc.addPage()
  doc.setFontSize(16); doc.setTextColor(0); doc.text("ANÁLISE GRÁFICA", 105, 16, { align: "center" })
  const imgLine = getPrintableChart(charts.line)
  if (imgLine) { doc.setFontSize(12); doc.text("Evolução Diária", 14, 28); doc.addImage(imgLine, "PNG", 10, 32, 190, 80) }
  const imgMonthly = getPrintableChart(charts.monthly)
  if (imgMonthly) { doc.setFontSize(12); doc.text("Evolução Mensal", 14, 122); doc.addImage(imgMonthly, "PNG", 10, 126, 190, 80) }
  doc.addPage()
  doc.setFontSize(14); doc.text("DISTRIBUIÇÃO DE RECEITAS", 14, 16)
  const imgInc = getPrintableChart(charts.income)
  if (imgInc) doc.addImage(imgInc, "PNG", 14, 22, 85, 85)
  doc.text("DISTRIBUIÇÃO DE DESPESAS", 110, 16)
  const imgExp = getPrintableChart(charts.expense)
  if (imgExp) doc.addImage(imgExp, "PNG", 110, 22, 85, 85)
  doc.setFontSize(14); doc.text("FORMAS DE PAGAMENTO", 14, 118)
  const imgPay = getPrintableChart(charts.payment)
  if (imgPay) doc.addImage(imgPay, "PNG", 57, 124, 95, 90)
  doc.save(`relatorio-${APP_NAME}-${monthName}-${selectedYear}.pdf`)
}

// ========== INICIALIZAÇÃO ==========
document.addEventListener("DOMContentLoaded", () => {
  // Tema Claro/Escuro
  const themeToggle = document.getElementById("theme-toggle")
  const currentTheme = localStorage.getItem("theme") || "dark"

  if (currentTheme === "light") {
    document.documentElement.setAttribute("data-theme", "light")
  }

  themeToggle?.addEventListener("click", () => {
    let theme = document.documentElement.getAttribute("data-theme")
    if (theme === "light") {
      document.documentElement.removeAttribute("data-theme")
      localStorage.setItem("theme", "dark")
    } else {
      document.documentElement.setAttribute("data-theme", "light")
      localStorage.setItem("theme", "light")
    }
  })

  // Fechar modais
  document.getElementById("modal")?.addEventListener("click", e => { if (e.target.id === "modal") closeModal() })
  document.getElementById("detail-modal")?.addEventListener("click", e => { if (e.target.id === "detail-modal") closeDetailModal() })
  document.getElementById("help-overlay")?.addEventListener("click", e => { if (e.target.id === "help-overlay") closeHelp() })
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeModal(); closeDetailModal(); closeHelp() } })
  bindNavigationBypass()

  // Mostrar/ocultar valor conforme modo
  const modeSelect = document.getElementById("cat-mode")
  const valueGroup = document.getElementById("value-group")
  const toggleValue = () => {
    if (!modeSelect || !valueGroup) return
    const isUnit = modeSelect.value === "unit"
    valueGroup.style.display = isUnit ? "" : "none"
    document.getElementById("cat-value").required = isUnit
  }
  modeSelect?.addEventListener("change", toggleValue)
  toggleValue()

  // Parcelas
  document.getElementById("cat-has-installments")?.addEventListener("change", function () {
    const fields = document.getElementById("installment-fields")
    if (fields) fields.style.display = this.checked ? "block" : "none"
    updateInstallmentPreview()
  })

  // Modo parcela (total vs fixa)
  document.getElementById("installment-mode")?.addEventListener("change", updateInstallmentPreview)
  document.getElementById("cat-installments")?.addEventListener("input", updateInstallmentPreview)
  document.getElementById("cat-value")?.addEventListener("input", updateInstallmentPreview)

  // Juros
  document.getElementById("cat-interest-type")?.addEventListener("change", function () {
    const rg = document.getElementById("interest-rate-group")
    if (rg) rg.style.display = this.value === "monthly" ? "block" : "none"
    updateInstallmentPreview()
  })

  // Contrato fixo
  document.getElementById("cat-fixed-contract")?.addEventListener("change", function () {
    const ff = document.getElementById("fixed-contract-fields")
    if (ff) ff.style.display = this.checked ? "block" : "none"
  })

  bindLoginForm()
  simulateLoadingAndStart()
})

window.addEventListener("beforeunload", () => saveData(true))
