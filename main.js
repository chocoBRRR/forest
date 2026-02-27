/**
 * main.js
 * Multi-level dashboard logic (year + month) with site filtering.
 */

// ═══════════════════════════════════════════════════════════════════
// TIME STATE
// ═══════════════════════════════════════════════════════════════════
let timeLevel = 'year'; // 'year' | 'month'
let currentYear = 2026;
let currentMonth = 2; // February default
let currentSite = 'all';

const MONTHS_FR = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

// ═══════════════════════════════════════════════════════════════════
// BASE FEB DATA (existing source)
// ═══════════════════════════════════════════════════════════════════
const BASE_CB = [709,497,503,902,318,656,1127,850,372,186,270,668,776,1168,246,550,738,160,366,708,426,198,482,1127,1570];
const BASE_HT = [590.83,414.17,419.17,751.67,265,546.67,939.17,708.33,310,155,225,556.67,646.67,973.33,205,458.33,615,133.33,305,590,355,165,401.67,939.17,1308.33];

const DATA_LP = [
  [96, 154,  0, 60], [90,  84, 80, 20], [74,  88, 40, 75], [160, 236,  0, 70],
  [58,  50,  0, 40], [106, 186, 60, 30], [170, 242, 90,115], [158, 146, 25,110],
  [56,  92,  0, 40], [30,  88,  0, 20], [24,  84, 20, 20], [144, 132,  0, 95],
  [150, 138, 20, 10], [106, 268, 20,140], [54,  60, 20,  0], [86,  82, 40, 20],
  [174, 128, 60, 60], [12,   0, 30,  0], [86,  48,  0, 70], [134, 150, 25, 55],
  [78,  82, 10, 30], [14,  62, 10, 40], [110,  80, 10, 30], [200, 178, 80, 90],
  [220, 230,170,110],
];

const DATA_MV = [
  [ 68, 206,  10, 115], [36, 132,  45,  10], [28, 158,  30,  10], [68, 208, 120,  40],
  [ 16,  64,  50,  40], [ 0, 244,   0,  30], [36, 324,  30, 120], [32, 254,   0, 125],
  [  8, 156,  10,  10], [ 0,  28,  10,  10], [46,  36,  20,  20], [37, 200,  20,  40],
  [ 86, 232,  55,  85], [66, 328,  60, 180], [26,  46,   0,  40], [28, 204,  10,  80],
  [ 12, 184,  30,  90], [ 0,  88,  10,  20], [28,  64,   0,  70], [48, 206,  30,  60],
  [ 82, 104,   0,  40], [ 0,  62,   0,  10], [10, 192,   0,  50], [82, 322,  10, 165],
  [  8, 452, 120, 260],
];

const BREAKEVEN = 400;

// ═══════════════════════════════════════════════════════════════════
// DATA MODEL (year -> month)
// ═══════════════════════════════════════════════════════════════════
const MONTH_FACTORS = [0.86, 1.00, 0.94, 1.08, 1.12, 1.16, 1.05, 1.01, 0.98, 1.10, 1.20, 1.25];
const DATA = { 2026: {} };

function round0(v) { return Math.round(v); }

function scaleRows(rows, factor) {
  return rows.map(r => r.map(v => round0(v * factor)));
}

function scaleSeries(values, factor, digits = 0) {
  return values.map(v => digits ? +(v * factor).toFixed(digits) : round0(v * factor));
}

function combineRows(lpRows, mvRows) {
  return lpRows.map((r, i) => [
    r[0] + mvRows[i][0],
    r[1] + mvRows[i][1],
    r[2] + mvRows[i][2],
    r[3] + mvRows[i][3],
  ]);
}

function rowSum(r) {
  return r[0] + r[1] + r[2] + r[3];
}

function sum(arr) {
  return arr.reduce((a, b) => a + b, 0);
}

function buildMonthObject(lpRows, mvRows, cbDaily, htDaily) {
  const combinedRows = combineRows(lpRows, mvRows);
  const lpTotDaily = lpRows.map(rowSum);
  const mvTotDaily = mvRows.map(rowSum);
  const allTotDaily = combinedRows.map(rowSum);

  const htLpDaily = htDaily.map((v, i) => {
    const denom = allTotDaily[i] || 1;
    return +(v * (lpTotDaily[i] / denom)).toFixed(2);
  });
  const htMvDaily = htDaily.map((v, i) => +(v - htLpDaily[i]).toFixed(2));

  const cbLpDaily = cbDaily.map((v, i) => {
    const denom = allTotDaily[i] || 1;
    return Math.round(v * (lpTotDaily[i] / denom));
  });
  const cbMvDaily = cbDaily.map((v, i) => v - cbLpDaily[i]);

  const lpPj = sum(lpRows.map(r => r[0] + r[1]));
  const lpHp = sum(lpRows.map(r => r[2] + r[3]));
  const mvPj = sum(mvRows.map(r => r[0] + r[1]));
  const mvHp = sum(mvRows.map(r => r[2] + r[3]));

  return {
    lpRows,
    mvRows,
    combinedRows,
    cbDaily,
    htDaily,
    lpTotDaily,
    mvTotDaily,
    allTotDaily,
    htLpDaily,
    htMvDaily,
    cbLpDaily,
    cbMvDaily,
    totals: {
      htAll: +sum(htDaily).toFixed(2),
      htLp: +sum(htLpDaily).toFixed(2),
      htMv: +sum(htMvDaily).toFixed(2),
      cbAll: sum(cbDaily),
      cbLp: sum(cbLpDaily),
      cbMv: sum(cbMvDaily),
      flowLp: sum(lpTotDaily),
      flowMv: sum(mvTotDaily),
      flowAll: sum(allTotDaily),
      lpPj, lpHp, mvPj, mvHp,
      pjAll: lpPj + mvPj,
      hpAll: lpHp + mvHp,
    },
  };
}

function initYearData() {
  for (let m = 1; m <= 12; m++) {
    const f = MONTH_FACTORS[m - 1];
    const lpRows = m === 2 ? DATA_LP : scaleRows(DATA_LP, f);
    const mvRows = m === 2 ? DATA_MV : scaleRows(DATA_MV, f);
    const cbDaily = m === 2 ? BASE_CB : scaleSeries(BASE_CB, f, 0);
    const htDaily = m === 2 ? BASE_HT : scaleSeries(BASE_HT, f, 2);
    DATA[2026][m] = buildMonthObject(lpRows, mvRows, cbDaily, htDaily);
  }
}

initYearData();

// ═══════════════════════════════════════════════════════════════════
// PRECOMPUTED YEAR CACHE (performance)
// ═══════════════════════════════════════════════════════════════════
const YEAR_CACHE = {};

function buildCumulative(values) {
  const out = [];
  let acc = 0;
  for (let i = 0; i < values.length; i++) {
    acc += values[i];
    out.push(+acc.toFixed(2));
  }
  return out;
}

function buildYearCache(year) {
  const months = getYearMonths(year);
  const bySite = {
    all: {
      ht: months.map(m => m.totals.htAll),
      cb: months.map(m => m.totals.cbAll),
      flow: months.map(m => m.totals.flowAll),
      pj: months.map(m => m.totals.pjAll),
      hp: months.map(m => m.totals.hpAll),
      lpFlow: months.map(m => m.totals.flowLp),
      mvFlow: months.map(m => m.totals.flowMv),
    },
    lp: {
      ht: months.map(m => m.totals.htLp),
      cb: months.map(m => m.totals.cbLp),
      flow: months.map(m => m.totals.flowLp),
      pj: months.map(m => m.totals.lpPj),
      hp: months.map(m => m.totals.lpHp),
    },
    mv: {
      ht: months.map(m => m.totals.htMv),
      cb: months.map(m => m.totals.cbMv),
      flow: months.map(m => m.totals.flowMv),
      pj: months.map(m => m.totals.mvPj),
      hp: months.map(m => m.totals.mvHp),
    },
  };

  const ytd = {
    all: {
      ht: buildCumulative(bySite.all.ht),
      cb: buildCumulative(bySite.all.cb),
      flow: buildCumulative(bySite.all.flow),
      lpFlow: buildCumulative(bySite.all.lpFlow),
      mvFlow: buildCumulative(bySite.all.mvFlow),
      pj: buildCumulative(bySite.all.pj),
      hp: buildCumulative(bySite.all.hp),
    },
    lp: {
      ht: buildCumulative(bySite.lp.ht),
      cb: buildCumulative(bySite.lp.cb),
      flow: buildCumulative(bySite.lp.flow),
      pj: buildCumulative(bySite.lp.pj),
      hp: buildCumulative(bySite.lp.hp),
    },
    mv: {
      ht: buildCumulative(bySite.mv.ht),
      cb: buildCumulative(bySite.mv.cb),
      flow: buildCumulative(bySite.mv.flow),
      pj: buildCumulative(bySite.mv.pj),
      hp: buildCumulative(bySite.mv.hp),
    },
  };

  const surfaceRows = {
    all: months.map(m => {
      const t = [0, 0, 0, 0];
      m.combinedRows.forEach(r => { t[0] += r[0]; t[1] += r[1]; t[2] += r[2]; t[3] += r[3]; });
      return t;
    }),
    lp: months.map(m => {
      const t = [0, 0, 0, 0];
      m.lpRows.forEach(r => { t[0] += r[0]; t[1] += r[1]; t[2] += r[2]; t[3] += r[3]; });
      return t;
    }),
    mv: months.map(m => {
      const t = [0, 0, 0, 0];
      m.mvRows.forEach(r => { t[0] += r[0]; t[1] += r[1]; t[2] += r[2]; t[3] += r[3]; });
      return t;
    }),
  };

  YEAR_CACHE[year] = { months, bySite, ytd, surfaceRows };
}

buildYearCache(2026);

// ═══════════════════════════════════════════════════════════════════
// CHART THEME HELPERS
// ═══════════════════════════════════════════════════════════════════
function hexToRgba(hex, alpha) {
  const v = (hex || '').trim().replace('#', '');
  if (v.length !== 6) return `rgba(95,175,184,${alpha})`;
  const r = parseInt(v.slice(0, 2), 16);
  const g = parseInt(v.slice(2, 4), 16);
  const b = parseInt(v.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function getThemeTokens() {
  const cs = getComputedStyle(document.body);
  return {
    accent: cs.getPropertyValue('--accent').trim() || '#5fafb8',
    accentStrong: cs.getPropertyValue('--accent-strong').trim() || '#4d98a2',
    danger: cs.getPropertyValue('--danger').trim() || '#b55f68',
    chartGrid: cs.getPropertyValue('--chart-grid').trim() || 'rgba(255,255,255,0.10)',
    chartText: cs.getPropertyValue('--chart-text').trim() || '#aeb9c0',
    tooltipBg: cs.getPropertyValue('--tooltip-bg').trim() || 'rgba(16,20,24,0.96)',
    tooltipBorder: cs.getPropertyValue('--tooltip-border').trim() || 'rgba(255,255,255,0.12)',
    tooltipTitle: cs.getPropertyValue('--tooltip-title').trim() || '#f3f5f7',
    tooltipBody: cs.getPropertyValue('--tooltip-body').trim() || '#ced6db',
  };
}

function applyChartDefaults(theme) {
  Chart.defaults.color = theme.chartText;
  Chart.defaults.borderColor = theme.chartGrid;
  Chart.defaults.font.family = "'IBM Plex Mono', monospace";
  Chart.defaults.font.size = 10;
}

function getTooltipTheme(theme) {
  return {
    backgroundColor: theme.tooltipBg,
    borderColor: theme.tooltipBorder,
    borderWidth: 1,
    titleColor: theme.tooltipTitle,
    bodyColor: theme.tooltipBody,
    padding: 10,
    cornerRadius: 8,
    displayColors: false,
  };
}

let chartMain, chartDonut, chartLP, chartMV, chartYoY;

// ═══════════════════════════════════════════════════════════════════
// DATA ACCESSORS
// ═══════════════════════════════════════════════════════════════════
function getMonthData(year, month) {
  return DATA[year][month];
}

function getYearMonths(year) {
  return Array.from({ length: 12 }, (_, i) => DATA[year][i + 1]);
}

function getMonthlySeries(site) {
  return YEAR_CACHE[currentYear].bySite[site].ht;
}

function getYtdMonths() {
  return Array.from({ length: currentMonth }, (_, i) => i + 1);
}

function getYtdTotals(site) {
  const idx = currentMonth - 1;
  const cache = YEAR_CACHE[currentYear];
  if (site === 'all') {
    return {
      ht: cache.ytd.all.ht[idx] || 0,
      cb: cache.ytd.all.cb[idx] || 0,
      flow: cache.ytd.all.flow[idx] || 0,
      lpFlow: cache.ytd.all.lpFlow[idx] || 0,
      mvFlow: cache.ytd.all.mvFlow[idx] || 0,
      lpPj: cache.ytd.lp.pj[idx] || 0,
      mvPj: cache.ytd.mv.pj[idx] || 0,
      lpHp: cache.ytd.lp.hp[idx] || 0,
      mvHp: cache.ytd.mv.hp[idx] || 0,
    };
  }
  return {
    ht: cache.ytd[site].ht[idx] || 0,
    cb: cache.ytd[site].cb[idx] || 0,
    flow: cache.ytd[site].flow[idx] || 0,
  };
}

function getAnnualTotals(site) {
  const series = YEAR_CACHE[currentYear].bySite[site].ht;
  return +sum(series).toFixed(2);
}

// ═══════════════════════════════════════════════════════════════════
// CHARTS
// ═══════════════════════════════════════════════════════════════════
function buildMainChart(config) {
  const theme = getThemeTokens();
  const TT = getTooltipTheme(theme);
  applyChartDefaults(theme);

  if (chartMain) chartMain.destroy();
  chartMain = new Chart(document.getElementById('chartDaily'), config(theme, TT));
}

function buildMonthChart(monthData, site) {
  const days = monthData.htDaily.map((_, i) => i + 1);
  let data = monthData.htDaily;
  if (site === 'lp') data = monthData.htLpDaily;
  if (site === 'mv') data = monthData.htMvDaily;

  buildMainChart((theme, TT) => ({
    type: 'bar',
    data: {
      labels: days,
      datasets: [
        {
          label: 'CA HT',
          data,
          backgroundColor: data.map(v => v >= BREAKEVEN ? hexToRgba(theme.accent, 0.45) : hexToRgba(theme.danger, 0.35)),
          hoverBackgroundColor: data.map(v => v >= BREAKEVEN ? hexToRgba(theme.accent, 0.66) : hexToRgba(theme.danger, 0.56)),
          borderRadius: 4,
          borderSkipped: false,
        },
        {
          label: 'Seuil',
          type: 'line',
          data: new Array(data.length).fill(BREAKEVEN),
          borderColor: hexToRgba(theme.chartText, 0.45),
          borderDash: [5, 4],
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...TT,
          callbacks: {
            label: c => c.datasetIndex === 1 ? `Seuil: ${BREAKEVEN}€` : `CA HT: ${c.parsed.y.toFixed(2)}€`,
          },
        },
      },
      scales: {
        y: { beginAtZero: true, grid: { color: theme.chartGrid }, ticks: { callback: v => `${v}€` } },
        x: { grid: { display: false } },
      },
    },
  }));
}

function buildAnnualChart(site) {
  const labels = MONTHS_FR;
  const allMonths = YEAR_CACHE[currentYear].months;

  buildMainChart((theme, TT) => {
    let datasets;
    if (site === 'all') {
      datasets = [
        {
          label: 'Les Pieux',
          data: allMonths.map(m => m.totals.htLp),
          backgroundColor: hexToRgba(theme.accent, 0.56),
          borderRadius: 6,
          borderSkipped: false,
          stack: 'annual',
        },
        {
          label: 'Martinvast',
          data: allMonths.map(m => m.totals.htMv),
          backgroundColor: hexToRgba(theme.accentStrong, 0.56),
          borderRadius: 6,
          borderSkipped: false,
          stack: 'annual',
        },
      ];
    } else {
      datasets = [
        {
          label: site === 'lp' ? 'Les Pieux' : 'Martinvast',
          data: getMonthlySeries(site),
          backgroundColor: hexToRgba(site === 'lp' ? theme.accent : theme.accentStrong, 0.62),
          borderRadius: 6,
          borderSkipped: false,
        },
      ];
    }

    return {
      type: 'bar',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (!elements.length) return;
          currentMonth = elements[0].index + 1;
          timeLevel = 'month';
          render();
        },
        plugins: {
          legend: { display: true, position: 'bottom', labels: { color: theme.chartText, usePointStyle: true, pointStyleWidth: 10 } },
          tooltip: {
            ...TT,
            callbacks: {
              label: c => `${c.dataset.label}: ${Number(c.parsed.y).toLocaleString('fr-FR')} €`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            stacked: site === 'all',
            grid: { color: theme.chartGrid },
            ticks: { callback: v => `${(v / 1000).toFixed(0)}k€` },
          },
          x: { stacked: site === 'all', grid: { display: false } },
        },
      },
    };
  });
}

function buildDonut(values, labels, colors) {
  const theme = getThemeTokens();
  applyChartDefaults(theme);
  if (chartDonut) chartDonut.destroy();

  chartDonut = new Chart(document.getElementById('chartDonut'), {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 0, spacing: 4, borderRadius: 6 }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '74%',
      plugins: {
        legend: { position: 'bottom', labels: { padding: 14, usePointStyle: true, pointStyleWidth: 8, color: theme.chartText, font: { size: 10 } } },
      },
    },
  });
}

function buildSparkline(id, data, color, existing) {
  const theme = getThemeTokens();
  const TT = getTooltipTheme(theme);
  applyChartDefaults(theme);
  if (existing) existing.destroy();

  return new Chart(document.getElementById(id), {
    type: 'line',
    data: {
      labels: data.map((_, i) => i + 1),
      datasets: [{ data, borderColor: color, backgroundColor: hexToRgba(color, 0.12), fill: true, tension: 0.35, borderWidth: 2, pointRadius: 0 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: TT },
      scales: {
        y: { beginAtZero: true, grid: { color: theme.chartGrid }, ticks: { display: false } },
        x: { grid: { display: false }, ticks: { maxTicksLimit: 6 } },
      },
    },
  });
}

function buildYoY() {
  const theme = getThemeTokens();
  const TT = getTooltipTheme(theme);
  applyChartDefaults(theme);

  const months = ['Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc','Jan','Fév','Mar'];
  const yoy = {
    '2019/20': [3805,5390,5185,7805,6375,4597,4962,4115,7270,7636,5762,3478],
    '2020/21': [1175,8635,5369,7849,7782,6287,5549,4980,6085,6802,9489,9621],
    '2021/22': [8763,7984,8127,9846,9912,8924,7710,7253,8078,10303,9259,12275],
    '2022/23': [10814,12750,9736,13519,9773,4024,6888,5721,7223,9641,11300,11907],
    '2023/24': [16703,24374,25285,12691,14289,17290,14500,11117,18277,19249,15151,20182],
    '2024/25': [20477,21244,20061,16852,17097,10855,20200,18883,15295,16802,18373,21500],
    '2025/26': [22600,20700,18724,17585,26796,11162,14103,13155,20403,17836,null,null],
  };
  const colors = ['#5b6670','#76818a','#8f99a1','#6f7d88','#5f6d78','#485560', theme.accent];

  if (chartYoY) chartYoY.destroy();
  chartYoY = new Chart(document.getElementById('chartYoY'), {
    type: 'line',
    data: {
      labels: months,
      datasets: Object.keys(yoy).map((k, i) => ({
        label: k,
        data: yoy[k],
        borderColor: colors[i],
        borderWidth: k === '2025/26' ? 2.5 : 1,
        pointRadius: k === '2025/26' ? 3.5 : 0,
        pointBackgroundColor: colors[i],
        tension: 0.35,
        borderDash: k === '2025/26' ? [] : [3,3],
        spanGaps: false,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { padding: 14, usePointStyle: true, pointStyleWidth: 8, color: theme.chartText, font: { size: 9 } } },
        tooltip: { ...TT, callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y != null ? c.parsed.y.toLocaleString('fr-FR') + ' €' : '—'}` } },
      },
      scales: {
        y: { grid: { color: theme.chartGrid }, ticks: { callback: v => `${(v/1000).toFixed(0)}k` } },
        x: { grid: { display: false } },
      },
    },
  });
}

// ═══════════════════════════════════════════════════════════════════
// TABLES
// ═══════════════════════════════════════════════════════════════════
function setTableHeader(cells) {
  const tr = document.querySelector('table thead tr');
  tr.innerHTML = cells.map(c => `<th>${c}</th>`).join('');
}

function buildMonthTable(monthData, site) {
  setTableHeader(['Date', 'CA CB', 'CA TTC', 'CA HT', 'Les Pieux', 'Martinvast', '']);
  const tbody = document.getElementById('tbody');
  tbody.innerHTML = '';

  const len = monthData.htDaily.length;
  for (let i = 0; i < len; i++) {
    let cb, ht, lp, mv;
    if (site === 'all') {
      cb = monthData.cbDaily[i];
      ht = monthData.htDaily[i];
      lp = monthData.lpTotDaily[i];
      mv = monthData.mvTotDaily[i];
    } else if (site === 'lp') {
      cb = monthData.cbLpDaily[i];
      ht = monthData.htLpDaily[i];
      lp = monthData.lpTotDaily[i];
      mv = '—';
    } else {
      cb = monthData.cbMvDaily[i];
      ht = monthData.htMvDaily[i];
      lp = '—';
      mv = monthData.mvTotDaily[i];
    }

    const ok = ht >= BREAKEVEN * (site === 'all' ? 1 : 0.5);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${i + 1}/${String(currentMonth).padStart(2, '0')}</td>
      <td class="col-num">${Number(cb).toLocaleString('fr-FR')}€</td>
      <td class="col-num col-total">${Number(cb).toLocaleString('fr-FR')}€</td>
      <td class="col-num col-total ${ok ? 'g' : 'r'}">${Number(ht).toFixed(2)}€</td>
      <td class="col-num">${typeof lp === 'number' ? Number(lp).toLocaleString('fr-FR') : lp}</td>
      <td class="col-num">${typeof mv === 'number' ? Number(mv).toLocaleString('fr-FR') : mv}</td>
      <td><span class="dot ${ok ? 'ok' : 'no'}"></span></td>
    `;
    tbody.appendChild(tr);
  }
}

function buildYearTable(site) {
  setTableHeader(['Mois', 'CA HT', 'CA CB', 'Les Pieux', 'Martinvast', 'Total flux', '']);
  const tbody = document.getElementById('tbody');
  tbody.innerHTML = '';

  const series = getMonthlySeries(site);
  const avg = sum(series) / series.length;

  for (let i = 1; i <= 12; i++) {
    const m = getMonthData(currentYear, i);
    const ht = site === 'lp' ? m.totals.htLp : site === 'mv' ? m.totals.htMv : m.totals.htAll;
    const cb = site === 'lp' ? m.totals.cbLp : site === 'mv' ? m.totals.cbMv : m.totals.cbAll;
    const lp = m.totals.flowLp;
    const mv = m.totals.flowMv;
    const totalFlow = site === 'all' ? m.totals.flowAll : site === 'lp' ? lp : mv;
    const ok = ht >= avg;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${MONTHS_FR[i - 1]}</td>
      <td class="col-num col-total ${ok ? 'g' : 'r'}">${ht.toLocaleString('fr-FR', { maximumFractionDigits: 0 })}€</td>
      <td class="col-num">${cb.toLocaleString('fr-FR')}€</td>
      <td class="col-num">${lp.toLocaleString('fr-FR')}</td>
      <td class="col-num">${mv.toLocaleString('fr-FR')}</td>
      <td class="col-num col-total">${totalFlow.toLocaleString('fr-FR')}</td>
      <td><span class="dot ${ok ? 'ok' : 'no'}"></span></td>
    `;
    tbody.appendChild(tr);
  }
}

// ═══════════════════════════════════════════════════════════════════
// VIEW HELPERS
// ═══════════════════════════════════════════════════════════════════
function refreshSurface(rawData) {
  const heights = DataMapper.mapToSurface(rawData, SurfaceGenerator.SURF_ROWS, SurfaceGenerator.SURF_COLS, 3.5);
  SurfaceGenerator.updateSurface(heights);
}

function refreshSurfaceYear(site) {
  refreshSurface(YEAR_CACHE[currentYear].surfaceRows[site]);
}

function setPeriodUi() {
  const period = document.getElementById('periodLabel');
  const back = document.getElementById('backToYear');
  const mainTitle = document.getElementById('mainChartTitle');
  const mainPeriod = document.getElementById('mainChartPeriod');
  const tableTitle = document.getElementById('tableTitle');
  const tablePeriod = document.getElementById('tablePeriod');
  const donutTitle = document.getElementById('donutTitle');

  if (timeLevel === 'year') {
    period.textContent = `${currentYear} · Vue annuelle`;
    back.style.display = 'none';
    mainTitle.textContent = 'CA Mensuel HT';
    mainPeriod.textContent = String(currentYear);
    tableTitle.textContent = 'Synthèse Mensuelle';
    tablePeriod.textContent = String(currentYear);
    donutTitle.textContent = 'Répartition YTD';
  } else {
    period.textContent = `${MONTHS_FR[currentMonth - 1]} ${currentYear} · Vue mensuelle`;
    back.style.display = 'inline-flex';
    mainTitle.textContent = 'CA Journalier HT';
    mainPeriod.textContent = `${MONTHS_FR[currentMonth - 1]} ${currentYear}`;
    tableTitle.textContent = 'Détail Journalier';
    tablePeriod.textContent = `${MONTHS_FR[currentMonth - 1]} ${currentYear}`;
    donutTitle.textContent = 'Répartition';
  }
}

function setKpiLabelsForYear() {
  document.getElementById('lbl-ca').textContent = 'CA cumulé YTD';
  document.getElementById('lbl-ttc').textContent = 'Projection fin d\'année';
  document.getElementById('lbl-avg').textContent = 'Moyenne mensuelle';
  document.getElementById('lbl-pj').textContent = 'Répartition LP / MV';
  document.getElementById('lbl-hp').textContent = 'Total annuel actuel';
}

function setKpiLabelsForMonth() {
  document.getElementById('lbl-ca').textContent = 'CA Total HT';
  document.getElementById('lbl-ttc').textContent = 'CA TTC Mensuel';
  document.getElementById('lbl-avg').textContent = 'Moyenne / Jour';
  document.getElementById('lbl-pj').textContent = 'Power Jets';
  document.getElementById('lbl-hp').textContent = 'Pistes HP';
}

function updateSiteCards(monthData, site, level) {
  const theme = getThemeTokens();
  const cardLP = document.getElementById('card-lp');
  const cardMV = document.getElementById('card-mv');
  const siteCards = document.getElementById('siteCards');
  const idx = currentMonth - 1;
  const cache = YEAR_CACHE[currentYear];

  const lpPj = level === 'year' ? cache.ytd.lp.pj[idx] : monthData.totals.lpPj;
  const lpHp = level === 'year' ? cache.ytd.lp.hp[idx] : monthData.totals.lpHp;
  const lpTotal = level === 'year' ? cache.ytd.lp.flow[idx] : monthData.totals.flowLp;
  const mvPj = level === 'year' ? cache.ytd.mv.pj[idx] : monthData.totals.mvPj;
  const mvHp = level === 'year' ? cache.ytd.mv.hp[idx] : monthData.totals.mvHp;
  const mvTotal = level === 'year' ? cache.ytd.mv.flow[idx] : monthData.totals.flowMv;

  document.getElementById('lp-pj').textContent = lpPj.toLocaleString('fr-FR');
  document.getElementById('lp-hp').textContent = lpHp.toLocaleString('fr-FR');
  document.getElementById('lp-total').textContent = lpTotal.toLocaleString('fr-FR');
  document.getElementById('mv-pj').textContent = mvPj.toLocaleString('fr-FR');
  document.getElementById('mv-hp').textContent = mvHp.toLocaleString('fr-FR');
  document.getElementById('mv-total').textContent = mvTotal.toLocaleString('fr-FR');

  if (site === 'all') {
    cardLP.style.display = '';
    cardMV.style.display = '';
    siteCards.style.gridTemplateColumns = '1fr 1fr';

    chartLP = buildSparkline('sparkLP', level === 'year' ? cache.bySite.lp.flow : monthData.lpTotDaily, theme.accent, chartLP);
    chartMV = buildSparkline('sparkMV', level === 'year' ? cache.bySite.mv.flow : monthData.mvTotDaily, theme.accentStrong, chartMV);
  } else if (site === 'lp') {
    cardLP.style.display = '';
    cardMV.style.display = 'none';
    siteCards.style.gridTemplateColumns = '1fr';
    chartLP = buildSparkline('sparkLP', level === 'year' ? cache.bySite.lp.flow : monthData.lpTotDaily, theme.accent, chartLP);
  } else {
    cardLP.style.display = 'none';
    cardMV.style.display = '';
    siteCards.style.gridTemplateColumns = '1fr';
    chartMV = buildSparkline('sparkMV', level === 'year' ? cache.bySite.mv.flow : monthData.mvTotDaily, theme.accentStrong, chartMV);
  }
}

function renderYear(site) {
  setKpiLabelsForYear();
  const ytd = getYtdTotals(site);
  const ytdHt = ytd.ht;
  const avgMonthly = ytdHt / currentMonth;
  const projection = avgMonthly * 12;
  const annualCurrent = getAnnualTotals(site);

  document.getElementById('kpi-ca').textContent = `${Math.round(ytdHt).toLocaleString('fr-FR')} €`;
  document.getElementById('kpi-ca-sub').textContent = `Jan → ${MONTHS_FR[currentMonth - 1]} ${currentYear}`;

  document.getElementById('kpi-ttc').textContent = `${Math.round(projection).toLocaleString('fr-FR')} €`;
  document.getElementById('kpi-ttc-sub').textContent = 'Projection dynamique';

  document.getElementById('kpi-avg').textContent = `${Math.round(avgMonthly).toLocaleString('fr-FR')} €`;

  if (site === 'all') {
    const totalFlow = ytd.lpFlow + ytd.mvFlow || 1;
    const lpShare = Math.round((ytd.lpFlow / totalFlow) * 100);
    const mvShare = 100 - lpShare;
    document.getElementById('kpi-pj').textContent = `${lpShare}% / ${mvShare}%`;
    document.getElementById('kpi-pj-sub').textContent = 'Les Pieux / Martinvast';
  } else if (site === 'lp') {
    document.getElementById('kpi-pj').textContent = '100% / 0%';
    document.getElementById('kpi-pj-sub').textContent = 'Les Pieux / Martinvast';
  } else {
    document.getElementById('kpi-pj').textContent = '0% / 100%';
    document.getElementById('kpi-pj-sub').textContent = 'Les Pieux / Martinvast';
  }

  document.getElementById('kpi-hp').textContent = `${Math.round(annualCurrent).toLocaleString('fr-FR')} €`;
  document.getElementById('kpi-hp-sub').textContent = 'Total Jan → Déc';

  buildAnnualChart(site);

  const theme = getThemeTokens();
  if (site === 'all') {
    buildDonut(
      [ytd.lpFlow, ytd.mvFlow],
      ['Les Pieux', 'Martinvast'],
      [hexToRgba(theme.accent, 0.70), hexToRgba(theme.accentStrong, 0.70)]
    );
  } else {
    const idx = currentMonth - 1;
    const cache = YEAR_CACHE[currentYear];
    const pj = cache.ytd[site].pj[idx] || 0;
    const hp = cache.ytd[site].hp[idx] || 0;
    const c = site === 'lp' ? theme.accent : theme.accentStrong;
    buildDonut([pj, hp], ['Power Jet', 'Pistes HP'], [hexToRgba(c, 0.70), hexToRgba(c, 0.34)]);
  }

  buildYearTable(site);
  updateSiteCards(getMonthData(currentYear, currentMonth), site, 'year');
  refreshSurfaceYear(site);
}

function renderMonth(site) {
  setKpiLabelsForMonth();
  const m = getMonthData(currentYear, currentMonth);

  if (site === 'all') {
    document.getElementById('kpi-ca').textContent = `${Math.round(m.totals.htAll).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-ttc').textContent = `${Math.round(m.totals.cbAll).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-avg').textContent = `${Math.round(m.totals.htAll / m.htDaily.length).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-pj').textContent = m.totals.pjAll.toLocaleString('fr-FR');
    document.getElementById('kpi-hp').textContent = m.totals.hpAll.toLocaleString('fr-FR');
    document.getElementById('kpi-pj-sub').textContent = `LP: ${m.totals.lpPj.toLocaleString('fr-FR')} · MV: ${m.totals.mvPj.toLocaleString('fr-FR')}`;
    document.getElementById('kpi-hp-sub').textContent = `LP: ${m.totals.lpHp.toLocaleString('fr-FR')} · MV: ${m.totals.mvHp.toLocaleString('fr-FR')}`;
    document.getElementById('kpi-ca-sub').textContent = `${m.htDaily.length} jours`;
    document.getElementById('kpi-ttc-sub').textContent = 'CB uniquement';

    buildMonthChart(m, site);
    const theme = getThemeTokens();
    buildDonut([m.totals.flowLp, m.totals.flowMv], ['Les Pieux','Martinvast'], [hexToRgba(theme.accent,0.70), hexToRgba(theme.accentStrong,0.70)]);
    refreshSurface(m.combinedRows);
  } else if (site === 'lp') {
    document.getElementById('kpi-ca').textContent = `${Math.round(m.totals.htLp).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-ttc').textContent = `${Math.round(m.totals.cbLp).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-avg').textContent = `${Math.round(m.totals.htLp / m.htDaily.length).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-pj').textContent = m.totals.lpPj.toLocaleString('fr-FR');
    document.getElementById('kpi-hp').textContent = m.totals.lpHp.toLocaleString('fr-FR');
    document.getElementById('kpi-pj-sub').textContent = 'contact + sans contact';
    document.getElementById('kpi-hp-sub').textContent = 'contact + sans contact';
    document.getElementById('kpi-ca-sub').textContent = `${m.htDaily.length} jours`;
    document.getElementById('kpi-ttc-sub').textContent = 'CB uniquement';

    buildMonthChart(m, site);
    const theme = getThemeTokens();
    buildDonut([m.totals.lpPj, m.totals.lpHp], ['Power Jet','Pistes HP'], [hexToRgba(theme.accent,0.70), hexToRgba(theme.accent,0.34)]);
    refreshSurface(m.lpRows);
  } else {
    document.getElementById('kpi-ca').textContent = `${Math.round(m.totals.htMv).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-ttc').textContent = `${Math.round(m.totals.cbMv).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-avg').textContent = `${Math.round(m.totals.htMv / m.htDaily.length).toLocaleString('fr-FR')} €`;
    document.getElementById('kpi-pj').textContent = m.totals.mvPj.toLocaleString('fr-FR');
    document.getElementById('kpi-hp').textContent = m.totals.mvHp.toLocaleString('fr-FR');
    document.getElementById('kpi-pj-sub').textContent = 'contact + sans contact';
    document.getElementById('kpi-hp-sub').textContent = 'contact + sans contact';
    document.getElementById('kpi-ca-sub').textContent = `${m.htDaily.length} jours`;
    document.getElementById('kpi-ttc-sub').textContent = 'CB uniquement';

    buildMonthChart(m, site);
    const theme = getThemeTokens();
    buildDonut([m.totals.mvPj, m.totals.mvHp], ['Power Jet','Pistes HP'], [hexToRgba(theme.accentStrong,0.70), hexToRgba(theme.accentStrong,0.34)]);
    refreshSurface(m.mvRows);
  }

  buildMonthTable(m, site);
  updateSiteCards(m, site, 'month');
}

function updateDashboard(site, level) {
  currentSite = site;
  timeLevel = level;
  setPeriodUi();

  if (timeLevel === 'year') renderYear(site);
  else renderMonth(site);
}

function render() {
  updateDashboard(currentSite, timeLevel);
}

function applyTheme(theme) {
  const body = document.body;
  const normalized = theme === 'light' ? 'light' : 'dark';
  body.classList.remove('theme-dark', 'theme-light');
  body.classList.add(`theme-${normalized}`);
  localStorage.setItem('forest_theme', normalized);

  if (typeof BackgroundScene !== 'undefined' && typeof BackgroundScene.setTheme === 'function') {
    BackgroundScene.setTheme(normalized);
  }
  if (typeof SurfaceGenerator !== 'undefined' && typeof SurfaceGenerator.setTheme === 'function') {
    SurfaceGenerator.setTheme(normalized);
  }

  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === normalized);
  });

  render();
  buildYoY();
}

// ═══════════════════════════════════════════════════════════════════
// BOOT
// ═══════════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  const preferredTheme = localStorage.getItem('forest_theme') || 'dark';

  BackgroundScene.init();
  SurfaceGenerator.create(BackgroundScene.getScene());
  BackgroundScene.onTick(elapsed => SurfaceGenerator.tick(elapsed));

  applyTheme(preferredTheme);
  buildYoY();

  document.querySelectorAll('.site-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.site-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentSite = tab.dataset.site;
      render();
    });
  });

  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
  });

  document.getElementById('backToYear').addEventListener('click', () => {
    timeLevel = 'year';
    render();
  });
});
