const TWELVE_DATA = "https://api.twelvedata.com/time_series";

function normalizeSymbolForTwelveData(symbol) {
  const s = symbol.toUpperCase();

  const forex = {
    "EURUSD=X": "EUR/USD",
    "GBPUSD=X": "GBP/USD",
    "USDJPY=X": "USD/JPY",
    "USDCHF=X": "USD/CHF",
    "AUDUSD=X": "AUD/USD",
    "USDCAD=X": "USD/CAD",
    "NZDUSD=X": "NZD/USD",
    "EURGBP=X": "EUR/GBP",
    "EURAUD=X": "EUR/AUD",
    "EURCAD=X": "EUR/CAD",
    "EURCHF=X": "EUR/CHF",
    "EURJPY=X": "EUR/JPY",
    "GBPAUD=X": "GBP/AUD",
    "GBPCAD=X": "GBP/CAD",
    "GBPCHF=X": "GBP/CHF",
    "GBPJPY=X": "GBP/JPY",
    "AUDCAD=X": "AUD/CAD",
    "AUDCHF=X": "AUD/CHF",
    "AUDJPY=X": "AUD/JPY",
    "CADCHF=X": "CAD/CHF",
    "CADJPY=X": "CAD/JPY",
    "CHFJPY=X": "CHF/JPY",
    "NZDCAD=X": "NZD/CAD",
    "NZDCHF=X": "NZD/CHF",
    "NZDJPY=X": "NZD/JPY"
  };

  if (forex[s]) return forex[s];

  if (/^[A-Z]{6}$/.test(s)) {
    return s.slice(0, 3) + "/" + s.slice(3);
  }

  const crypto = {
    "BTC-USD": "BTC/USD",
    "BTCUSD": "BTC/USD",
    "ETH-USD": "ETH/USD",
    "ETHUSD": "ETH/USD",
    "SOL-USD": "SOL/USD",
    "SOLUSD": "SOL/USD",
    "XRP-USD": "XRP/USD",
    "XRPUSD": "XRP/USD"
  };

  return crypto[s] || s;
}

const intervalSettings = {
  "5M":  { interval: "5min",  outputsize: 500 },
  "15M": { interval: "15min", outputsize: 500 },
  "1H":  { interval: "1h",    outputsize: 500 },
  "2H":  { interval: "1h",    outputsize: 500 },
  "4H":  { interval: "1h",    outputsize: 500 },
  "1D":  { interval: "1day",  outputsize: 500 },
  "1W":  { interval: "1week", outputsize: 500 }
};

async function getYahooData(symbol, timeframe, env) {
  if (!env || !env.TWELVE_DATA_API_KEY) {
    throw new Error("TWELVE_DATA_API_KEY is not configured");
  }

  const setting = intervalSettings[timeframe] || intervalSettings["1H"];
  const twelveSymbol = normalizeSymbolForTwelveData(symbol);

  const url = new URL(TWELVE_DATA);
  url.searchParams.set("symbol", twelveSymbol);
  url.searchParams.set("interval", setting.interval);
  url.searchParams.set("outputsize", String(setting.outputsize));
  url.searchParams.set("timezone", "UTC");

  const response = await fetch(url.toString(), {
    headers: {
      "Authorization": "apikey " + env.TWELVE_DATA_API_KEY
    }
  });

  if (!response.ok) {
    throw new Error("Twelve Data error: " + response.status);
  }

  const data = await response.json();

  if (data.status === "error" || !data.values) {
    throw new Error(data.message || "Twelve Data returned no price data");
  }

  let candles = data.values.reverse().map(row => ({
    time: new Date(row.datetime.replace(" ", "T") + "Z").getTime(),
    open: Number(row.open),
    high: Number(row.high),
    low: Number(row.low),
    close: Number(row.close),
    volume: Number(row.volume || 0)
  }));

  if (timeframe === "2H" || timeframe === "4H") {
    const hours = timeframe === "2H" ? 2 : 4;
    const intervalMs = hours * 60 * 60 * 1000;
    const grouped = [];

    for (const candle of candles) {
      const bucket = Math.floor(candle.time / intervalMs) * intervalMs;
      let last = grouped[grouped.length - 1];

      if (!last || last.time !== bucket) {
        grouped.push({
          time: bucket,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
          volume: candle.volume
        });
      } else {
        last.high = Math.max(last.high, candle.high);
        last.low = Math.min(last.low, candle.low);
        last.close = candle.close;
        last.volume += candle.volume;
      }
    }

    candles = grouped;
  }

  return candles;
}

function removeIncompleteCandle(candles, timeframe) {
  if (!candles || candles.length < 2) {
    return candles;
  }

  const intervalMs = {
    "5M": 5 * 60 * 1000,
    "15M": 15 * 60 * 1000,
    "1H": 60 * 60 * 1000,
    "2H": 2 * 60 * 60 * 1000,
    "4H": 4 * 60 * 60 * 1000,
    "1D": 24 * 60 * 60 * 1000,
    "1W": 7 * 24 * 60 * 60 * 1000
  }[timeframe];

  if (!intervalMs) {
    return candles;
  }

  const now = Date.now();
  const last = candles[candles.length - 1];

  if (last && now - last.time < intervalMs) {
    return candles.slice(0, -1);
  }

  return candles;
}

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




async function handleAnalysis(symbol, timeframe, env) {
  let candles = await getYahooData(symbol, timeframe, env);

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
  async fetch(request, env) {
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
          await handleAnalysis(symbol, timeframe, env);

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

function getSwingHighs(candles, left = 2, right = 2) {
  const swings = [];

  for (let i = left; i < candles.length - right; i++) {
    let isSwing = true;

    for (let j = 1; j <= left; j++) {
      if (candles[i].high <= candles[i - j].high) {
        isSwing = false;
        break;
      }
    }

    if (!isSwing) continue;

    for (let j = 1; j <= right; j++) {
      if (candles[i].high <= candles[i + j].high) {
        isSwing = false;
        break;
      }
    }

    if (isSwing) {
      swings.push({
        price: candles[i].high,
        time: candles[i].time,
        index: i
      });
    }
  }

  return swings;
}

function getSwingLows(candles, left = 2, right = 2) {
  const swings = [];

  for (let i = left; i < candles.length - right; i++) {
    let isSwing = true;

    for (let j = 1; j <= left; j++) {
      if (candles[i].low >= candles[i - j].low) {
        isSwing = false;
        break;
      }
    }

    if (!isSwing) continue;

    for (let j = 1; j <= right; j++) {
      if (candles[i].low >= candles[i + j].low) {
        isSwing = false;
        break;
      }
    }

    if (isSwing) {
      swings.push({
        price: candles[i].low,
        time: candles[i].time,
        index: i
      });
    }
  }

  return swings;
}

function clusterLevels(levels, tolerance) {
  if (!levels.length) return [];

  const sorted = [...levels].sort((a, b) => a.price - b.price);
  const clusters = [];

  for (const level of sorted) {
    let cluster = clusters.find(
      c => Math.abs(c.price - level.price) <= tolerance
    );

    if (!cluster) {
      cluster = {
        price: level.price,
        touches: 0,
        latestIndex: level.index
      };

      clusters.push(cluster);
    }

    cluster.touches++;

    if (level.index > cluster.latestIndex) {
      cluster.latestIndex = level.index;
    }

    cluster.price =
      (cluster.price * (cluster.touches - 1) + level.price) /
      cluster.touches;
  }

  return clusters;
}

function findSupportResistance(candles) {
  const price = candles.at(-1).close;
  const atr = calculateATR(candles) || (price * 0.005);

  const swingHighs = getSwingHighs(candles);
  const swingLows = getSwingLows(candles);

  const tolerance = atr * 0.35;

  const supports = clusterLevels(
    swingLows.filter(x => x.price < price),
    tolerance
  );

  const resistances = clusterLevels(
    swingHighs.filter(x => x.price > price),
    tolerance
  );

  supports.sort((a, b) => {
    const scoreA =
      a.touches * 100 -
      Math.abs(price - a.price) / atr;

    const scoreB =
      b.touches * 100 -
      Math.abs(price - b.price) / atr;

    return scoreB - scoreA;
  });

  resistances.sort((a, b) => {
    const scoreA =
      a.touches * 100 -
      Math.abs(price - a.price) / atr;

    const scoreB =
      b.touches * 100 -
      Math.abs(price - b.price) / atr;

    return scoreB - scoreA;
  });

  const support = supports[0] || null;
  const resistance = resistances[0] || null;

  return {
    support,
    resistance,
    supportZone: support
      ? {
          low: support.price - atr * 0.15,
          high: support.price + atr * 0.15
        }
      : null,
    resistanceZone: resistance
      ? {
          low: resistance.price - atr * 0.15,
          high: resistance.price + atr * 0.15
        }
      : null
  };
}

function calculateTrendSpeed(candles) {
  if (candles.length < 30) {
    return {
      value: null,
      normalized: null,
      classification: "UNKNOWN"
    };
  }

  const closes = candles.map(c => c.close);

  const current = closes.at(-1);
  const previous = closes.at(-11);

  const change = current - previous;

  const percentChange =
    previous !== 0
      ? (change / previous) * 100
      : 0;

  const atr = calculateATR(candles) || Math.abs(change);

  const normalized =
    atr !== 0
      ? change / atr
      : 0;

  let classification = "SIDEWAYS";

  if (Math.abs(normalized) >= 3) {
    classification = normalized > 0
      ? "VERY FAST BULLISH"
      : "VERY FAST BEARISH";
  } else if (Math.abs(normalized) >= 1.5) {
    classification = normalized > 0
      ? "FAST BULLISH"
      : "FAST BEARISH";
  } else if (Math.abs(normalized) >= 0.5) {
    classification = normalized > 0
      ? "MODERATE BULLISH"
      : "MODERATE BEARISH";
  } else if (Math.abs(normalized) >= 0.15) {
    classification = normalized > 0
      ? "SLOW BULLISH"
      : "SLOW BEARISH";
  }

  return {
    value: change,
    percentChange,
    normalized,
    classification
  };
}

function detectPullback(candles) {
  if (candles.length < 60) {
    return {
      status: "UNKNOWN",
      direction: "NONE",
      detail: "Not enough data"
    };
  }

  const closes = candles.map(c => c.close);

  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);

  const current = closes.at(-1);
  const recent = closes.slice(-10);

  const recentHigh = Math.max(...recent);
  const recentLow = Math.min(...recent);

  const atr = calculateATR(candles) || 0;

  if (!ema20 || !ema50 || !atr) {
    return {
      status: "UNKNOWN",
      direction: "NONE",
      detail: "Insufficient indicator data"
    };
  }

  const bullishTrend = ema20 > ema50;
  const bearishTrend = ema20 < ema50;

  const bullishPullback =
    bullishTrend &&
    current < ema20 &&
    recentHigh - current >= atr * 0.5 &&
    current > ema50;

  const bearishPullback =
    bearishTrend &&
    current > ema20 &&
    current - recentLow >= atr * 0.5 &&
    current < ema50;

  if (bullishPullback) {
    return {
      status: "ACTIVE",
      direction: "BULLISH",
      detail: "Bullish trend is pulling back"
    };
  }

  if (bearishPullback) {
    return {
      status: "ACTIVE",
      direction: "BEARISH",
      detail: "Bearish trend is pulling back"
    };
  }

  if (bullishTrend) {
    return {
      status: "NO CLEAR PULLBACK",
      direction: "BULLISH",
      detail: "Bullish trend"
    };
  }

  if (bearishTrend) {
    return {
      status: "NO CLEAR PULLBACK",
      direction: "BEARISH",
      detail: "Bearish trend"
    };
  }

  return {
    status: "NO CLEAR PULLBACK",
    direction: "NEUTRAL",
    detail: "No clear trend"
  };
}

function getStructure(candles) {
  const highs = getSwingHighs(candles);
  const lows = getSwingLows(candles);

  if (highs.length < 2 || lows.length < 2) {
    return {
      direction: "NEUTRAL",
      structure: "INSUFFICIENT DATA"
    };
  }

  const h1 = highs.at(-2).price;
  const h2 = highs.at(-1).price;

  const l1 = lows.at(-2).price;
  const l2 = lows.at(-1).price;

  if (h2 > h1 && l2 > l1) {
    return {
      direction: "BULLISH",
      structure: "HH + HL"
    };
  }

  if (h2 < h1 && l2 < l1) {
    return {
      direction: "BEARISH",
      structure: "LH + LL"
    };
  }

  return {
    direction: "NEUTRAL",
    structure: "MIXED"
  };
}

function calculateRSI(candles, period = 14) {
  if (candles.length <= period) return null;

  const closes = candles.map(c => c.close);

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change = closes[i] - closes[i - 1];

    if (change > 0) {
      gains += change;
    } else {
      losses += Math.abs(change);
    }
  }

  let averageGain = gains / period;
  let averageLoss = losses / period;

  for (let i = period + 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];

    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);

    averageGain =
      (averageGain * (period - 1) + gain) / period;

    averageLoss =
      (averageLoss * (period - 1) + loss) / period;
  }

  if (averageLoss === 0) return 100;

  const rs = averageGain / averageLoss;

  return 100 - 100 / (1 + rs);
}

function calculateMACD(candles) {
  const closes = candles.map(c => c.close);

  if (closes.length < 35) return null;

  const fast = ema(closes, 12);
  const slow = ema(closes, 26);

  if (fast == null || slow == null) return null;

  return fast - slow;
}

function getPremiumDiscount(candles) {
  const highs = getSwingHighs(candles);
  const lows = getSwingLows(candles);

  if (!highs.length || !lows.length) {
    return {
      zone: "UNKNOWN",
      equilibrium: null
    };
  }

  const high = highs.at(-1).price;
  const low = lows.at(-1).price;

  const equilibrium = (high + low) / 2;
  const price = candles.at(-1).close;

  let zone = "EQUILIBRIUM";

  if (price > equilibrium) {
    zone = "PREMIUM";
  } else if (price < equilibrium) {
    zone = "DISCOUNT";
  }

  return {
    zone,
    high,
    low,
    equilibrium
  };
}


function sma(values, period) {
  if (!values || values.length < period) {
    return null;
  }

  const slice = values.slice(-period);

  return slice.reduce((sum, value) => sum + value, 0) / period;
}

function ema(values, period) {
  if (!values || values.length < period) {
    return null;
  }

  const multiplier = 2 / (period + 1);

  let result =
    values
      .slice(0, period)
      .reduce((sum, value) => sum + value, 0) / period;

  for (let i = period; i < values.length; i++) {
    result =
      (values[i] - result) * multiplier + result;
  }

  return result;
}

function calculateATR(candles, period = 14) {
  if (!candles || candles.length < period + 1) {
    return null;
  }

  const trueRanges = [];

  for (let i = 1; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    const tr = Math.max(
      current.high - current.low,
      Math.abs(current.high - previous.close),
      Math.abs(current.low - previous.close)
    );

    trueRanges.push(tr);
  }

  return sma(trueRanges, period);
}

function calculateAO(candles) {
  if (!candles || candles.length < 34) {
    return null;
  }

  const medianPrices = candles.map(
    candle => (candle.high + candle.low) / 2
  );

  const fast = sma(medianPrices, 5);
  const slow = sma(medianPrices, 34);

  if (fast === null || slow === null) {
    return null;
  }

  return fast - slow;
}

function basicAnalysis(candles) {
  if (!candles || candles.length === 0) {
    throw new Error("Not enough price data");
  }

  const closes = candles.map(candle => candle.close);
  const price = closes[closes.length - 1];

  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const ema200 = ema(closes, 200);

  const atr = calculateATR(candles, 14);
  const ao = calculateAO(candles);

  let direction = "NEUTRAL";
  let strength = "WEAK";

  if (ema20 !== null && ema50 !== null) {
    if (ema20 > ema50) {
      direction = "BULLISH";
    } else if (ema20 < ema50) {
      direction = "BEARISH";
    }
  }

  if (
    ema20 !== null &&
    ema50 !== null &&
    atr !== null &&
    atr > 0
  ) {
    const separation =
      Math.abs(ema20 - ema50) / atr;

    if (separation >= 1.0) {
      strength = "STRONG";
    } else if (separation >= 0.4) {
      strength = "MODERATE";
    } else {
      strength = "WEAK";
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

function fullAnalysis(candles) {
  const basic = basicAnalysis(candles);
  const levels = findSupportResistance(candles);
  const speed = calculateTrendSpeed(candles);
  const pullback = detectPullback(candles);
  const structure = getStructure(candles);
  const rsi = calculateRSI(candles);
  const macd = calculateMACD(candles);
  const pd = getPremiumDiscount(candles);

  return {
    ...basic,
    ...levels,
    speed,
    pullback,
    structure,
    rsi,
    macd,
    premiumDiscount: pd
  };
}

function formatZone(zone) {
  if (!zone) return "N/A";

  return `${formatNumber(zone.low)} - ${formatNumber(zone.high)}`;
}

function analysisReport(symbol, timeframe, a) {
  return [
    "TRADING ANALYSIS",
    "==============================",
    `ASSET       : ${symbol.toUpperCase()}`,
    `TIMEFRAME   : ${timeframe}`,
    "",
    `PRICE       : ${formatNumber(a.price)}`,
    `DIRECTION   : ${a.direction}`,
    `STRENGTH    : ${a.strength}`,
    `STRUCTURE   : ${a.structure.structure}`,
    "",
    "KEY LEVELS",
    "------------------------------",
    `SUPPORT     : ${a.support ? formatNumber(a.support.price) : "N/A"}`,
    `SUPPORT ZONE: ${formatZone(a.supportZone)}`,
    `RESISTANCE  : ${a.resistance ? formatNumber(a.resistance.price) : "N/A"}`,
    `RESIST ZONE : ${formatZone(a.resistanceZone)}`,
    "",
    "MOMENTUM",
    "------------------------------",
    `TREND SPEED : ${a.speed.classification}`,
    `RSI         : ${formatNumber(a.rsi)}`,
    `MACD        : ${formatNumber(a.macd)}`,
    `AO          : ${formatNumber(a.ao)}`,
    "",
    "PULLBACK",
    "------------------------------",
    `STATUS      : ${a.pullback.status}`,
    `DIRECTION   : ${a.pullback.direction}`,
    `DETAIL      : ${a.pullback.detail}`,
    "",
    "SMC CONTEXT",
    "------------------------------",
    `ZONE        : ${a.premiumDiscount.zone}`,
    `EQUILIBRIUM : ${formatNumber(a.premiumDiscount.equilibrium)}`,
    "",
    "ATR",
    "------------------------------",
    `ATR(14)      : ${formatNumber(a.atr)}`
  ].join("\n");
}

function parseTradingRequest(text) {
  const input = text
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");

  const timeframeMatch = input.match(
    /\b(5M|15M|1H|2H|4H|1D|1W)\b/
  );

  const timeframe = timeframeMatch
    ? timeframeMatch[1]
    : "1H";

  const withoutTf = input
    .replace(timeframe, "")
    .trim();

  const symbols = [
    "EURUSD",
    "GBPUSD",
    "USDJPY",
    "USDCHF",
    "USDCAD",
    "AUDUSD",
    "NZDUSD",
    "EURGBP",
    "EURJPY",
    "EURCHF",
    "EURAUD",
    "EURCAD",
    "GBPJPY",
    "GBPAUD",
    "GBPCAD",
    "AUDJPY",
    "AUDCAD",
    "AUDNZD",
    "CADJPY",
    "CHFJPY",
    "NZDJPY",
    "BTCUSD",
    "ETHUSD",
    "SOLUSD",
    "XRPUSD",
    "BTC",
    "ETH",
    "SOL",
    "XRP",
    "AAPL",
    "TSLA",
    "MSFT",
    "NVDA",
    "AMZN",
    "META",
    "GOOGL",
    "SPY",
    "QQQ",
    "NQ=F",
    "YM=F",
    "^DJI"
  ];

  let symbol = null;

  for (const candidate of symbols) {
    if (
      new RegExp(`\\b${candidate.replace(/[=^]/g, "\\$&")}\\b`)
        .test(input)
    ) {
      symbol = candidate;
      break;
    }
  }

  if (!symbol) {
    const forexMatch = input.match(/\b[A-Z]{6}\b/);

    if (forexMatch) {
      symbol = forexMatch[0];
    }
  }

  if (!symbol) {
    const tickerMatch = input.match(/\b[A-Z]{1,5}\b/);

    if (tickerMatch) {
      const ignored = [
        "WHAT",
        "IS",
        "THE",
        "FOR",
        "ON",
        "AT",
        "OF",
        "AND",
        "MAIN",
        "MY",
        "ME",
        "GIVE",
        "SHOW"
      ];

      if (!ignored.includes(tickerMatch[0])) {
        symbol = tickerMatch[0];
      }
    }
  }

  let intent = "ANALYZE";

  if (/\bSUPPORT\b/.test(input)) {
    intent = "SUPPORT";
  }

  if (/\bRESISTANCE\b|\bRESIST\b/.test(input)) {
    intent = "RESISTANCE";
  }

  if (
    /\bTREND SPEED\b/.test(input) ||
    /\bSPEED\b/.test(input)
  ) {
    intent = "TREND_SPEED";
  }

  if (/\bPULLBACK\b/.test(input)) {
    intent = "PULLBACK";
  }

  if (/\bRSI\b/.test(input)) {
    intent = "RSI";
  }

  if (/\bMACD\b/.test(input)) {
    intent = "MACD";
  }

  if (/\bAO\b|\bAWESOME OSCILLATOR\b/.test(input)) {
    intent = "AO";
  }

  if (
    /\bPREMIUM\b/.test(input) ||
    /\bDISCOUNT\b/.test(input)
  ) {
    intent = "PREMIUM_DISCOUNT";
  }

  if (
    /\bSTRUCTURE\b/.test(input) ||
    /\bMARKET STRUCTURE\b/.test(input)
  ) {
    intent = "STRUCTURE";
  }

  if (
    /\bTREND\b/.test(input) ||
    /\bDIRECTION\b/.test(input)
  ) {
    intent = "TREND";
  }

  if (
    /\bANALYZE\b/.test(input) ||
    /\bANALYSIS\b/.test(input) ||
    /\bANALYSE\b/.test(input)
  ) {
    intent = "ANALYZE";
  }

  return {
    input,
    symbol,
    timeframe,
    intent
  };
}

async function answerTradingRequest(text, env) {
  const request = parseTradingRequest(text);

  if (!request.symbol) {
    return [
      "TRADING ANALYST",
      "==============================",
      "",
      "I couldn't identify the asset.",
      "",
      "Examples:",
      "support EURUSD 1H",
      "trend speed EURUSD 1H",
      "pullback EURUSD 2H",
      "analyze BTCUSD 4H"
    ].join("\n");
  }

  let candles = await getYahooData(
    request.symbol,
    request.timeframe,
    env
  );

  candles = removeIncompleteCandle(
    candles,
    request.timeframe
  );

  const a = fullAnalysis(candles);

  if (request.intent === "SUPPORT") {
    return [
      "MAIN SUPPORT",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      `PRICE       : ${formatNumber(a.price)}`,
      "",
      `SUPPORT     : ${
        a.support
          ? formatNumber(a.support.price)
          : "N/A"
      }`,
      `ZONE        : ${formatZone(a.supportZone)}`,
      `TOUCHES     : ${
        a.support
          ? a.support.touches
          : "N/A"
      }`,
      "",
      `TREND       : ${a.direction}`,
      `PULLBACK    : ${a.pullback.status}`
    ].join("\n");
  }

  if (request.intent === "RESISTANCE") {
    return [
      "MAIN RESISTANCE",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      `PRICE       : ${formatNumber(a.price)}`,
      "",
      `RESISTANCE  : ${
        a.resistance
          ? formatNumber(a.resistance.price)
          : "N/A"
      }`,
      `ZONE        : ${formatZone(a.resistanceZone)}`,
      `TOUCHES     : ${
        a.resistance
          ? a.resistance.touches
          : "N/A"
      }`,
      "",
      `TREND       : ${a.direction}`,
      `PULLBACK    : ${a.pullback.status}`
    ].join("\n");
  }

  if (request.intent === "TREND_SPEED") {
    return [
      "TREND SPEED",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      `DIRECTION   : ${a.direction}`,
      "",
      `SPEED       : ${a.speed.classification}`,
      `CHANGE      : ${formatNumber(a.speed.value)}`,
      `PERCENT     : ${
        a.speed.percentChange != null
          ? a.speed.percentChange.toFixed(2) + "%"
          : "N/A"
      }`,
      `ATR-NORMAL  : ${
        a.speed.normalized != null
          ? a.speed.normalized.toFixed(2)
          : "N/A"
      }`
    ].join("\n");
  }

  if (request.intent === "PULLBACK") {
    return [
      "PULLBACK ANALYSIS",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      "",
      `TREND       : ${a.direction}`,
      `STATUS      : ${a.pullback.status}`,
      `DIRECTION   : ${a.pullback.direction}`,
      `DETAIL      : ${a.pullback.detail}`,
      "",
      `PRICE       : ${formatNumber(a.price)}`,
      `EMA 20      : ${formatNumber(a.ema20)}`,
      `EMA 50      : ${formatNumber(a.ema50)}`,
      `ATR         : ${formatNumber(a.atr)}`
    ].join("\n");
  }

  if (request.intent === "RSI") {
    return [
      "RSI ANALYSIS",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      "",
      `RSI(14)     : ${formatNumber(a.rsi)}`,
      `TREND       : ${a.direction}`
    ].join("\n");
  }

  if (request.intent === "MACD") {
    return [
      "MACD ANALYSIS",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      "",
      `MACD        : ${formatNumber(a.macd)}`,
      `TREND       : ${a.direction}`
    ].join("\n");
  }

  if (request.intent === "AO") {
    return [
      "AWESOME OSCILLATOR",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      "",
      `AO          : ${formatNumber(a.ao)}`,
      `TREND       : ${a.direction}`
    ].join("\n");
  }

  if (request.intent === "PREMIUM_DISCOUNT") {
    return [
      "PREMIUM / DISCOUNT",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      "",
      `ZONE        : ${a.premiumDiscount.zone}`,
      `SWING HIGH  : ${formatNumber(a.premiumDiscount.high)}`,
      `EQUILIBRIUM : ${formatNumber(a.premiumDiscount.equilibrium)}`,
      `SWING LOW   : ${formatNumber(a.premiumDiscount.low)}`,
      `PRICE       : ${formatNumber(a.price)}`
    ].join("\n");
  }

  if (request.intent === "STRUCTURE") {
    return [
      "MARKET STRUCTURE",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      "",
      `DIRECTION   : ${a.structure.direction}`,
      `STRUCTURE   : ${a.structure.structure}`,
      `PRICE       : ${formatNumber(a.price)}`
    ].join("\n");
  }

  if (request.intent === "TREND") {
    return [
      "TREND ANALYSIS",
      "==============================",
      `ASSET       : ${request.symbol}`,
      `TIMEFRAME   : ${request.timeframe}`,
      "",
      `DIRECTION   : ${a.direction}`,
      `STRENGTH    : ${a.strength}`,
      `STRUCTURE   : ${a.structure.structure}`,
      `SPEED       : ${a.speed.classification}`,
      `PULLBACK    : ${a.pullback.status}`
    ].join("\n");
  }

  return analysisReport(
    request.symbol,
    request.timeframe,
    a
  );
}
