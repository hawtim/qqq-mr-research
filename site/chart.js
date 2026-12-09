const canvas = document.querySelector("#curve");
const context = canvas.getContext("2d");
const scrubber = document.querySelector("#chart-scrubber");
const plot = document.querySelector(".chart-plot");
const buttons = document.querySelectorAll("[data-mode]");
const chartValue = document.querySelector("#chart-value");
const chartBenchmark = document.querySelector("#chart-benchmark");
const chartDate = document.querySelector("#chart-date");
const dateFormat = new Intl.DateTimeFormat("en", {dateStyle: "medium", timeZone: "UTC"});
const lines = [
  {key: "buyHold", color: "#e3b980"},
  {key: "strategy", color: "#b8f1b0"},
];
const axes = {
  log: {min: .1, max: 55, ticks: [.1, .3, 1, 3, 10, 30], transform: Math.log},
  linear: {min: 0, max: 48, ticks: [0, 10, 20, 30, 40], transform: Number},
};

let rows = [];
let mode = "log";

function render() {
  if (!rows.length || !context) return;
  const {width, height} = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  context.scale(dpr, dpr);

  const left = 34;
  const right = width - 8;
  const top = 10;
  const bottom = height - 23;
  const {min, max, ticks, transform} = axes[mode];
  const first = rows[0].time;
  const elapsed = rows.at(-1).time - first;
  const x = (time) => left + (time - first) / elapsed * (right - left);
  const y = (value) => bottom - (transform(value) - transform(min)) / (transform(max) - transform(min)) * (bottom - top);

  context.font = "10px ui-monospace, monospace";
  context.fillStyle = "#bdd3c6";
  context.strokeStyle = "#36554b";
  for (const tick of ticks) {
    const gridY = y(tick);
    context.beginPath();
    context.moveTo(left, gridY);
    context.lineTo(right, gridY);
    context.stroke();
    context.fillText(`${tick}×`, 0, gridY + 3);
  }
  context.textAlign = "center";
  for (const year of [2000, 2005, 2010, 2015, 2020, 2026]) {
    const labelX = Math.min(right - 6, x(Date.UTC(year, 0, 3)));
    context.fillText(String(year), labelX, height - 5);
  }

  for (const {key, color} of lines) {
    context.beginPath();
    rows.forEach((row, i) => {
      if (i === 0) context.moveTo(x(row.time), y(row[key]));
      else context.lineTo(x(row.time), y(row[key]));
    });
    context.strokeStyle = color;
    context.lineWidth = 1.8;
    context.stroke();
  }

  const selected = rows[Number(scrubber.value)];
  const cursor = x(selected.time);
  context.beginPath();
  context.moveTo(cursor, top);
  context.lineTo(cursor, bottom);
  context.strokeStyle = "#a6cead90";
  context.lineWidth = 1;
  context.stroke();
  for (const {key, color} of lines) {
    context.beginPath();
    context.arc(cursor, y(selected[key]), 3, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }
  chartValue.textContent = `${selected.strategy.toFixed(2)}×`;
  chartBenchmark.textContent = `${selected.buyHold.toFixed(2)}× buy & hold`;
  chartDate.textContent = dateFormat.format(selected.time);
  scrubber.setAttribute("aria-valuetext", `${chartDate.textContent}, ${chartValue.textContent} strategy, ${chartBenchmark.textContent}`);
}

for (const button of buttons) {
  button.addEventListener("click", () => {
    mode = button.dataset.mode;
    for (const option of buttons) option.setAttribute("aria-pressed", String(option === button));
    render();
  });
}

scrubber.addEventListener("input", render);
plot.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || !rows.length) return;
  const bounds = canvas.getBoundingClientRect();
  const fraction = (event.clientX - bounds.left - 34) / (bounds.width - 42);
  const time = rows[0].time + fraction * (rows.at(-1).time - rows[0].time);
  const nearest = rows.reduce((best, row, i) => Math.abs(row.time - time) < Math.abs(rows[best].time - time) ? i : best, 0);
  if (Number(scrubber.value) !== nearest) {
    scrubber.value = nearest;
    render();
  }
});

new ResizeObserver(render).observe(plot);

async function loadChart() {
  try {
    const response = await fetch("artifacts/annual-equity.json");
    if (!response.ok) throw new Error("Equity marks unavailable");
    rows = (await response.json()).map((row) => ({...row, time: Date.parse(row.date)}));
    scrubber.max = rows.length - 1;
    scrubber.value = scrubber.max;
    scrubber.disabled = false;
    render();
  } catch {
    document.querySelector("#chart-note").textContent = "Interactive chart unavailable. The backtest table contains the full-window results.";
    for (const button of buttons) button.disabled = true;
  }
}

loadChart();
