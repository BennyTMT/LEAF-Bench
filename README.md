# LEAF-Arena · Polymarket Paper Trading

Testing agents' event-forecasting ability through Polymarket paper trading.

This project originates from the paper [LEAF: a living benchmark for event-augmented forecasting](https://arxiv.org/pdf/2605.16358) and serves as its live, continuously updated arena. The live dashboard is available at https://bennytmt.github.io/LEAF-Bench/ and refreshes hourly.

## What we forecast, and what we leave out

We cover live Polymarket questions across three domains: Politics & world affairs, Economy & business, and Tech & AI. 

We exclude several large market families for three core reasons:
* **Essentially unpredictable from public information:** e.g., earthquake counts and magnitudes, or cloud and internet outages.
* **Not event-driven:** markets that resolve on a continuously traded price, making the forecast a volatility bet rather than an event judgment. Examples include index, ETF, and single-stock price ladders ("will X close above Y"), gold / oil / FX / Treasury-yield touch markets, and market-cap or net-worth rankings.
* **Require intraday or higher-frequency reaction:** e.g., crypto price markets, weather and temperature markets, and air-travel disruption counts.

We also exclude markets outside our event-forecasting scope, such as what executives will say on earnings calls, IPO timing and M&A, product-launch and executive-change milestones, spaceflight launches, and sports.

## What comes next

While the public dashboard currently focuses on Polymarket event forecasting, the broader LEAF living benchmark also covers weather, electricity load, and stock forecasting. Those arenas will be published on the same site later.

Paper trading only - no real positions, not investment advice.
