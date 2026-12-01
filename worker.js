const YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart/";

function normalizeSymbol(input) {
  const s = input.trim().toUpperCase();

  const crypto = {
    BTC: "BTC-USD",
    BTCUSD: "BTC-USD",
    ETH: "ETH-USD",
    ETHUSD: "ETH-USD",
    SOL: "SOL-USD",
    SOLUSD: "SOL-USD",
    XRP: "XRP-USD",
    XRPUSD: "XRP-USD"
  };

  if (crypto[s]) return crypto[s];

  if (/^[A-Z]{6}$/.test(s)) {
    return `${s}=X`;
  }

  return s;
}

function intervalSettings(timeframe) {
  switch (timeframe) {
    case "5M":
      return { interval: "5m", range: "60d" };

    case "15M":
      return { interval: "15m", range: "60d" };

    case "1H":
      return { interval: "1h", range: "60d" };

    case "2H":
      return { interval: "1h", range: "60d", aggregate: 2 };

    case "4H":
      return { interval: "1h", range: "60d", aggregate: 4 };

    case "1D":
      return { interval: "1d", range: "2y" };

    case "1W":
      return { interval: "1wk", range: "5y" };

    default:
      return null;
  }
}

async function getYahooData(symbol, timeframe) {
  const settings = intervalSettings(timeframe);

  if (!settings) {
    throw new Error(
      "Unsupported timeframe. Use 5M, 15M, 1H, 2H, 4H, 1D or 1W."
    );
  }

  const yahooSymbol = normalizeSymbol(symbol);

  const url =
    `${YAHOO}${encodeURIComponent(yahooSymbol)}` +
    `?range=${settings.range}` +
    `&interval=${settings.interval}` +
    `&events=history`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Yahoo Finance error: ${response.status}`);
  }

  const data = await response.json();
  const result = data?.chart?.result?.[0];

  if (!result) {
    throw new Error(`No market data found for ${symbol}`);
  }

  const timestamps = result.timestamp || [];
  const quote = result.indicators?.quote?.[0];

  if (!quote) {
    throw new Error(`No candle data found for ${symbol}`);
  }

  const candles = [];

  for (let i = 0; i < timestamps.length; i++) {
    const open = quote.open?.[i];
    const high = quote.high?.[i];
    const low = quote.low?.[i];
    const close = quote.close?.[i];
    const volume = quote.volume?.[i] ?? 0;

    if (
      open == null ||
      high == null ||
      low == null ||
      close == null
    ) {
      continue;
    }

    candles.push({
      time: timestamps[i] * 1000,
      open: Number(open),
      high: Number(high),
      low: Number(low),
      close: Number(close),
      volume: Number(volume)
    });
  }

  if (settings.aggregate) {
    return aggregateCandles(candles, settings.aggregate);
  }

  return candles;
}

function aggregateCandles(candles, size) {
  const output = [];
  let bucket = null;

  for (const candle of candles) {
    const date = new Date(candle.time);

    const hour = date.getUTCHours();
    const bucketHour = Math.floor(hour / size) * size;

    const bucketStart = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      bucketHour
    );

    if (!bucket || bucket.time !== bucketStart) {
      if (bucket) output.push(bucket);

      bucket = {
        time: bucketStart,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.volume
      };
    } else {
      bucket.high = Math.max(bucket.high, candle.high);
      bucket.low = Math.min(bucket.low, candle.low);
      bucket.close = candle.close;
      bucket.volume += candle.volume;
    }
  }

  if (bucket) output.push(bucket);

  return output;
}

function removeIncompleteCandle(candles, timeframe) {
  if (candles.length < 2) return candles;

  const duration = {
    "5M": 5 * 60 * 1000,
    "15M": 15 * 60 * 1000,
    "1H": 60 * 60 * 1000,
    "2H": 2 * 60 * 60 * 1000,
    "4H": 4 * 60 * 60 * 1000,
    "1D": 24 * 60 * 60 * 1000,
    "1W": 7 * 24 * 60 * 60 * 1000
  }[timeframe];

  if (!duration) return candles;

  const last = candles[candles.length - 1];

  if (Date.now() - last.time < duration) {
    return candles.slice(0, -1);
  }

  return candles;
}

function sma(values, period) {
  if (values.length < period) return null;

  const slice = values.slice(-period);

  return slice.reduce(
    (sum, value) => sum + value,
    0
  ) / period;
}

function ema(values, period) {
  if (values.length < period) return null;

  const multiplier = 2 / (period + 1);

  let result =
    values
      .slice(0, period)
      .reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < values.length; i++) {
    result =
      (values[i] - result) * multiplier + result;
  }

  return result;
}

function calculateATR(candles, period = 14) {
  if (candles.length < period + 1) return null;

  const trs = [];

  for (let i = 1; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    trs.push(
      Math.max(
        current.high - current.low,
        Math.abs(current.high - previous.close),
        Math.abs(current.low - previous.close)
      )
    );
  }

  return sma(trs, period);
}

function calculateAO(candles) {
  if (candles.length < 34) return null;

  const medianPrices = candles.map(
    c => (c.high + c.low) / 2
  );

  const fast = sma(medianPrices, 5);
  const slow = sma(medianPrices, 34);

  if (fast == null || slow == null) return null;

  return fast - slow;
}

function basicAnalysis(candles) {
  if (candles.length < 50) {
    throw new Error("Not enough candles for analysis.");
  }

  const closes = candles.map(c => c.close);

  const price = closes.at(-1);

  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const ema200 = ema(closes, 200);

  const atr = calculateATR(candles);
  const ao = calculateAO(candles);

  let direction = "NEUTRAL";

  if (ema20 != null && ema50 != null) {
    if (ema20 > ema50) direction = "BULLISH";
    if (ema20 < ema50) direction = "BEARISH";
  }

  let strength = "WEAK";

  if (ema20 != null && ema50 != null && atr != null) {
    const separation =
      Math.abs(ema20 - ema50) / atr;

    if (separation >= 1.5) {
      strength = "STRONG";
    } else if (separation >= 0.75) {
      strength = "MODERATE";
    }
  }

  return {
    price,
    direction,
    strength,
    ema20,
    ema50,
    ema200,
    atr,
    ao,
    candles: candles.length
  };
}

function formatNumber(value) {
  if (value == null || !Number.isFinite(value)) {
    return "N/A";
  }

  if (Math.abs(value) >= 100) {
    return value.toFixed(2);
  }

  if (Math.abs(value) >= 1) {
    return value.toFixed(5);
  }

  return value.toFixed(8);
}

async function handleAnalysis(symbol, timeframe) {
  let candles = await getYahooData(symbol, timeframe);

  candles = removeIncompleteCandle(
    candles,
    timeframe
  );

  const analysis = basicAnalysis(candles);

  return [
    "TRADING ANALYSIS",
    "==============================",
    `ASSET       : ${symbol.toUpperCase()}`,
    `TIMEFRAME   : ${timeframe}`,
    "",
    `PRICE       : ${formatNumber(analysis.price)}`,
    `DIRECTION   : ${analysis.direction}`,
    `STRENGTH    : ${analysis.strength}`,
    `EMA 20      : ${formatNumber(analysis.ema20)}`,
    `EMA 50      : ${formatNumber(analysis.ema50)}`,
    `EMA 200     : ${formatNumber(analysis.ema200)}`,
    `ATR         : ${formatNumber(analysis.atr)}`,
    `AO          : ${formatNumber(analysis.ao)}`,
    `CANDLES     : ${analysis.candles}`,
    "",
    "Trading analysis engine online."
  ].join("\n");
}

export default {
  async fetch(request) {
    try {
      const url = new URL(request.url);

      if (url.pathname === "/") {
        return new Response(
          "Trading Analyst Bot is running."
        );
      }

      if (url.pathname === "/test") {
        const symbol =
          url.searchParams.get("symbol") || "EURUSD";

        const timeframe =
          (
            url.searchParams.get("tf") || "1H"
          ).toUpperCase();

        const result =
          await handleAnalysis(symbol, timeframe);

        return new Response(result, {
          headers: {
            "Content-Type":
              "text/plain; charset=utf-8"
          }
        });
      }

      return new Response("Not found", {
        status: 404
      });

    } catch (error) {
      return new Response(
        `ERROR: ${error.message}`,
        { status: 500 }
      );
    }
  }
};
