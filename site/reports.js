const pageSize = 10;
const percent = new Intl.NumberFormat("zh-CN", {style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2});
const dollars = new Intl.NumberFormat("zh-CN", {style: "currency", currency: "USD", currencyDisplay: "narrowSymbol"});
const pct = (value) => value === "" ? "—" : percent.format(Number(value));
const pair = (a, b) => `${pct(a)} / ${pct(b)}`;

async function readReport(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("无法读取报告数据");
  const [head, ...lines] = (await response.text()).trimEnd().split(/\r?\n/);
  const columns = head.split(",");
  // These exports contain only numeric values and ISO dates with no quoted fields.
  return lines.map((line) => Object.fromEntries(line.split(",").map((value, i) => [columns[i], value])));
}

function mountReport(tableId, pagerId, {filters, getRows, columns}) {
  const body = document.querySelector(`#${tableId} tbody`);
  const pager = document.querySelector(`#${pagerId}`);
  const status = pager.querySelector("[data-status]");
  const previous = pager.querySelector("[data-prev]");
  const next = pager.querySelector("[data-next]");
  let page = 0;

  function render() {
    const rows = getRows();
    const offset = page * pageSize;
    const visible = rows.slice(offset, offset + pageSize);
    const rendered = visible.map((row) => {
      const tr = document.createElement("tr");
      for (const [index, column] of columns.entries()) {
        const cell = document.createElement(index === 0 ? "th" : "td");
        if (index === 0) cell.scope = "row";
        cell.textContent = column.text(row);
        if (column.outcome) cell.dataset.outcome = column.outcome(row);
        tr.append(cell);
      }
      return tr;
    });
    if (!rendered.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = columns.length;
      cell.textContent = "没有符合筛选条件的记录。";
      row.append(cell);
      rendered.push(row);
    }
    body.replaceChildren(...rendered);
    status.textContent = rows.length ? `第 ${offset + 1}–${offset + visible.length} 条，共 ${rows.length} 条` : "共 0 条";
    previous.disabled = page === 0;
    next.disabled = offset + visible.length >= rows.length;
  }

  for (const filter of filters) {
    filter.disabled = false;
    filter.addEventListener("change", () => {
      page = 0;
      render();
    });
  }
  previous.addEventListener("click", () => { page -= 1; render(); });
  next.addEventListener("click", () => { page += 1; render(); });
  render();
}

function outcome(row) {
  const value = Number(row.net_return);
  return value > 0 ? "win" : value < 0 ? "loss" : "flat";
}

readReport("artifacts/qqq-rolling-windows.csv").then((windows) => {
  const horizon = document.querySelector("#window-years");
  function drawSpread() {
    const span = windows.filter(row => row.years === horizon.value).reverse();
    document.querySelectorAll("#rolling .report-tables > .table-wrap tbody tr").forEach(row => {
      row.classList.toggle("focus-row", parseInt(row.cells[0].textContent, 10) === Number(horizon.value));
    });
    const gaps = span.map(r => (r.strategy_cagr - r.buy_hold_cagr) * 100);
    const wins = gaps.filter(v => v > 0).length;
    const lowerRisk = span.filter(r => Number(r.strategy_mdd) > Number(r.buy_hold_mdd)).length;
    document.querySelector("#spread-result").textContent =
      `${horizon.value} 年期 · ${span.length} 个窗口中，收益领先 ${wins} 次（${pct(wins/span.length)}），回撤更小 ${lowerRisk} 次。`;
    const container = document.querySelector("#spread");
    container.parentElement.hidden = false;
    const width = Math.max(container.clientWidth, 215);
    const limit = Math.ceil(Math.max(...gaps.map(Math.abs)) / 5) * 5;
    const step = (width - 53) / gaps.length;
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox", `0 0 ${width} 196`);
    svg.setAttribute("aria-hidden","true");
    function mark(name, attributes, label) {
      const el = document.createElementNS(svg.namespaceURI, name);
      for (const [k,v] of Object.entries(attributes)) el.setAttribute(k,v);
      if (label) el.textContent = label;
      svg.append(el);
    }
    for (const i of [-1,0,1]) {
      const y = 89 - i * 76;
      mark("line",{x1:35, x2:width-18, y1:y,y2:y, stroke:i ? "#dce3e8" : "#8697a4"});
      mark("text",{x:0,y:y+4},String(i*limit));
    }
    gaps.forEach((gap,i) => {
      const h = 76 * gap / limit;
      mark("rect",{x:35+i*step,y:89-Math.max(0,h),width:step,height:Math.abs(h),fill:h>0?"#00846f":"#bb643d"});
    });
    const count = Math.min(7,Math.floor((width-53)/55));
    for (let i=0; i<=count; i++) {
      const idx = Math.round(i * (span.length-1) / count);
      mark("text",{x:35+idx*step,y:189,"text-anchor":"middle"},span[idx].start.slice(0,4));
    }
    container.replaceChildren(svg);
  }
  windows.reverse();
  horizon.addEventListener("change",drawSpread);
  drawSpread();
  new ResizeObserver(drawSpread).observe(document.querySelector("#spread"));
  mountReport("window-table", "window-pages", {
    filters: [horizon],
    getRows: () => windows.filter((row) => row.years === horizon.value),
    columns: [
      {text: (row) => row.start},
      {text: (row) => row.end},
      {text: (row) => pair(row.strategy_cagr, row.buy_hold_cagr)},
      {text: (row) => pair(row.strategy_mdd, row.buy_hold_mdd)},
      {text: (row) => pair(row.strategy_total, row.buy_hold_total)},
      {text: (row) => row.closed_trades},
      {text: (row) => pct(row.win_rate)},
      {text: (row) => pct(row.average_capital)},
    ],
  });
}).catch(() => {
  document.querySelector("#window-table tbody td").textContent = "暂时无法加载明细，可下载上方的完整 CSV。";
});

readReport("artifacts/qqq-trades.csv").then((trades) => {
  const year = document.querySelector("#trade-year");
  const result = document.querySelector("#trade-outcome");
  trades.reverse();
  for (const value of new Set(trades.map((row) => row.exit.slice(0, 4)))) {
    year.add(new Option(value, value));
  }
  mountReport("trade-table", "trade-pages", {
    filters: [year, result],
    getRows: () => {
      const subset = trades.filter((row) =>
        (!year.value || row.exit.startsWith(year.value)) && (!result.value || outcome(row) === result.value));
      const net = subset.map(r => Number(r.net_return));
      document.querySelector("#trade-summary").textContent = net.length ?
        `共 ${net.length} 笔　胜率 ${pct(net.filter(v => v>0).length/net.length)}　平均净收益 ${pct(net.reduce((a,b) => a+b)/net.length)}　最低单笔收益 ${pct(Math.min(...net))}` : "共 0 笔";
      return subset;
    },
    columns: [
      {text: (row) => row.trade},
      {text: (row) => row.entry},
      {text: (row) => row.exit},
      {text: (row) => dollars.format(row.entry_cost_usd)},
      {text: (row) => dollars.format(row.exit_proceeds_usd)},
      {text: (row) => row.holding_sessions},
      {text: (row) => pct(row.net_return), outcome},
      {text: (row) => pct(row.intratrade_low_return)},
      {text: (row) => `${Number(row.equity_after_exit).toFixed(2)}×`},
    ],
  });
}).catch(() => {
  document.querySelector("#trade-table tbody td").textContent = "暂时无法加载明细，可下载上方的完整 CSV。";
});

const nav = document.querySelector("nav");
const links = Array.from(nav.querySelectorAll("a"));
const chapters = links.map(link => document.querySelector(link.hash));
function highlight() {
  const threshold = document.querySelector("header").offsetHeight + 45;
  const index = chapters.findLastIndex(section => section.getBoundingClientRect().top <= threshold);
  const current = links[Math.max(0,index)];
  if (current.hasAttribute("aria-current")) return;
  links.forEach(link => link.removeAttribute("aria-current"));
  current.setAttribute("aria-current","location");
  nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth)/2;
}
window.addEventListener("scroll", highlight, {passive:true});
highlight();

// Keep all five figures readable when scripting is unavailable.
const guideIndex = document.querySelector(".guide-index");
const guideButtons = guideIndex.querySelectorAll("button");
function selectFigure(active) {
  for (const button of guideButtons) {
    const selected = button === active;
    button.setAttribute("aria-pressed", String(selected));
    document.getElementById(button.getAttribute("aria-controls")).hidden = !selected;
  }
}
for (const button of guideButtons) {
  button.addEventListener("click", () => selectFigure(button));
}
selectFigure(guideButtons[0]);
guideIndex.hidden = false;
