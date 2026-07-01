// AquaCalc — расчётное ядро рыбоводства в УЗВ/проточной системе (РФ 2025)
// Чистые функции, перенос из референс-калькулятора.

export const fmt = (n) => Math.round(n || 0).toLocaleString('ru-RU');
export const fmtM = (n) => {
  const a = Math.abs(n || 0);
  if (a >= 1e6) return (n / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' млн ₽';
  if (a >= 1e3) return (n / 1e3).toLocaleString('ru-RU', { maximumFractionDigits: 0 }) + ' тыс ₽';
  return fmt(n) + ' ₽';
};

// Пресеты по видам рыб
export const SPECIES = {
  clarias: { name: 'Клариевый сом', price: 260, fcr: 0.9, dens: 300, weight: 1.2, cyc: 2.5, surv: 95, feed: 110, fry: 15, temp: 27, vol: 200, staff: 3,
    hint: 'Тепловодный (26–30 °C), дышит атм. воздухом → сверхплотная посадка, быстрый рост. Самый рентабельный вид для УЗВ.' },
  trout: { name: 'Радужная форель', price: 480, fcr: 1.3, dens: 80, weight: 0.4, cyc: 1.3, surv: 90, feed: 130, fry: 25, temp: 16, vol: 900, staff: 6,
    hint: 'Холодноводная (14–18 °C), низкая плотность → нужен большой объём, УЗВ капиталоёмко. Маржа тонкая.' },
  sturgeon: { name: 'Осётр (мясо)', price: 950, fcr: 1.8, dens: 55, weight: 2.0, cyc: 0.5, surv: 92, feed: 150, fry: 90, temp: 21, vol: 700, staff: 6,
    hint: 'Длинный цикл (2+ года на мясо), высокая цена. На мясе маржа скромная — основной доход даёт икра.' },
  tilapia: { name: 'Тиляпия', price: 320, fcr: 1.4, dens: 90, weight: 0.6, cyc: 2.0, surv: 93, feed: 115, fry: 12, temp: 28, vol: 450, staff: 4,
    hint: 'Тепловодная (26–30 °C), неприхотлива, быстрый рост, но требует много тепла в РФ — только УЗВ.' },
  pikeperch: { name: 'Судак', price: 600, fcr: 1.5, dens: 45, weight: 1.0, cyc: 0.9, surv: 85, feed: 160, fry: 60, temp: 20, vol: 600, staff: 5,
    hint: 'Премиальный вид, капризен к качеству воды и корму, ниже выживаемость — высокий риск.' },
};

export const defaultState = {
  species: 'clarias', sys: 'uzv', site: 'build', heat: 'gas', caviar: 'meat', tax: 'eshn',
  vol: 200, rent: 250, dens: 300, weight: 1.2, cyc: 2.5, surv: 95, fcr: 0.9, feed: 110, fry: 15,
  price: 260, elec: 7.5, gas: 7.5, temp: 27, staff: 3, salary: 65, disc: 18, lag: 8,
  brood: 200, cavYield: 3, cavPeriod: 2, cavPrice: 45000, cavAge: 6,
  capSub: 0, feedSub: 0, loanShare: 0, loanRate: 5, loanTerm: 7,
};

// применить пресет вида рыбы поверх состояния
export function applySpecies(state, speciesKey) {
  const s = SPECIES[speciesKey];
  return {
    ...state, species: speciesKey,
    price: s.price, fcr: s.fcr, dens: s.dens, weight: s.weight, cyc: s.cyc,
    surv: s.surv, feed: s.feed, fry: s.fry, temp: s.temp, vol: s.vol, staff: s.staff,
  };
}

// IRR методом бисекции
export function irr(cfs) {
  const npvAt = (r) => cfs.reduce((s, cf, t) => s + cf / Math.pow(1 + r, t), 0);
  let lo = -0.9, hi = 5, flo = npvAt(lo), fhi = npvAt(hi);
  if (flo * fhi > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2, fm = npvAt(mid);
    if (Math.abs(fm) < 1) return mid;
    if (flo * fm < 0) { hi = mid; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}

// ГЛАВНАЯ ФУНКЦИЯ РАСЧЁТА
export function computeFish(st) {
  const vol = +st.vol, uzv = st.sys === 'uzv', dens = +st.dens, weight = +st.weight, cyc = +st.cyc;
  const surv = +st.surv / 100, fcr = +st.fcr, feedP = +st.feed, fryP = +st.fry, price = +st.price;
  const elec = +st.elec, gasP = +st.gas, temp = +st.temp, staff = +st.staff, salary = +st.salary * 1000;
  const disc = +st.disc / 100, lag = +st.lag, taxMode = st.tax, site = st.site, heat = st.heat;
  const capSub = +st.capSub / 100, feedSub = +st.feedSub / 100;
  const loanShare = +st.loanShare / 100, loanRate = +st.loanRate / 100, loanTerm = +st.loanTerm;

  // производство (мясо)
  const standing = vol * dens;
  const production = standing * cyc;
  const harvested = production / weight;
  const stocked = harvested / surv;
  const meatRevenue = production * price;

  // осетровая икра
  const isSturgeon = st.species === 'sturgeon';
  const caviarOn = isSturgeon && st.caviar === 'caviar';
  let caviarRev = 0, broodOpex = 0, caviarCapex = 0, matAge = 0, caviarKg = 0;
  if (caviarOn) {
    const brood = +st.brood, cy = +st.cavYield, cp = +st.cavPeriod, cprice = +st.cavPrice;
    matAge = +st.cavAge;
    caviarKg = (brood / cp) * cy;
    caviarRev = caviarKg * cprice;
    const broodBio = brood * 12;
    broodOpex = broodBio * 0.012 * 300 * feedP + brood * 3500;
    caviarCapex = (brood * 12 / 40) * (8000 + (uzv ? 32000 : 9000)) + brood * 9000;
  }
  const revenue = meatRevenue + caviarRev;

  // CAPEX (классы: b здание 20л, e оборуд. 8л, p бассейны 15л, x не аморт.)
  const capex = [];
  const areaM2 = vol * 0.9 + 40;
  if (site === 'build') {
    let perM2 = 20000 * Math.pow(800 / Math.max(200, areaM2), 0.12);
    perM2 = Math.min(32000, Math.max(12000, perM2));
    capex.push(['Здание/цех (утепл., полы, дренаж)', areaM2 * perM2, fmt(perM2) + ' ₽/м² × ' + fmt(areaM2) + ' м²', 'b']);
  } else {
    const rentP = +st.rent;
    capex.push(['Подготовка ангара под УЗВ', areaM2 * 4000, fmt(4000) + ' ₽/м²', 'b']);
    capex.push(['Депозит по аренде (2 мес.)', areaM2 * rentP * 2, fmt(rentP) + ' ₽/м²·мес × 2', 'x']);
  }
  capex.push(['Бассейны (стеклопластик/ПП)', vol * 8000, fmt(8000) + ' ₽/м³', 'p']);
  const coreM3 = uzv ? 32000 : 9000;
  capex.push([uzv ? 'УЗВ-модуль (био/мех. фильтр, УФ, оксигенация, насосы)' : 'Водоподача, механ. фильтрация, насосы',
    vol * coreM3, fmt(coreM3) + ' ₽/м³', 'e']);
  capex.push(['Кислородная станция (генератор PSA)', 400000 + vol * 250, 'оксигенация', 'e']);
  capex.push(['Резервный дизель-генератор', 300000 + vol * 150, 'защита от отключений энергии', 'e']);
  capex.push(['Аварийная оксигенация (ресивер + автозапуск)', 200000 + vol * 60, 'страховка биомассы', 'e']);
  capex.push(['Малёк-участок / инкубатор', 250000 + vol * 120, 'подращивание молоди', 'e']);
  capex.push(['Автоматика, кормушки, контроль качества воды', 150000 + vol * 500, '', 'e']);
  capex.push(['Убойно-холодильный участок', 300000 + vol * 80, 'первичная обработка', 'e']);
  if (caviarOn) capex.push(['Маточник осетра (бассейны + УЗВ + молодь)', caviarCapex, 'стадо для икры', 'e']);

  const capexSub = capex.reduce((s, r) => s + r[1], 0);
  const contingency = capexSub * 0.08;
  capex.push(['Проектирование, ПНР, непредвиденные (8%)', contingency, '', 'e']);
  const capexAssets = capexSub + contingency;
  const depr = capex.filter((r) => r[3] === 'b').reduce((s, r) => s + r[1], 0) / 20
    + capex.filter((r) => r[3] === 'p').reduce((s, r) => s + r[1], 0) / 15
    + capex.filter((r) => r[3] === 'e').reduce((s, r) => s + r[1], 0) / 8;

  // OPEX (в год)
  const opex = [];
  const feedCost = production * fcr * feedP * (1 - feedSub);
  opex.push(['Корма', feedCost, fmt(fcr) + ' FCR × ' + fmt(feedP) + ' ₽/кг' + (feedSub > 0 ? ' − субсидия ' + (feedSub * 100) + '%' : '')]);
  const fryCost = stocked * fryP;
  opex.push(['Малёк / молодь', fryCost, fmt(stocked) + ' шт × ' + fmt(fryP) + ' ₽']);
  const payroll = staff * salary * 12 * 1.302;
  opex.push(['Фонд оплаты труда', payroll, staff + ' чел × ' + fmt(salary) + ' ₽ × 12 + взносы']);
  const kWhPerKg = uzv ? 3.5 : 1.2;
  const procKWh = production * kWhPerKg;
  opex.push(['Электроэнергия (насосы, фильтры, O₂)', procKWh * elec, fmt(procKWh) + ' кВт·ч · ' + kWhPerKg + ' кВт·ч/кг']);
  const exch = uzv ? 0.08 : 8.0;
  const makeup = vol * exch * 365;
  const dT = Math.max(0, temp - 8);
  const heatKWh = makeup * 1000 * 4.186 * dT / 3600;
  if (heat === 'gas') {
    const m3 = heatKWh / (9.3 * 0.92);
    opex.push(['Подогрев воды (газ)', m3 * gasP, fmt(m3) + ' м³ газа · подпитка ' + fmt(makeup) + ' м³']);
  } else if (heat === 'pump') {
    const hp = heatKWh / 3.5;
    opex.push(['Подогрев воды (тепл. насос)', hp * elec, fmt(hp) + ' кВт·ч (COP 3,5)']);
  } else {
    const hk = heatKWh / 0.98;
    opex.push(['Подогрев воды (электро)', hk * elec, fmt(hk) + ' кВт·ч (ТЭН)']);
  }
  opex.push(['Вода и водоотведение', makeup * 45, fmt(45) + ' ₽/м³ × ' + fmt(makeup) + ' м³']);
  opex.push(['Ветеринария, реагенты, соль', production * 12 + vol * 300, 'препараты, поддержка биофильтра']);
  if (site === 'rent') {
    const rentP = +st.rent;
    opex.push(['Аренда помещения', areaM2 * rentP * 12, fmt(rentP) + ' ₽/м²·мес × ' + fmt(areaM2) + ' м²']);
  }
  if (caviarOn) opex.push(['Содержание маточного стада', broodOpex, fmt(+st.brood) + ' самок · корм + вет']);
  opex.push(['Упаковка, логистика, сбыт', production * 14, fmt(14) + ' ₽/кг']);
  opex.push(['Прочее и маркетинг', vol * 400 + revenue * 0.02, '']);

  const opexTotal = opex.reduce((s, r) => s + r[1], 0);
  const workingCap = opexTotal * lag / 12;
  capex.push(['Оборотный капитал (до 1-й реализации)', workingCap, lag + ' мес операционных расходов', 'x']);
  const capexTotal = capexAssets + workingCap;

  // финансирование
  const capexGrant = capexTotal * capSub;
  const netInvest = capexTotal - capexGrant;
  const borrowed = netInvest * loanShare;
  const equity = netInvest - borrowed;
  const annuity = borrowed > 0 ? (loanRate > 0 ? borrowed * loanRate / (1 - Math.pow(1 + loanRate, -loanTerm)) : borrowed / loanTerm) : 0;
  const interestAvg = borrowed * loanRate * 0.55;
  const financed = capSub > 0 || loanShare > 0;

  // P&L
  const taxRate = taxMode === 'eshn' ? 0.06 : (taxMode === 'usn' ? 0.15 : 0);
  const ebitda = revenue - opexTotal;
  const ebit = ebitda - depr;
  const ebt = ebit - interestAvg;
  const tax = ebt > 0 ? ebt * taxRate : 0;
  const netProfit = ebt - tax;
  const margin = revenue > 0 ? netProfit / revenue * 100 : 0;
  const ebitdaMargin = revenue > 0 ? ebitda / revenue * 100 : 0;

  // денежный поток на собственный капитал, NPV, IRR
  const HORIZON = caviarOn ? Math.max(9, matAge + 3) : 7;
  const rampY = (y) => (y <= 3 ? [0.6, 0.85, 1.0][y - 1] : 1.0);
  const fcf = [-equity];
  for (let y = 1; y <= HORIZON; y++) {
    const meat = meatRevenue * rampY(y);
    const cav = caviarOn && y >= matAge ? caviarRev : 0;
    const eb = meat + cav - opexTotal;
    const intY = y <= loanTerm ? interestAvg : 0;
    const ebtY = eb - depr - intY;
    const taxY = ebtY > 0 ? ebtY * taxRate : 0;
    const debt = y <= loanTerm ? annuity : 0;
    fcf.push(eb - taxY - debt);
  }
  const npv = fcf.reduce((s, cf, t) => s + cf / Math.pow(1 + disc, t), 0);
  const irrV = irr(fcf);
  let cum = 0, paybackY = Infinity;
  for (let t = 1; t < fcf.length; t++) {
    const prev = cum; cum += fcf[t];
    if (prev < Math.abs(fcf[0]) && cum >= Math.abs(fcf[0])) { paybackY = (t - 1) + (Math.abs(fcf[0]) - prev) / fcf[t]; break; }
  }
  const paybackM = paybackY === Infinity ? Infinity : paybackY * 12;
  const irrTxt = irrV == null ? 'н/д' : (irrV * 100).toFixed(0) + '%';

  // вердикт
  let verdict;
  if (netProfit <= 0) {
    verdict = { level: 'bad', ic: '⛔', text: 'Модель убыточна. После амортизации и налогов прибыль отрицательна. Частые причины в УЗВ — дорогой подогрев воды и электроэнергия. Смените вид рыбы, тепловой насос или поднимите цену/плотность.' };
  } else if (paybackM > 72 || margin < 10 || (irrV != null && irrV < disc)) {
    verdict = { level: 'mid', ic: '⚠️', text: `Проект на грани. IRR ${irrTxt} против ставки ${(disc * 100).toFixed(0)}%, чистая маржа ${margin.toFixed(1)}%. Прибыль есть, но запас мал — оптимизируйте корм (FCR), энергетику и сбыт.` };
  } else {
    verdict = { level: 'good', ic: '✅', text: `Экономика привлекательна. IRR ${irrTxt} > ставки ${(disc * 100).toFixed(0)}%, чистая маржа ${margin.toFixed(1)}%, окупаемость ≈ ${paybackM < 24 ? Math.round(paybackM) + ' мес' : paybackY.toFixed(1) + ' лет'}.` };
  }

  // юнит-экономика
  const unit = [
    ['Единовременная биомасса', fmt(standing) + ' кг'],
    ['Товарный выпуск', fmt(production) + ' кг/год (' + (production / 1000).toFixed(1) + ' т)'],
    ['Посажено малька', fmt(stocked) + ' шт/год'],
    ['Продуктивность объёма', (production / vol).toFixed(0) + ' кг/м³·год'],
    ['Себестоимость кг', fmt((opexTotal + depr) / Math.max(1, production)) + ' ₽/кг'],
    ['Доля корма в OpEx', (feedCost / opexTotal * 100).toFixed(0) + '%'],
    ['CapEx на кг мощности', fmt(capexTotal / Math.max(1, production)) + ' ₽/кг'],
    ['Чистая прибыль с м³', fmt(netProfit / vol) + ' ₽/м³·год'],
  ];

  // P&L
  const pl = [];
  if (caviarOn) {
    pl.push(['Выручка · рыба', meatRevenue, '']);
    pl.push(['Выручка · икра', caviarRev, '']);
    pl.push(['= Выручка всего', revenue, 'm']);
  } else {
    pl.push(['Выручка', revenue, '']);
  }
  pl.push(['− Операционные расходы (OpEx)', -opexTotal, '']);
  pl.push(['= EBITDA', ebitda, 'm']);
  pl.push(['− Амортизация', -depr, '']);
  if (interestAvg > 0) pl.push(['− Проценты по кредиту (ср.)', -interestAvg, '']);
  pl.push(['= Прибыль до налога', ebt, 'm']);
  pl.push(['− Налог (' + (taxMode === 'none' ? 'льгота 0%' : (taxRate * 100) + '%') + ')', -tax, '']);
  pl.push(['= Чистая прибыль', netProfit, 't']);

  // инвест-показатели
  const inv = [['Полные инвестиции (CapEx)', fmt(capexTotal) + ' ₽']];
  if (capexGrant > 0) inv.push(['− Грант (возмещение ' + (capSub * 100) + '%)', '−' + fmt(capexGrant) + ' ₽']);
  if (borrowed > 0) {
    inv.push(['− Льготный кредит (' + (loanShare * 100) + '%)', '−' + fmt(borrowed) + ' ₽']);
    inv.push(['Платёж по кредиту', '−' + fmt(annuity) + ' ₽/год']);
  }
  if (financed) inv.push(['Собственные средства', fmt(equity) + ' ₽']);
  inv.push(['NPV (' + HORIZON + ' лет, ставка ' + (disc * 100).toFixed(0) + '%)', fmt(npv) + ' ₽']);
  inv.push([(financed ? 'IRR на капитал' : 'IRR') + ' (' + HORIZON + ' лет)', irrTxt]);
  inv.push(['Окупаемость ' + (financed ? 'собств. средств' : ''), paybackM === Infinity ? '>' + HORIZON + ' лет' : paybackY.toFixed(1) + ' лет']);
  inv.push(['Годовая амортизация', fmt(depr) + ' ₽']);
  inv.push(['Рентабельность ' + (financed ? 'капитала' : 'инвестиций'), (netProfit / Math.max(1, equity) * 100).toFixed(1) + '% / год']);
  if (caviarOn) inv.push(['Икра: доход с года', matAge + '-го · ' + fmt(caviarRev) + ' ₽/год']);

  // графики
  const opexLabels = opex.map((r) => r[0]);
  const opexData = opex.map((r) => r[1]);

  // денежный поток 36 мес (на собств. капитал, только мясо в 3-летнем окне)
  const cashLabels = ['Старт'], cashData = [-equity];
  let bal = -equity;
  const ramp3 = [0.6, 0.85, 1.0];
  for (let y = 0; y < 3; y++) {
    const yr = y + 1;
    const eb = meatRevenue * ramp3[y] - opexTotal;
    const intY = yr <= loanTerm ? interestAvg : 0;
    const ebt2 = eb - depr - intY;
    const taxY = ebt2 > 0 ? ebt2 * taxRate : 0;
    const debt = yr <= loanTerm ? annuity : 0;
    const monthly = (eb - taxY - debt) / 12;
    for (let m = 1; m <= 12; m++) { bal += monthly; cashLabels.push('Г' + yr + '·М' + m); cashData.push(bal); }
  }

  // выручка/затраты/прибыль по годам (мясо)
  const yearRev = ramp3.map((r) => meatRevenue * r);
  const yearCost = ramp3.map(() => opexTotal);
  const yearProfit = yearRev.map((r, i) => { const eb = r - yearCost[i], e2 = eb - depr, tY = e2 > 0 ? e2 * taxRate : 0; return e2 - tY; });

  return {
    production, meatRevenue, caviarRev, caviarKg, revenue, caviarOn, matAge,
    capex, capexTotal, depr, opex, opexTotal,
    capexGrant, borrowed, equity, annuity, financed,
    ebitda, ebitdaMargin, netProfit, margin,
    npv, irr: irrV, irrTxt, paybackY, paybackM, HORIZON,
    verdict, unit, pl, inv,
    opexLabels, opexData, cashLabels, cashData, yearRev, yearCost, yearProfit,
  };
}
