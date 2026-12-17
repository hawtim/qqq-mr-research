# QQQ 均值回归策略研究

[阅读中文研究报告](https://hawtim.github.io/qqq-mr-research/#qqq-mr) · [滚动窗口](https://hawtim.github.io/qqq-mr-research/#rolling) · [逐笔交易](https://hawtim.github.io/qqq-mr-research/#trades)

研究 QQQ 短期急跌后的价格修复，区分均线回落与真实反弹。按收盘确认、下一交易日开盘模拟成交，交易单边费用 0.05%，不加杠杆，闲置现金收益为零。历史模拟结果不代表未来表现。

- 完整区间为 2000-01-03 至 2026-12-08，另以 2010-01-04 为起点独立模拟。图表切换只影响概览。
- [月度数据](site/artifacts/monthly.json)按起始年份分组。每行依次为月末或截止日、策略净值、买入持有净值、策略月内最深回撤、买入持有月内最深回撤。回撤以历次收盘净值和初始资金的最高值为基准。
- [滚动窗口](site/artifacts/qqq-rolling-windows.csv)按月取起点，延续当时持仓。相邻窗口重叠。收益及回撤用小数记录。
- [交易记录](site/artifacts/qqq-trades.csv)含 295 笔模拟交易。价格以美元计，已复权并计费。公开数据用于核对统计，不含原始行情、选点规则和指标源码。

在仓库根目录运行 `python3 -m http.server --directory site 8000` 预览。推送 `site/` 改动到 `main` 时 GitHub Actions 自动部署。
