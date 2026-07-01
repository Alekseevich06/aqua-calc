'use client';

import { useState, useMemo } from 'react';
import {
  Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale,
  BarElement, PointElement, LineElement, Filler,
} from 'chart.js';
import { Doughnut, Bar, Line } from 'react-chartjs-2';
import { computeFish, applySpecies, defaultState, SPECIES, fmt, fmtM } from '../lib/calc';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, PointElement, LineElement, Filler);
ChartJS.defaults.color = '#8a99ac';
ChartJS.defaults.font.family = "'Inter',sans-serif";
ChartJS.defaults.font.size = 11.5;

const PALETTE = ['#22b3d8', '#4aa8ff', '#3ddc84', '#ffb020', '#9d7bff', '#6fe3ff', '#2dd4bf', '#f472b6', '#a3e635', '#ff8fa3'];

function Slider({ label, unit, value, min, max, step, onChange, hint }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <div className="field">
      <div className="lbl"><span>{label}</span><b>{value}{unit && <em>{unit}</em>}</b></div>
      <input type="range" min={min} max={max} step={step} value={value}
        style={{ '--p': p + '%' }} onChange={(e) => onChange(Number(e.target.value))} />
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

function Seg({ options, value, onChange }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

export default function FishCalculator() {
  const [st, setSt] = useState(defaultState);
  const [tab, setTab] = useState('over');
  const set = (k, v) => setSt((s) => ({ ...s, [k]: v }));
  const r = useMemo(() => computeFish(st), [st]);

  const isSturgeon = st.species === 'sturgeon';
  const speciesHint = SPECIES[st.species].hint;

  // ---- chart data ----
  const pie = {
    labels: r.opexLabels,
    datasets: [{ data: r.opexData, backgroundColor: PALETTE, borderColor: '#141b24', borderWidth: 2, hoverOffset: 8 }],
  };
  const pieOpts = {
    responsive: true, maintainAspectRatio: false, cutout: '62%',
    plugins: {
      legend: { position: 'right', labels: { boxWidth: 10, boxHeight: 10, padding: 9, font: { size: 11 } } },
      tooltip: { callbacks: { label: (c) => ' ' + c.label + ': ' + fmt(c.parsed) + ' ₽ (' + (c.parsed / c.dataset.data.reduce((a, b) => a + b, 0) * 100).toFixed(1) + '%)' } },
    },
  };
  const capexBar = {
    labels: ['CapEx (старт)', 'OpEx (в год)'],
    datasets: [{ data: [r.capexTotal, r.opexTotal], backgroundColor: ['#22b3d8', '#ffb020'], borderRadius: 8, barThickness: 60 }],
  };
  const capexBarOpts = {
    indexAxis: 'y', responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + fmt(c.parsed.x) + ' ₽' } } },
    scales: { x: { grid: { color: '#26313f' }, ticks: { callback: (v) => fmtM(v) } }, y: { grid: { display: false } } },
  };
  const cash = {
    labels: r.cashLabels,
    datasets: [{
      label: 'Накопленный денежный поток', data: r.cashData,
      borderColor: '#22b3d8', borderWidth: 2.5, tension: 0.3, pointRadius: 0, pointHoverRadius: 5, fill: true,
      backgroundColor: (ctx) => {
        const { ctx: c, chartArea } = ctx.chart; if (!chartArea) return 'rgba(34,179,216,.1)';
        const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        g.addColorStop(0, 'rgba(34,179,216,.28)'); g.addColorStop(1, 'rgba(34,179,216,0)'); return g;
      },
    }],
  };
  const cashOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' Баланс: ' + fmt(c.parsed.y) + ' ₽' } } },
    scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 12, autoSkip: true } }, y: { grid: { color: '#26313f' }, ticks: { callback: (v) => fmtM(v) } } },
  };
  const yearBar = {
    labels: ['Год 1', 'Год 2', 'Год 3'],
    datasets: [
      { label: 'Выручка', data: r.yearRev, backgroundColor: '#22b3d8', borderRadius: 6 },
      { label: 'OpEx', data: r.yearCost, backgroundColor: '#ffb020', borderRadius: 6 },
      { label: 'Чистая прибыль', data: r.yearProfit, backgroundColor: '#3ddc84', borderRadius: 6 },
    ],
  };
  const yearBarOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { position: 'top', labels: { boxWidth: 10, padding: 12 } }, tooltip: { callbacks: { label: (c) => ' ' + c.dataset.label + ': ' + fmt(c.parsed.y) + ' ₽' } } },
    scales: { x: { grid: { display: false } }, y: { grid: { color: '#26313f' }, ticks: { callback: (v) => fmtM(v) } } },
  };

  return (
    <div className="app">
      {/* ============ SIDEBAR ============ */}
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">🐟</div>
          <div>
            <h1>Aqua OS</h1>
            <p>Финмодель рыбоводства в УЗВ · РФ 2025</p>
          </div>
        </div>

        <div className="section-title">Объект и система</div>
        <div className="field">
          <div className="lbl"><span>Формат объекта</span></div>
          <Seg value={st.site} onChange={(v) => set('site', v)}
            options={[{ v: 'build', label: 'Строю цех' }, { v: 'rent', label: 'Арендую ангар' }]} />
        </div>
        <div className="field">
          <div className="lbl"><span>Тип водоснабжения</span></div>
          <select value={st.sys} onChange={(e) => set('sys', e.target.value)}>
            <option value="uzv">УЗВ — замкнутое водоснабжение</option>
            <option value="flow">Проточная система</option>
          </select>
          <div className="hint">{st.sys === 'uzv'
            ? 'УЗВ: дорогое оборудование, но экономит воду и тепло — критично для холодного климата.'
            : 'Проточная: дешевле оборудование, но огромный расход воды и тепла на её подогрев.'}</div>
        </div>
        <Slider label="Объём бассейнов" unit="м³" value={st.vol} min={10} max={3000} step={10} onChange={(v) => set('vol', v)} />
        {st.site === 'rent' && (
          <Slider label="Ставка аренды" unit="₽/м²·мес" value={st.rent} min={100} max={1500} step={25} onChange={(v) => set('rent', v)} />
        )}

        <div className="section-title">Объект выращивания</div>
        <div className="field">
          <div className="lbl"><span>Вид рыбы</span></div>
          <select value={st.species} onChange={(e) => setSt((s) => applySpecies(s, e.target.value))}>
            <option value="clarias">Клариевый (африканский) сом</option>
            <option value="trout">Радужная форель</option>
            <option value="sturgeon">Осётр (на мясо)</option>
            <option value="tilapia">Тиляпия</option>
            <option value="pikeperch">Судак</option>
          </select>
          <div className="hint">{speciesHint}</div>
        </div>
        <Slider label="Плотность посадки" unit="кг/м³" value={st.dens} min={20} max={400} step={5} onChange={(v) => set('dens', v)} />
        <Slider label="Товарный вес особи" unit="кг" value={st.weight} min={0.2} max={3} step={0.1} onChange={(v) => set('weight', v)} />
        <Slider label="Оборотов в год" unit="×" value={st.cyc} min={0.4} max={3} step={0.1} onChange={(v) => set('cyc', v)}
          hint="Сколько полных товарных партий снимается за год (зависит от вида и темпа роста)." />
        <Slider label="Выживаемость" unit="%" value={st.surv} min={70} max={98} step={1} onChange={(v) => set('surv', v)} />

        <div className="section-title">Корм и малёк</div>
        <Slider label="Кормовой коэффициент (FCR)" value={st.fcr} min={0.8} max={2.5} step={0.1} onChange={(v) => set('fcr', v)} />
        <Slider label="Цена корма" unit="₽/кг" value={st.feed} min={60} max={220} step={5} onChange={(v) => set('feed', v)} />
        <Slider label="Цена малька / молоди" unit="₽/шт" value={st.fry} min={5} max={150} step={5} onChange={(v) => set('fry', v)} />

        {isSturgeon && (
          <>
            <div className="section-title">Осетровая икра</div>
            <div className="field">
              <div className="lbl"><span>Направление</span></div>
              <Seg value={st.caviar} onChange={(v) => set('caviar', v)}
                options={[{ v: 'meat', label: 'Только мясо' }, { v: 'caviar', label: 'Мясо + икра' }]} />
              <div className="hint">Икра — основной доход осетроводства, но требует длинного горизонта (самки созревают 6–8 лет).</div>
            </div>
            {st.caviar === 'caviar' && (
              <>
                <Slider label="Маточное стадо (самок)" unit="гол" value={st.brood} min={20} max={3000} step={20} onChange={(v) => set('brood', v)} />
                <Slider label="Выход икры с самки за съём" unit="кг" value={st.cavYield} min={1} max={6} step={0.5} onChange={(v) => set('cavYield', v)} />
                <Slider label="Периодичность съёма («дойка»)" unit="года" value={st.cavPeriod} min={1} max={3} step={0.5} onChange={(v) => set('cavPeriod', v)} />
                <Slider label="Цена икры" unit="₽/кг" value={st.cavPrice} min={20000} max={120000} step={1000} onChange={(v) => set('cavPrice', v)} />
                <Slider label="Возраст 1-го съёма" unit="лет" value={st.cavAge} min={4} max={9} step={1} onChange={(v) => set('cavAge', v)}
                  hint="До этого года маточное стадо только растят — доход по икре ещё не идёт." />
              </>
            )}
          </>
        )}

        <div className="section-title">Экономика</div>
        <Slider label="Цена реализации" unit="₽/кг" value={st.price} min={150} max={2000} step={10} onChange={(v) => set('price', v)} />
        <Slider label="Электроэнергия" unit="₽/кВт·ч" value={st.elec} min={3} max={12} step={0.1} onChange={(v) => set('elec', v)} />

        <div className="section-title">Тепловой режим воды</div>
        <Slider label="Температура выращивания" unit="°C" value={st.temp} min={10} max={30} step={1} onChange={(v) => set('temp', v)}
          hint="Подогрев подпиточной воды от ~8 °C (источник) до рабочей температуры круглый год." />
        <div className="field">
          <div className="lbl"><span>Источник тепла</span></div>
          <Seg value={st.heat} onChange={(v) => set('heat', v)}
            options={[{ v: 'gas', label: 'Газ' }, { v: 'elec', label: 'ТЭН' }, { v: 'pump', label: 'Тепл. насос' }]} />
          <div className="hint">{st.heat === 'pump'
            ? 'Тепловой насос (COP 3,5) резко снижает затраты на подогрев воды.'
            : st.heat === 'elec' ? 'Прямой электронагрев (ТЭН) — самый дорогой способ подогрева воды.'
              : 'Газовый котёл (КПД 92%) — базовый вариант подогрева.'}</div>
        </div>
        {st.heat === 'gas' && (
          <Slider label="Цена газа" unit="₽/м³" value={st.gas} min={5} max={12} step={0.1} onChange={(v) => set('gas', v)} />
        )}

        <div className="section-title">Персонал</div>
        <div className="row2">
          <Slider label="Сотрудников" value={st.staff} min={1} max={40} step={1} onChange={(v) => set('staff', v)} />
          <Slider label="Средняя ЗП" unit="т.₽" value={st.salary} min={30} max={150} step={5} onChange={(v) => set('salary', v)} />
        </div>

        <div className="section-title">Финансовая модель</div>
        <div className="field">
          <div className="lbl"><span>Налоговый режим</span></div>
          <select value={st.tax} onChange={(e) => set('tax', e.target.value)}>
            <option value="eshn">ЕСХН — 6% (доходы − расходы)</option>
            <option value="usn">УСН 15% (доходы − расходы)</option>
            <option value="none">Льгота для с/х — 0%</option>
          </select>
        </div>
        <Slider label="Ставка дисконтирования" unit="%" value={st.disc} min={5} max={30} step={1} onChange={(v) => set('disc', v)} />
        <Slider label="Срок до первой реализации" unit="мес" value={st.lag} min={3} max={24} step={1} onChange={(v) => set('lag', v)}
          hint="Рыба растёт долго — оборотный капитал крупнее, чем в тепличном бизнесе." />

        <div className="section-title">Господдержка и финансирование</div>
        <Slider label="Возмещение капзатрат" unit="% CapEx" value={st.capSub} min={0} max={50} step={5} onChange={(v) => set('capSub', v)}
          hint="Субсидия на создание/модернизацию объектов АПК — типично до 20%." />
        <Slider label="Субсидия на корма" unit="% затрат" value={st.feedSub} min={0} max={30} step={5} onChange={(v) => set('feedSub', v)} />
        <Slider label="Доля льготного кредита" unit="% инвест." value={st.loanShare} min={0} max={80} step={5} onChange={(v) => set('loanShare', v)}
          hint="Льготные инвесткредиты Минсельхоза — снижают потребность в собственных средствах и поднимают IRR на капитал." />
        {st.loanShare > 0 && (
          <div className="row2">
            <Slider label="Ставка" unit="%" value={st.loanRate} min={1} max={15} step={0.5} onChange={(v) => set('loanRate', v)} />
            <Slider label="Срок" unit="лет" value={st.loanTerm} min={3} max={10} step={1} onChange={(v) => set('loanTerm', v)} />
          </div>
        )}
      </aside>

      {/* ============ CONTENT ============ */}
      <main className="content">
        <div className="kpis">
          <div className="kpi">
            <div className="k-l">💰 Выручка / год</div>
            <div className="k-v">{fmtM(r.revenue)}</div>
            <div className="k-s">{r.caviarOn ? fmt(r.production) + ' кг рыбы + ' + fmt(r.caviarKg) + ' кг икры' : fmt(r.production) + ' кг · ' + st.price + ' ₽/кг'}</div>
          </div>
          <div className="kpi g">
            <div className="k-l">📈 Чистая прибыль / год</div>
            <div className={'k-v ' + (r.netProfit >= 0 ? 'pos' : 'neg')}>{fmtM(r.netProfit)}</div>
            <div className="k-s">EBITDA {fmtM(r.ebitda)} / год</div>
          </div>
          <div className="kpi b">
            <div className="k-l">🎯 Рентабельность</div>
            <div className="k-v">{r.margin.toFixed(1)}%</div>
            <div className="k-s">чистая · EBITDA {r.ebitdaMargin.toFixed(0)}%</div>
          </div>
          <div className="kpi v">
            <div className="k-l">⏳ Окупаемость</div>
            <div className="k-v">{r.paybackM === Infinity ? '>' + r.HORIZON + ' лет' : (r.paybackM < 24 ? Math.round(r.paybackM) + ' мес' : r.paybackY.toFixed(1) + ' лет')}</div>
            <div className="k-s">{r.financed ? 'собств. ' : 'инвестиции '}{fmtM(r.equity)}</div>
          </div>
        </div>

        <div className={'verdict ' + r.verdict.level}>
          <span className="ic">{r.verdict.ic}</span>
          <div>{r.verdict.text}</div>
        </div>

        <div className="tabs">
          <button className={tab === 'over' ? 'on' : ''} onClick={() => setTab('over')}>📊 Сводка</button>
          <button className={tab === 'charts' ? 'on' : ''} onClick={() => setTab('charts')}>📉 Графики</button>
          <button className={tab === 'est' ? 'on' : ''} onClick={() => setTab('est')}>🧾 Детальная смета</button>
        </div>

        {tab === 'over' && (
          <section>
            <div className="grid2 a">
              <div className="panel-card">
                <h3>Структура операционных затрат</h3>
                <div className="sub">Распределение годового OpEx по статьям</div>
                <div className="chart-wrap"><Doughnut data={pie} options={pieOpts} /></div>
              </div>
              <div className="panel-card">
                <h3>Производственные показатели</h3>
                <div className="sub">Юнит-экономика хозяйства</div>
                <table><tbody>
                  {r.unit.map((row, i) => (
                    <tr key={i}><td className="muted">{row[0]}</td><td className="num"><b>{row[1]}</b></td></tr>
                  ))}
                </tbody></table>
              </div>
            </div>
            <div className="grid2">
              <div className="panel-card">
                <h3>Отчёт о прибылях (P&amp;L), год</h3>
                <div className="sub">От выручки до чистой прибыли</div>
                <table><tbody>
                  {r.pl.map((row, i) => (
                    <tr key={i} className={row[2] === 't' ? 'total' : row[2] === 'm' ? 'grp' : ''}>
                      <td>{row[0]}</td><td className="num">{fmt(row[1])} ₽</td>
                    </tr>
                  ))}
                </tbody></table>
              </div>
              <div className="panel-card">
                <h3>Инвестиционные показатели</h3>
                <div className="sub">Горизонт {r.HORIZON} лет с учётом дисконтирования</div>
                <table><tbody>
                  {r.inv.map((row, i) => (
                    <tr key={i}><td className="muted">{row[0]}</td><td className="num"><b>{row[1]}</b></td></tr>
                  ))}
                </tbody></table>
              </div>
            </div>
            <div className="panel-card">
              <h3>CapEx vs OpEx</h3>
              <div className="sub">Стартовые инвестиции против годовых операционных расходов</div>
              <div className="chart-wrap short"><Bar data={capexBar} options={capexBarOpts} /></div>
            </div>
          </section>
        )}

        {tab === 'charts' && (
          <section>
            <div className="panel-card">
              <h3>Прогноз денежного потока · 36 месяцев</h3>
              <div className="sub">Накопленный кэш на собственный капитал с учётом выхода на мощность (год 1 — 60%, год 2 — 85%, год 3 — 100%)</div>
              <div className="chart-wrap tall"><Line data={cash} options={cashOpts} /></div>
            </div>
            <div className="grid2">
              <div className="panel-card">
                <h3>Распределение OpEx</h3>
                <div className="sub">Круговая диаграмма затрат</div>
                <div className="chart-wrap"><Doughnut data={pie} options={pieOpts} /></div>
              </div>
              <div className="panel-card">
                <h3>Выручка vs Затраты по годам</h3>
                <div className="sub">Первые 3 года эксплуатации</div>
                <div className="chart-wrap"><Bar data={yearBar} options={yearBarOpts} /></div>
              </div>
            </div>
          </section>
        )}

        {tab === 'est' && (
          <section>
            <div className="panel-card">
              <h3>💵 Капитальные затраты (CapEx)</h3>
              <div className="sub">Единовременные инвестиции на запуск</div>
              <table><tbody>
                <tr className="grp"><td>Статья</td><td className="num">Сумма</td></tr>
                {r.capex.map((row, i) => (
                  <tr key={i}><td>{row[0]}{row[2] && <div className="muted">{row[2]}</div>}</td><td className="num">{fmt(row[1])} ₽</td></tr>
                ))}
                <tr className="total"><td>ИТОГО CapEx</td><td className="num">{fmt(r.capexTotal)} ₽</td></tr>
              </tbody></table>
            </div>
            <div className="panel-card">
              <h3>🔁 Операционные затраты (OpEx), в год</h3>
              <div className="sub">Ежегодные эксплуатационные расходы</div>
              <table><tbody>
                <tr className="grp"><td>Статья</td><td className="num">В год</td><td className="num">В месяц</td></tr>
                {r.opex.map((row, i) => (
                  <tr key={i}><td>{row[0]}{row[2] && <div className="muted">{row[2]}</div>}</td><td className="num">{fmt(row[1])} ₽</td><td className="num muted">{fmt(row[1] / 12)} ₽</td></tr>
                ))}
                <tr className="total"><td>ИТОГО OpEx</td><td className="num">{fmt(r.opexTotal)} ₽</td><td className="num">{fmt(r.opexTotal / 12)} ₽</td></tr>
              </tbody></table>
            </div>
            <div className="foot">
              <b>Методика (УЗВ).</b> Модель использует усреднённые рыночные коэффициенты РФ на 2025 г.
              Производство = объём × плотность × обороты. Корм = выпуск × FCR × цена корма. Подогрев воды считается
              по нагреву подпиточной воды (УЗВ — 8%/сут, проточная — многократный обмен) от 8 °C до рабочей температуры.
              В CapEx заложены резервный генератор и аварийная оксигенация. Оценочный расчёт, не является инвестиционной рекомендацией.
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
