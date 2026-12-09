const h3Delta = new Intl.NumberFormat("zh-CN", {
  minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero",
});

function displayFill(row, day, price) {
  return row[day] ? `${row[day]} · ${dollars.format(row[price])}` : "—";
}

for (const variant of ["a", "b"]) {
  const tableId = `h3-${variant}-table`;
  const filter = document.querySelector(`#h3-${variant}-filter`);
  readReport(`artifacts/h3/h3-${variant}-trades.csv`).then((trades) => {
    trades.reverse();
    mountReport(tableId, `h3-${variant}-pages`, {
      filters: [filter],
      getRows: () => trades.filter((row) => {
        switch (filter.value) {
          case "sold": return Boolean(row.guard_exit);
          case "rebought": return Boolean(row.rebuy);
          case "cash": return Boolean(row.guard_exit) && !row.rebuy;
          default: return true;
        }
      }),
      columns: [
        {text: (row) => row.cycle},
        {text: (row) => displayFill(row, "entry", "entry_usd")},
        {text: (row) => displayFill(row, "guard_exit", "guard_exit_usd")},
        {text: (row) => displayFill(row, "rebuy", "rebuy_usd")},
        {text: (row) => displayFill(row, "last_sale", "last_sale_usd")},
        {text: (row) => displayFill(row, "base_exit", "base_exit_usd")},
        {text: (row) => pct(row.model_return)},
        {text: (row) => pct(row.base_return)},
        {text: (row) => h3Delta.format(row.delta_pp)},
      ],
    });
  }).catch(() => {
    document.querySelector(`#${tableId} tbody td`).textContent = "暂时无法加载账本，可下载上方的完整 CSV。";
  });
}
