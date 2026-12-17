(() => {
  const canvas = document.querySelector("#curve");
  const ctx = canvas.getContext("2d");
  const slider = document.querySelector("#chart-scrubber");
  const note = document.querySelector("#chart-note");
  const buttons = document.querySelectorAll("[data-mode], [data-start]");
  const left = 40, right = 17;
  let periods, rows, mode = "log", start = "2000";
  const isDrawdown = () => mode === "drawdown";
  const format = value => isDrawdown() ? (100 * value).toFixed(2) + "%" : value.toFixed(2) + "×";

  function draw() {
    if (!rows || !ctx) return;
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);
    const ticks = isDrawdown() ? [-100, -80, -60, -40, -20, 0] :
      mode === "log" ? [0.1, 0.3, 1, 3, 10, 30, 60] :
      start === "2000" ? [0, 10, 20, 30, 40, 50] : [0, 4, 8, 12, 16, 20];
    const transform = mode === "log" ? Math.log : Number;
    const min = transform(ticks[0]), max = transform(ticks.at(-1));
    const x = i => left + i * (width - left - right) / (rows.length - 1);
    const y = v => 10 + (max - transform(v)) * (height - 37) / (max - min);
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillStyle = "#aec0cc";
    for (const tick of ticks) {
      ctx.fillText(tick + (isDrawdown() ? "%" : "×"), 0, y(tick) + 4);
      ctx.fillRect(left, y(tick), width-left-right, 0.24);
    }
    ctx.textAlign = "center";
    const steps = Math.min(6, Math.floor((width-left-right) / 54));
    for (let j=0; j<=steps; j++) {
      const i = Math.round(j * (rows.length - 1) / steps);
      ctx.fillText(rows[i][0].slice(0,4), x(i), height-4);
    }
    const selected = Number(slider.value);
    const point = rows[selected];
    ctx.fillRect(x(selected), 9, .75, height-35);
    for (const [k, color, target] of [[2,"#ffc98a","chart-benchmark"],[1,"#56e1c1","chart-value"]]) {
      const col = isDrawdown() ? k + 2 : k;
      const plotY = row => y(row[col] * (isDrawdown() ? 100 : 1));
      ctx.beginPath();
      rows.forEach((row,i) => ctx.lineTo(x(i), plotY(row)));
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.85;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x(selected), plotY(point), 3.5, 0, Math.PI*2);
      ctx.fillStyle = color;
      ctx.fill();
      document.getElementById(target).textContent = format(point[col]);
    }
    document.querySelector("#chart-date").textContent = isDrawdown() ? point[0].slice(0,7) : point[0];
    slider.setAttribute("aria-valuetext", document.querySelector(".reading").innerText);
  }

  function update() {
    const {months, start: date} = periods[start];
    // Each tuple contains period end, both account values, and the two intra-month drawdown minima.
    rows = isDrawdown() ? months : [[date,1,1], ...months];
    slider.max = rows.length - 1;
    slider.value = slider.max;
    document.querySelector("#chart-title").textContent = isDrawdown() ? "月内最深回撤" : "账户净值";
    note.textContent = isDrawdown() ?
      "每月取最深的收盘回撤，相对账户此前的历史高点计算，两者可能发生在不同日期。" :
      "起始净值为 1，按月末及期末收盘净值绘制。";
    const report = document.querySelectorAll("#backtest tbody tr");
    const offset = start === "2000" ? 0 : 2;
    document.querySelectorAll("#snapshot tbody tr").forEach((row,i) => {
      const column = [1,3,4][i];
      for (const j of [0,1]) row.cells[j+1].textContent = report[offset+j].cells[column].textContent;
    });
    document.querySelector("#verdict").textContent = start === "2000" ?
      "2000 年起，策略的年化收益更高，最大回撤更小。把起点移到 2010 年，买入持有的年化收益反超。" :
      "2010 年起，策略年化收益落后买入持有 5.72 个百分点，最大回撤仍较小。降低持仓时间也有错过上涨的代价。";
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.start === start || b.dataset.mode === mode));
    draw();
  }

  for (const b of buttons) {
    b.disabled = true;
    b.addEventListener("click", () => {
      mode = b.dataset.mode || mode;
      start = b.dataset.start || start;
      update();
    });
  }
  slider.addEventListener("input", draw);
  function inspect(event) {
    if (!rows) return;
    const box = canvas.getBoundingClientRect();
    const ratio = (event.clientX - box.left - left) / (box.width - left - right);
    slider.value = Math.round(ratio * (rows.length - 1));
    draw();
  }
  canvas.addEventListener("pointerdown", inspect);
  canvas.addEventListener("pointermove", e => { if (e.pointerType === "mouse") inspect(e); });
  new ResizeObserver(draw).observe(canvas);
  fetch("artifacts/monthly.json").then(response => {
    if (!response.ok) throw new Error();
    return response.json();
  }).then(data => {
    periods = data;
    update();
    slider.disabled = false;
    for (const b of buttons) b.disabled = false;
  }).catch(() => { note.textContent = "图表暂时不可用，请查看下方回测对照表。"; });
})();
