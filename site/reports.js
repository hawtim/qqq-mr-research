const pageSize = 15;
const percent = new Intl.NumberFormat("en", {style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2});
const dollars = new Intl.NumberFormat("en", {style: "currency", currency: "USD"});
const pct = (value) => value === "" ? "—" : percent.format(Number(value));
const pair = (a, b) => `${pct(a)} / ${pct(b)}`;

async function readReport(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Report data unavailable");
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
      cell.textContent = "No rows match these filters.";
      row.append(cell);
      rendered.push(row);
    }
    body.replaceChildren(...rendered);
    status.textContent = rows.length ? `${offset + 1}–${offset + visible.length} of ${rows.length}` : "0 results";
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
  windows.reverse();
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
  document.querySelector("#window-table tbody td").textContent = "Interactive data unavailable. The complete CSV is above.";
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
    getRows: () => trades.filter((row) =>
      (!year.value || row.exit.startsWith(year.value)) && (!result.value || outcome(row) === result.value)),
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
  document.querySelector("#trade-table tbody td").textContent = "Interactive data unavailable. The complete CSV is above.";
});
