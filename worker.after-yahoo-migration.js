const TWELVE_DATA = "https://api.twelvedata.com/time_series";

const TIMEFRAMES = {
  "5M":  { interval: "5min",  minutes: 5 },
  "15M": { interval: "15min", minutes: 15 },
  "1H":  { interval: "1h",    minutes: 60 },
  "2H":  { interval: "1h",    minutes: 120 },
  "4H":  { interval: "1h",    minutes: 240 },
  "1D":  { interval: "1day",  minutes: 1440 },
  "1W":  { interval: "1week", minutes: 10080 }
};

const FOREX_PAIRS = {
  EURUSD: "EUR/USD",
  GBPUSD: "GBP/USD",
  USDJPY: "USD/JPY",
  USDCHF: "USD/CHF",
  AUDUSD: "AUD/USD",
  USDCAD: "USD/CAD",
  NZDUSD: "NZD/USD",
  EURGBP: "EUR/GBP",
  EURAUD: "EUR/AUD",
  EURCAD: "EUR/CAD",
  EURCHF: "EUR/CHF",
  EURJPY: "EUR/JPY",
  GBPAUD: "GBP/AUD",
  GBPCAD: "GBP/CAD",
  GBPCHF: "GBP/CHF",
  GBPJPY: "GBP/JPY",
  AUDCAD: "AUD/CAD",
  AUDCHF: "AUD/CHF",
  AUDJPY: "AUD/JPY",
  CADCHF: "CAD/CHF",
  CADJPY: "CAD/JPY",
  CHFJPY: "CHF/JPY",
  NZDCAD: "NZD/CAD",
  NZDCHF: "NZD/CHF",
  NZDJPY: "NZD/JPY"
};

const CRYPTO = {
  BTC: "BTC/USD",
  BTCUSD: "BTC/USD",
  ETH: "ETH/USD",
  ETHUSD: "ETH/USD",
  SOL: "SOL/USD",
  SOLUSD: "SOL/USD",
  XRP: "XRP/USD",
  XRPUSD: "XRP/USD"
};

function normalizeSymbol(input) {
  let s = String(input || "").trim().toUpperCase();

  s = s.replace(/[?.,!]+$/, "");

  if (s.endsWith("=X")) {
    s = s.slice(0, -2);
  }

  if (FOREX_PAIRS[s]) return FOREX_PAIRS[s];
  if (CRYPTO[s]) return CRYPTO[s];

  if (/^[A-Z]{6}$/.test(s)) {
    return `${s.slice(0, 3)}/${s.slice(3)}`;
  }

  if (s.includes("/")) return s;

  return s;
}

function displaySymbol(symbol) {
  const s = String(symbol || "").toUpperCase();

  for (const [key, value] of Object.entries(FOREX_PAIRS)) {
    if (value === s) return key;
  }

  for (const [key, value] of Object.entries(CRYPTO)) {
    if (value === s) return key;
  }

  return s;
}

function normalizeTimeframe(input) {
  const s = String(input || "1H")
    .toUpperCase()
    .replace(/\s+/g, "");

  const aliases = {
    "5": "5M",
    "5M": "5M",
    "15": "15M",
    "15M": "15M",
    "1H": "1H",
    "1HR": "1H",
    "1HOUR": "1H",
    "2H": "2H",
    "2HR": "2H",
    "4H": "4H",
    "4HR": "4H",
    "1D": "1D",
    "DAILY": "1D",
    "1DAY": "1D",
    "1W": "1W",
    "WEEKLY": "1W",
    "1WEEK": "1W"
  };

  return aliases[s] || "1H";
}

function formatNumber(value) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "N/A";
  }

  const n = Number(value);

  if (Math.abs(n) >= 1000) return n.toFixed(2);
  if (Math.abs(n) >= 100) return n.toFixed(3);
  if (Math.abs(n) >= 10) return n.toFixed(4);
  if (Math.abs(n) >= 1) return n.toFixed(5);

  return n.toFixed(6);
}

function average(values) {
  if (!values || !values.length) return null;

  return values.reduce(
    (sum, value) => sum + value,
    0
  ) / values.length;
}

function sma(values, period) {
  if (!values || values.length < period) {
    return null;
  }

  return average(values.slice(-period));
}

function ema(values, period) {
  if (!values || values.length < period) {
    return null;
  }

  const multiplier = 2 / (period + 1);

  let result = average(
    values.slice(0, period)
  );

  for (let i = period; i < values.length; i++) {
    result =
      ((values[i] - result) * multiplier) +
      result;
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

    trueRanges.push(
      Math.max(
        current.high - current.low,
        Math.abs(
          current.high - previous.close
        ),
        Math.abs(
          current.low - previous.close
        )
      )
    );
  }

  return sma(trueRanges, period);
}

function calculateAO(candles) {
  if (!candles || candles.length < 34) {
    return null;
  }

  const medianPrices = candles.map(
    candle =>
      (candle.high + candle.low) / 2
  );

  const fast = sma(medianPrices, 5);
  const slow = sma(medianPrices, 34);

  if (fast === null || slow === null) {
    return null;
  }

  return fast - slow;
}

function calculateRSI(candles, period = 14) {
  if (!candles || candles.length < period + 1) {
    return null;
  }

  const closes = candles.map(
    candle => candle.close
  );

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change =
      closes[i] - closes[i - 1];

    if (change > 0) gains += change;
    if (change < 0) losses += Math.abs(change);
  }

  let averageGain = gains / period;
  let averageLoss = losses / period;

  for (
    let i = period + 1;
    i < closes.length;
    i++
  ) {
    const change =
      closes[i] - closes[i - 1];

    const gain =
      Math.max(change, 0);

    const loss =
      Math.max(-change, 0);

    averageGain =
      (
        averageGain * (period - 1) +
        gain
      ) / period;

    averageLoss =
      (
        averageLoss * (period - 1) +
        loss
      ) / period;
  }

  if (averageLoss === 0) {
    return 100;
  }

  const rs =
    averageGain / averageLoss;

  return 100 - (100 / (1 + rs));
}

function calculateMACD(candles) {
  if (!candles || candles.length < 35) {
    return {
      macd: null,
      signal: null,
      histogram: null,
      direction: "N/A"
    };
  }

  const closes = candles.map(
    candle => candle.close
  );

  const fastEMA = [];
  const slowEMA = [];

  let fast = null;
  let slow = null;

  for (let i = 0; i < closes.length; i++) {

    if (i === 11) {
      fast =
        average(
          closes.slice(0, 12)
        );
    } else if (i > 11) {
      fast =
        (
          (closes[i] - fast) *
          (2 / 13)
        ) + fast;
    }

    if (i === 25) {
      slow =
        average(
          closes.slice(0, 26)
        );
    } else if (i > 25) {
      slow =
        (
          (closes[i] - slow) *
          (2 / 27)
        ) + slow;
    }

    if (
      fast !== null &&
      slow !== null
    ) {
      fastEMA.push(fast);
      slowEMA.push(slow);
    }
  }

  const macdValues =
    fastEMA.map(
      (value, index) =>
        value - slowEMA[index]
    );

  const macd =
    macdValues[macdValues.length - 1];

  const signal =
    ema(macdValues, 9);

  const histogram =
    signal === null
      ? null
      : macd - signal;

  let direction = "NEUTRAL";

  if (histogram !== null) {
    if (histogram > 0) {
      direction = "BULLISH";
    } else if (histogram < 0) {
      direction = "BEARISH";
    }
  }

  return {
    macd,
    signal,
    histogram,
    direction
  };
}


function getSwingHighs(candles, left = 2, right = 2) {
  const swings = [];

  if (!candles || candles.length < left + right + 1) {
    return swings;
  }

  for (
    let i = left;
    i < candles.length - right;
    i++
  ) {
    let isSwing = true;

    for (
      let j = i - left;
      j <= i + right;
      j++
    ) {
      if (j === i) continue;

      if (candles[j].high >= candles[i].high) {
        isSwing = false;
        break;
      }
    }

    if (isSwing) {
      swings.push({
        index: i,
        price: candles[i].high,
        time: candles[i].time
      });
    }
  }

  return swings;
}

function getSwingLows(candles, left = 2, right = 2) {
  const swings = [];

  if (!candles || candles.length < left + right + 1) {
    return swings;
  }

  for (
    let i = left;
    i < candles.length - right;
    i++
  ) {
    let isSwing = true;

    for (
      let j = i - left;
      j <= i + right;
      j++
    ) {
      if (j === i) continue;

      if (candles[j].low <= candles[i].low) {
        isSwing = false;
        break;
      }
    }

    if (isSwing) {
      swings.push({
        index: i,
        price: candles[i].low,
        time: candles[i].time
      });
    }
  }

  return swings;
}

function clusterLevels(levels, tolerance) {
  if (!levels || !levels.length) {
    return [];
  }

  const sorted =
    [...levels].sort(
      (a, b) => a - b
    );

  const clusters = [];

  for (const level of sorted) {
    const last =
      clusters[clusters.length - 1];

    if (
      !last ||
      Math.abs(level - last.price) >
      tolerance
    ) {
      clusters.push({
        price: level,
        count: 1
      });
    } else {
      last.price =
        (
          last.price * last.count +
          level
        ) /
        (last.count + 1);

      last.count++;
    }
  }

  return clusters;
}

function getStructure(candles) {
  const highs = getSwingHighs(candles);
  const lows = getSwingLows(candles);

  const recentHighs = highs.slice(-4);
  const recentLows = lows.slice(-4);

  let highStructure = "UNCONFIRMED";
  let lowStructure = "UNCONFIRMED";

  if (recentHighs.length >= 2) {
    const previous = recentHighs[recentHighs.length - 2].price;
    const current = recentHighs[recentHighs.length - 1].price;

    if (current > previous) highStructure = "HH";
    else if (current < previous) highStructure = "LH";
    else highStructure = "EQUAL";
  }

  if (recentLows.length >= 2) {
    const previous = recentLows[recentLows.length - 2].price;
    const current = recentLows[recentLows.length - 1].price;

    if (current > previous) lowStructure = "HL";
    else if (current < previous) lowStructure = "LL";
    else lowStructure = "EQUAL";
  }

  let direction = "NEUTRAL";

  if (highStructure === "HH" && lowStructure === "HL") {
    direction = "BULLISH";
  } else if (highStructure === "LH" && lowStructure === "LL") {
    direction = "BEARISH";
  } else if (highStructure === "HH" || lowStructure === "HL") {
    direction = "DEVELOPING BULLISH";
  } else if (highStructure === "LH" || lowStructure === "LL") {
    direction = "DEVELOPING BEARISH";
  }

  const price = candles[candles.length - 1].close;

  const previousHigh =
    recentHighs.length >= 2
      ? recentHighs[recentHighs.length - 2].price
      : null;

  const previousLow =
    recentLows.length >= 2
      ? recentLows[recentLows.length - 2].price
      : null;

  const latestHigh =
    recentHighs.length
      ? recentHighs[recentHighs.length - 1].price
      : null;

  const latestLow =
    recentLows.length
      ? recentLows[recentLows.length - 1].price
      : null;

  let bos = "NONE";

  if (previousHigh !== null && price > previousHigh) {
    bos = "BULLISH BOS";
  } else if (previousLow !== null && price < previousLow) {
    bos = "BEARISH BOS";
  }

  return {
    direction,
    highStructure,
    lowStructure,
    bos,
    swingHigh: latestHigh,
    swingLow: latestLow,
    highs: recentHighs,
    lows: recentLows
  };
}

function detectDirectionalChange(candles) {
  if (!candles || candles.length < 50) {
    return "NONE";
  }

  const closes =
    candles.map(
      candle => candle.close
    );

  const ema20 =
    ema(closes, 20);

  const ema50 =
    ema(closes, 50);

  const structure =
    getStructure(candles);

  if (
    ema20 === null ||
    ema50 === null
  ) {
    return "NONE";
  }

  if (
    ema20 > ema50 &&
    structure.direction === "BULLISH"
  ) {
    return "BULLISH";
  }

  if (
    ema20 < ema50 &&
    structure.direction === "BEARISH"
  ) {
    return "BEARISH";
  }

  if (
    ema20 > ema50 &&
    structure.direction === "BEARISH"
  ) {
    return "DEVELOPING BULLISH";
  }

  if (
    ema20 < ema50 &&
    structure.direction === "BULLISH"
  ) {
    return "DEVELOPING BEARISH";
  }

  return "NONE";
}


function findSupportResistance(candles) {
  const price = candles[candles.length - 1].close;

  const highs = getSwingHighs(candles);
  const lows = getSwingLows(candles);

  const supports = clusterLevels(
    lows.map(x => x.price)
  );

  const resistances = clusterLevels(
    highs.map(x => x.price)
  );

  const supportLevels = supports
    .filter(level => level < price)
    .sort((a, b) => b - a);

  const resistanceLevels = resistances
    .filter(level => level > price)
    .sort((a, b) => a - b);

  const support = supportLevels.length
    ? supportLevels[0]
    : null;

  const resistance = resistanceLevels.length
    ? resistanceLevels[0]
    : null;

  const mainSupports = supportLevels.slice(0, 3);
  const mainResistances = resistanceLevels.slice(0, 3);

  return {
    support,
    resistance,
    supports: mainSupports,
    resistances: mainResistances
  };
}

function calculateTrendSpeed(candles) {
  if (!candles || candles.length < 30) {
    return {
      value: null,
      direction: "N/A",
      speed: "N/A",
      acceleration: null
    };
  }

  const closes =
    candles.map(
      candle => candle.close
    );

  const current =
    closes[closes.length - 1];

  const previous =
    closes[closes.length - 6];

  const older =
    closes[closes.length - 11];

  const currentMove =
    current - previous;

  const previousMove =
    previous - older;

  const atr =
    calculateATR(candles, 14) || 0;

  const value =
    previous !== 0
      ? ((current - previous) /
          previous) * 100
      : 0;

  const acceleration =
    atr > 0
      ? (currentMove - previousMove) / atr
      : 0;

  let speed = "SLOW";

  if (atr > 0) {
    const normalized =
      Math.abs(currentMove) / atr;

    if (normalized >= 1.5) {
      speed = "VERY FAST";
    } else if (normalized >= 0.75) {
      speed = "FAST";
    } else if (normalized >= 0.3) {
      speed = "MODERATE";
    }
  }

  let direction = "NEUTRAL";

  if (currentMove > 0) {
    direction = "BULLISH";
  } else if (currentMove < 0) {
    direction = "BEARISH";
  }

  return {
    value,
    direction,
    speed,
    acceleration
  };
}

function detectPullback(candles) {
  if (!candles || candles.length < 50) {
    return {
      status: "NO CLEAR TREND",
      direction: "NEUTRAL",
      endedPrice: null
    };
  }

  const closes =
    candles.map(
      candle => candle.close
    );

  const ema20 =
    ema(closes, 20);

  const ema50 =
    ema(closes, 50);

  const price =
    closes[closes.length - 1];

  if (
    ema20 === null ||
    ema50 === null
  ) {
    return {
      status: "NO CLEAR TREND",
      direction: "NEUTRAL",
      endedPrice: null
    };
  }

  let trend = "NEUTRAL";

  if (ema20 > ema50) {
    trend = "BULLISH";
  } else if (ema20 < ema50) {
    trend = "BEARISH";
  }

  const recent =
    closes.slice(-8);

  if (trend === "BULLISH") {
    const highest =
      Math.max(...recent);

    if (
      price < highest &&
      price >= ema50
    ) {
      return {
        status: "ACTIVE",
        direction: "BULLISH",
        endedPrice: null
      };
    }

    if (
      price > ema20 &&
      recent[recent.length - 2] <= ema20
    ) {
      return {
        status: "ENDED",
        direction: "BULLISH",
        endedPrice: price
      };
    }
  }

  if (trend === "BEARISH") {
    const lowest =
      Math.min(...recent);

    if (
      price > lowest &&
      price <= ema50
    ) {
      return {
        status: "ACTIVE",
        direction: "BEARISH",
        endedPrice: null
      };
    }

    if (
      price < ema20 &&
      recent[recent.length - 2] >= ema20
    ) {
      return {
        status: "ENDED",
        direction: "BEARISH",
        endedPrice: price
      };
    }
  }

  return {
    status: "IN TREND",
    direction: trend,
    endedPrice: null
  };
}

function getPremiumDiscount(candles) {
  if (!candles || candles.length < 20) {
    return {
      zone: "N/A",
      high: null,
      low: null,
      equilibrium: null
    };
  }

  const recent =
    candles.slice(-50);

  const high =
    Math.max(
      ...recent.map(
        candle => candle.high
      )
    );

  const low =
    Math.min(
      ...recent.map(
        candle => candle.low
      )
    );

  const equilibrium =
    (high + low) / 2;

  const price =
    candles[candles.length - 1].close;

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


function detectFVG(candles) {
  if (!candles || candles.length < 3) {
    return {
      bullish: null,
      bearish: null
    };
  }

  const bullish = [];
  const bearish = [];

  for (let i = 2; i < candles.length; i++) {
    const first = candles[i - 2];
    const third = candles[i];

    if (third.low > first.high) {
      bullish.push({
        low: first.high,
        high: third.low,
        index: i
      });
    }

    if (third.high < first.low) {
      bearish.push({
        low: third.high,
        high: first.low,
        index: i
      });
    }
  }

  return {
    bullish:
      bullish.length
        ? bullish[bullish.length - 1]
        : null,

    bearish:
      bearish.length
        ? bearish[bearish.length - 1]
        : null
  };
}

function detectOrderBlock(candles) {
  if (!candles || candles.length < 20) {
    return null;
  }

  const atr =
    calculateATR(candles, 14);

  if (!atr || atr <= 0) {
    return null;
  }

  for (
    let i = candles.length - 2;
    i >= 2;
    i--
  ) {
    const candle =
      candles[i];

    const next =
      candles[i + 1];

    const nextBody =
      Math.abs(
        next.close - next.open
      );

    if (nextBody < atr * 1.2) {
      continue;
    }

    if (
      next.close > next.open &&
      candle.close < candle.open
    ) {
      return {
        type: "BULLISH",
        low: candle.low,
        high: candle.high,
        index: i
      };
    }

    if (
      next.close < next.open &&
      candle.close > candle.open
    ) {
      return {
        type: "BEARISH",
        low: candle.low,
        high: candle.high,
        index: i
      };
    }
  }

  return null;
}

function calculateVolume(candles) {
  if (!candles || candles.length < 20) {
    return {
      current: null,
      average: null,
      ratio: null,
      direction: "UNAVAILABLE"
    };
  }

  const volumes =
    candles.map(candle => {
      const value =
        Number(candle.volume);

      return Number.isFinite(value) &&
        value > 0
        ? value
        : null;
    });

  const validVolumes =
    volumes.filter(
      value => value !== null
    );

  if (validVolumes.length < 20) {
    return {
      current: null,
      average: null,
      ratio: null,
      direction: "UNAVAILABLE"
    };
  }

  const current =
    volumes[volumes.length - 1];

  if (
    current === null ||
    current <= 0
  ) {
    return {
      current: null,
      average: average(
        validVolumes.slice(-20)
      ),
      ratio: null,
      direction: "UNAVAILABLE"
    };
  }

  const previous =
    volumes
      .slice(-21, -1)
      .filter(
        value => value !== null
      );

  if (previous.length < 10) {
    return {
      current,
      average: null,
      ratio: null,
      direction: "UNAVAILABLE"
    };
  }

  const averageVolume =
    average(previous);

  if (
    averageVolume === null ||
    averageVolume <= 0
  ) {
    return {
      current,
      average: averageVolume,
      ratio: null,
      direction: "UNAVAILABLE"
    };
  }

  const ratio =
    current / averageVolume;

  let direction = "NORMAL";

  if (ratio >= 1.2) {
    direction = "HIGH";
  } else if (ratio <= 0.8) {
    direction = "LOW";
  }

  return {
    current,
    average: averageVolume,
    ratio,
    direction
  };
}

function basicAnalysis(candles) {
  if (!candles || candles.length < 20) {
    throw new Error(
      "Not enough price data"
    );
  }

  const closes =
    candles.map(
      candle => candle.close
    );

  const price =
    closes[closes.length - 1];

  const ema20 =
    ema(closes, 20);

  const ema50 =
    ema(closes, 50);

  const ema200 =
    ema(closes, 200);

  const atr =
    calculateATR(candles, 14);

  const ao =
    calculateAO(candles);

  let direction = "NEUTRAL";

  if (
    ema20 !== null &&
    ema50 !== null
  ) {
    if (ema20 > ema50) {
      direction = "BULLISH";
    } else if (ema20 < ema50) {
      direction = "BEARISH";
    }
  }

  let strength = "WEAK";

  if (
    ema20 !== null &&
    ema50 !== null &&
    atr !== null &&
    atr > 0
  ) {
    const separation =
      Math.abs(
        ema20 - ema50
      ) / atr;

    if (separation >= 1) {
      strength = "STRONG";
    } else if (separation >= 0.4) {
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

async function multiTimeframeAnalysis(symbol, env) {
  const normalized = normalizeSymbol(symbol);

  const [h4, h1, m15] = await Promise.all([
    fullAnalysis(normalized, "4H", env),
    fullAnalysis(normalized, "1H", env),
    fullAnalysis(normalized, "15M", env)
  ]);

  const primary =
    h4.basic.direction === "BULLISH"
      ? "BULLISH"
      : h4.basic.direction === "BEARISH"
        ? "BEARISH"
        : "NEUTRAL";

  let phase = "NEUTRAL";

  if (h1.basic.direction === primary) {
    phase = `${primary} CONTINUATION`;
  } else if (
    (primary === "BULLISH" && h1.basic.direction === "BEARISH") ||
    (primary === "BEARISH" && h1.basic.direction === "BULLISH")
  ) {
    phase = `${h1.basic.direction} PULLBACK`;
  } else {
    phase = "DEVELOPING";
  }

  let confirmation = "NEUTRAL";

  if (m15.basic.direction === primary) {
    confirmation = `${primary} CONFIRMATION`;
  } else if (
    (primary === "BULLISH" && m15.basic.direction === "BEARISH") ||
    (primary === "BEARISH" && m15.basic.direction === "BULLISH")
  ) {
    confirmation = `${m15.basic.direction} PULLBACK`;
  }

  let decision = "WAIT";

  if (
    primary === "BULLISH" &&
    h1.basic.direction === "BULLISH" &&
    m15.basic.direction === "BULLISH"
  ) {
    decision = "BUY";
  } else if (
    primary === "BEARISH" &&
    h1.basic.direction === "BEARISH" &&
    m15.basic.direction === "BEARISH"
  ) {
    decision = "SELL";
  } else if (
    primary === "BULLISH" ||
    primary === "BEARISH"
  ) {
    decision = "WATCH";
  }

  return {
    symbol: normalized,
    primaryDirection: primary,
    primaryTimeframe: "4H",
    marketPhase: phase,
    confirmation,
    decision,
    timeframes: {
      "4H": h4,
      "1H": h1,
      "15M": m15
    }
  };
}

async function fullAnalysis(
  symbol,
  timeframe,
  env
) {
  const tf =
    normalizeTimeframe(
      timeframe
    );

  const candles =
    await getMarketData(
      symbol,
      tf,
      env
    );

  if (
    !candles ||
    candles.length < 50
  ) {
    throw new Error(
      "Not enough market data for analysis"
    );
  }

  const basic =
    basicAnalysis(candles);

  const levels =
    findSupportResistance(
      candles
    );

  const speed =
    calculateTrendSpeed(
      candles
    );

  const pullback =
    detectPullback(
      candles
    );

  const structure =
    getStructure(
      candles
    );

  const directionalChange =
    detectDirectionalChange(
      candles
    );

  const rsi =
    calculateRSI(
      candles
    );

  const macd =
    calculateMACD(
      candles
    );

  const premiumDiscount =
    getPremiumDiscount(
      candles
    );

  const fvg =
    detectFVG(
      candles
    );

  const orderBlock =
    detectOrderBlock(
      candles
    );

  const volume =
    calculateVolume(
      candles
    );

  return {
    symbol:
      normalizeSymbol(symbol),

    timeframe: tf,

    price:
      candles[candles.length - 1]
        .close,

    candles: candles.length,

    basic,
    ...levels,
    speed,
    pullback,
    structure,
    directionalChange,
    rsi,
    macd,
    premiumDiscount,
    fvg,
    orderBlock,
    volume
  };
}

function removeIncompleteCandle(candles, timeframe) {
  if (!candles || candles.length < 2) {
    return candles;
  }

  const setting =
    TIMEFRAMES[timeframe];

  if (!setting) {
    return candles;
  }

  const intervalMs =
    setting.minutes *
    60 *
    1000;

  const last =
    candles[candles.length - 1];

  if (
    last &&
    Date.now() - last.time <
    intervalMs
  ) {
    return candles.slice(0, -1);
  }

  return candles;
}

async function getMarketData(
  symbol,
  timeframe,
  env
) {
  const tf =
    normalizeTimeframe(
      timeframe
    );

  const setting =
    TIMEFRAMES[tf];

  if (!setting) {
    throw new Error(
      `Unsupported timeframe: ${timeframe}`
    );
  }

  const normalized =
    normalizeSymbol(symbol);

  let yahooSymbol =
    normalized;

  if (
    FOREX_PAIRS[normalized] ||
    normalized.includes("/")
  ) {
    const pair =
      normalized.replace(
        "/",
        ""
      );

    yahooSymbol =
      `${pair}=X`;
  } else if (
    CRYPTO[normalized]
  ) {
    yahooSymbol =
      CRYPTO[normalized];
  }

  const yahooIntervals = {
    "5M": "5m",
    "15M": "15m",
    "1H": "1h",
    "2H": "1h",
    "4H": "1h",
    "1D": "1d",
    "1W": "1wk"
  };

  const yahooPeriods = {
    "5M":  "5d",
    "15M": "10d",
    "1H":  "30d",
    "2H":  "30d",
    "4H":  "3mo",
    "1D":  "2y",
    "1W":  "5y"
  };

  const interval =
    yahooIntervals[tf];

  const range =
    yahooPeriods[tf];

  const url =
    new URL(
      "https://query1.finance.yahoo.com/v8/finance/chart/" +
      encodeURIComponent(
        yahooSymbol
      )
    );

  url.searchParams.set(
    "interval",
    interval
  );

  url.searchParams.set(
    "range",
    range
  );

  url.searchParams.set(
    "includePrePost",
    "false"
  );

  const response =
    await fetch(
      url.toString(),
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0"
        }
      }
    );

  if (!response.ok) {
    throw new Error(
      `Yahoo Finance error: ${response.status}`
    );
  }

  const data =
    await response.json();

  const result =
    data?.chart?.result?.[0];

  if (
    !result ||
    !result.timestamp ||
    !result.indicators?.quote?.[0]
  ) {
    throw new Error(
      "No market data returned"
    );
  }

  const quote =
    result.indicators.quote[0];

  const candles = [];

  for (
    let i = 0;
    i < result.timestamp.length;
    i++
  ) {
    const open =
      Number(
        quote.open?.[i]
      );

    const high =
      Number(
        quote.high?.[i]
      );

    const low =
      Number(
        quote.low?.[i]
      );

    const close =
      Number(
        quote.close?.[i]
      );

    const volume =
      Number(
        quote.volume?.[i] || 0
      );

    if (
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close)
    ) {
      continue;
    }

    candles.push({
      time:
        Number(
          result.timestamp[i]
        ) * 1000,

      open,
      high,
      low,
      close,
      volume
    });
  }

  if (!candles.length) {
    throw new Error(
      "No valid market candles returned"
    );
  }

  if (
    tf === "2H" ||
    tf === "4H"
  ) {
    const hours =
      tf === "2H"
        ? 2
        : 4;

    const intervalMs =
      hours *
      60 *
      60 *
      1000;

    const grouped = [];

    for (
      const candle of candles
    ) {
      const bucket =
        Math.floor(
          candle.time /
          intervalMs
        ) * intervalMs;

      let last =
        grouped[
          grouped.length - 1
        ];

      if (
        !last ||
        last.time !== bucket
      ) {
        grouped.push({
          time: bucket,
          open:
            candle.open,
          high:
            candle.high,
          low:
            candle.low,
          close:
            candle.close,
          volume:
            candle.volume
        });
      } else {
        last.high =
          Math.max(
            last.high,
            candle.high
          );

        last.low =
          Math.min(
            last.low,
            candle.low
          );

        last.close =
          candle.close;

        last.volume +=
          candle.volume;
      }
    }

    candles.splice(
      0,
      candles.length,
      ...grouped
    );
  }

  return removeIncompleteCandle(
    candles,
    tf
  );
}

function formatDirection(direction) {
  if (!direction) return "N/A";

  return String(direction)
    .replace(/_/g, " ")
    .toUpperCase();
}

function formatPercent(value) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "N/A";
  }

  return `${Number(value).toFixed(2)}%`;
}

function formatDistance(price, level) {
  if (
    !Number.isFinite(Number(price)) ||
    !Number.isFinite(Number(level))
  ) {
    return "N/A";
  }

  const distance =
    Math.abs(
      Number(price) -
      Number(level)
    );

  const percent =
    (distance / Number(price)) *
    100;

  return `${formatNumber(distance)} (${formatPercent(percent)})`;
}

function formatAnalysis(analysis) {
  if (!analysis) {
    return "No analysis available.";
  }

  const lines = [];

  lines.push(
    `📊 ${displaySymbol(analysis.symbol)}`
  );

  lines.push(
    `⏱️ Timeframe: ${analysis.timeframe}`
  );

  lines.push(
    `💰 Price: ${formatNumber(analysis.price)}`
  );

  lines.push("");

  lines.push("📈 TREND");

  lines.push(
    `Direction: ${formatDirection(analysis.basic?.direction)}`
  );

  lines.push(
    `Strength: ${formatPercent(analysis.basic?.strength)}`
  );

  lines.push(
    `Speed: ${formatDirection(analysis.speed?.speed)}`
  );

  lines.push(
    `Acceleration: ${formatPercent(analysis.speed?.acceleration)}`
  );

  lines.push("");

  lines.push("🏗️ MARKET STRUCTURE");

  lines.push(
    `Structure: ${formatDirection(analysis.structure?.direction)}`
  );

  lines.push(
    `BOS: ${formatDirection(analysis.structure?.bos)}`
  );

  lines.push(
    `Directional Change: ${formatDirection(analysis.directionalChange)}`
  );

  lines.push("");

  lines.push("🎯 SUPPORT / RESISTANCE");

  lines.push(
    `Support: ${formatNumber(analysis.support)}`
  );

  lines.push(
    `Resistance: ${formatNumber(analysis.resistance)}`
  );

  lines.push("");

  lines.push("↩️ PULLBACK");

  lines.push(
    `Status: ${formatDirection(analysis.pullback?.status)}`
  );

  lines.push(
    `Direction: ${formatDirection(analysis.pullback?.direction)}`
  );

  if (
    analysis.pullback?.price !== null &&
    analysis.pullback?.price !== undefined
  ) {
    lines.push(
      `Reference: ${formatNumber(analysis.pullback.price)}`
    );
  }

  lines.push("");

  lines.push("🧠 INDICATORS");

  lines.push(
    `RSI: ${formatNumber(analysis.rsi)}`
  );

  lines.push(
    `AO: ${formatNumber(analysis.basic?.ao)}`
  );

  lines.push(
    `MACD: ${formatDirection(analysis.macd?.direction)}`
  );

  lines.push(
    `ATR: ${formatNumber(analysis.basic?.atr)}`
  );

  lines.push("");

  lines.push("💧 SMC / ICT");

  lines.push(
    `FVG: ${formatDirection(analysis.fvg?.bullish ? "BULLISH" : analysis.fvg?.bearish ? "BEARISH" : "NONE")}`
  );

  lines.push(
    `Order Block: ${formatDirection(analysis.orderBlock?.type)}`
  );

  lines.push(
    `Market Zone: ${formatDirection(analysis.premiumDiscount?.zone)}`
  );

  lines.push("");

  lines.push("📌 ANALYSIS");

  lines.push(
    `EMA20: ${formatNumber(analysis.basic?.ema20)}`
  );

  lines.push(
    `EMA50: ${formatNumber(analysis.basic?.ema50)}`
  );

  lines.push(
    `EMA200: ${formatNumber(analysis.basic?.ema200)}`
  );

  return lines.join("\n");
}


function extractSymbol(text) {
  const upper = String(text || "").toUpperCase();

  const knownSymbols = [
    ...Object.keys(FOREX_PAIRS),
    ...Object.keys(CRYPTO)
  ];

  for (const symbol of knownSymbols) {
    if (
      new RegExp(
        `\\b${symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`
      ).test(upper)
    ) {
      return symbol;
    }
  }

  const slashMatch =
    upper.match(
      /\b[A-Z]{3}\/[A-Z]{3}\b/
    );

  if (slashMatch) {
    return slashMatch[0];
  }

  const sixLetterMatch =
    upper.match(
      /\b[A-Z]{6}\b/
    );

  if (sixLetterMatch) {
    return sixLetterMatch[0];
  }

  return null;
}

function extractTimeframe(text) {
  const upper = String(text || "")
    .toUpperCase()
    .replace(/\s+/g, "");

  const patterns = [
    /4H/,
    /2H/,
    /1H/,
    /15M/,
    /5M/,
    /1D/,
    /1W/,
    /DAILY/,
    /WEEKLY/
  ];

  for (const pattern of patterns) {
    const match = upper.match(pattern);

    if (match) {
      return normalizeTimeframe(
        match[0]
      );
    }
  }

  return "1H";
}

function detectRequestType(text) {
  const value =
    String(text || "")
      .toLowerCase()
      .trim();

  if (
    /\bsupport\b/.test(value)
  ) {
    return "support";
  }

  if (
    /\bresistance\b/.test(value)
  ) {
    return "resistance";
  }

  if (
    /\btrend\s*speed\b/.test(value) ||
    /\bspeed\b/.test(value)
  ) {
    return "speed";
  }

  if (
    /\bpullback\b/.test(value)
  ) {
    return "pullback";
  }

  if (
    /\brsi\b/.test(value)
  ) {
    return "rsi";
  }

  if (
    /\bmacd\b/.test(value)
  ) {
    return "macd";
  }

  if (
    /\bao\b/.test(value) ||
    /\bawesome oscillator\b/.test(value)
  ) {
    return "ao";
  }

  if (
    /\batr\b/.test(value) ||
    /\bvolatility\b/.test(value)
  ) {
    return "atr";
  }

  if (
    /\bstructure\b/.test(value) ||
    /\bmarket structure\b/.test(value)
  ) {
    return "structure";
  }

  if (
    /\bchoch\b/.test(value) ||
    /\bmss\b/.test(value) ||
    /\bdirectional change\b/.test(value)
  ) {
    return "directional_change";
  }

  if (
    /\bfvg\b/.test(value) ||
    /\bfair value gap\b/.test(value)
  ) {
    return "fvg";
  }

  if (
    /\border block\b/.test(value) ||
    /\bob\b/.test(value)
  ) {
    return "order_block";
  }

  if (
    /\bpremium\b/.test(value) ||
    /\bdiscount\b/.test(value)
  ) {
    return "premium_discount";
  }

  if (
    /\bema\b/.test(value) ||
    /\bmoving average\b/.test(value)
  ) {
    return "ema";
  }

  if (
    /\bvolume\b/.test(value)
  ) {
    return "volume";
  }

  if (
    /\bsignal\b/.test(value) ||
    /\bsetup\b/.test(value) ||
    /\banaly[sz]e\b/.test(value) ||
    /\banalysis\b/.test(value) ||
    /\btrend\b/.test(value)
  ) {
    return "analysis";
  }

  return "analysis";
}

async function answerTradingRequest(
  text,
  env
) {
  const symbol =
    extractSymbol(text);

  if (!symbol) {
    return (
      "Please include a trading symbol.\n\n" +
      "Examples:\n" +
      "• Support EURUSD 1H\n" +
      "• Trend speed GBPUSD 1H\n" +
      "• Pullback EURCAD 2H\n" +
      "• Analyze EURUSD"
    );
  }

  const timeframe =
    extractTimeframe(text);

  const requestType =
    detectRequestType(text);

  const explicitTimeframe =
    /(?:5M|15M|1H|2H|4H|1D|1W)/i.test(text);

  if (
    requestType === "analysis" &&
    !explicitTimeframe
  ) {
    const mtf =
      await multiTimeframeAnalysis(
        symbol,
        env
      );

    const h4 = mtf.timeframes["4H"];
    const h1 = mtf.timeframes["1H"];
    const m15 = mtf.timeframes["15M"];

    return [
      `📊 ${displaySymbol(mtf.symbol)} MULTI-TIMEFRAME ANALYSIS`,
      "",
      `🎯 PRIMARY DIRECTION: ${formatDirection(mtf.primaryDirection)}`,
      `⏱️ Primary Timeframe: 4H`,
      "",
      `4H Structure: ${formatDirection(h4.structure?.direction)}`,
      `4H Trend: ${formatDirection(h4.basic?.direction)}`,
      `4H Directional Change: ${formatDirection(h4.directionalChange)}`,
      "",
      `1H Market Phase: ${formatDirection(mtf.marketPhase)}`,
      `1H Trend: ${formatDirection(h1.basic?.direction)}`,
      `1H Pullback: ${formatDirection(h1.pullback?.status)}`,
      "",
      `15M Confirmation: ${formatDirection(mtf.confirmation)}`,
      `15M Trend: ${formatDirection(m15.basic?.direction)}`,
      `15M Structure: ${formatDirection(m15.structure?.direction)}`,
      "",
      `🎯 SETUP QUALITY: ${mtf.decision === "BUY" || mtf.decision === "SELL" ? "HIGH" : "DEVELOPING"}`,
      `🚦 FINAL DECISION: ${mtf.decision}`
    ].join("\n");
  }

  const analysis =
    await fullAnalysis(
      symbol,
      timeframe,
      env
    );

  analysis.symbol =
    normalizeSymbol(symbol);

  analysis.timeframe =
    timeframe;

  if (requestType === "support") {
    return [
      `📍 ${displaySymbol(analysis.symbol)} SUPPORT`,
      `⏱️ ${timeframe}`,
      "",
      `Main Support: ${formatNumber(analysis.support)}`,
      `Current Price: ${formatNumber(analysis.price)}`,
      `Distance: ${formatDistance(
        analysis.price,
        analysis.support
      )}`,
      "",
      `Structure: ${formatDirection(analysis.structure?.direction)}`,
      `Trend: ${formatDirection(analysis.basic?.direction)}`,
      `Pullback: ${formatDirection(analysis.pullback?.status)}`
    ].join("\n");
  }

  if (requestType === "resistance") {
    return [
      `📍 ${displaySymbol(analysis.symbol)} RESISTANCE`,
      `⏱️ ${timeframe}`,
      "",
      `Main Resistance: ${formatNumber(analysis.resistance)}`,
      `Current Price: ${formatNumber(analysis.price)}`,
      `Distance: ${formatDistance(
        analysis.price,
        analysis.resistance
      )}`,
      "",
      `Structure: ${formatDirection(analysis.structure?.direction)}`,
      `Trend: ${formatDirection(analysis.basic?.direction)}`
    ].join("\n");
  }

  if (requestType === "speed") {
    return [
      `⚡ ${displaySymbol(analysis.symbol)} TREND SPEED`,
      `⏱️ ${timeframe}`,
      "",
      `Direction: ${formatDirection(analysis.basic?.direction)}`,
      `Speed: ${formatDirection(analysis.speed?.speed)}`,
      `Speed Value: ${formatPercent(analysis.speed?.value)}`,
      `Acceleration: ${formatNumber(analysis.speed?.acceleration)} ATR`,
      "",
      `Momentum: ${formatDirection(analysis.macd?.direction)}`
    ].join("\n");
  }

  if (requestType === "pullback") {
    return [
      `↩️ ${displaySymbol(analysis.symbol)} PULLBACK`,
      `⏱️ ${timeframe}`,
      "",
      `Status: ${formatDirection(analysis.pullback?.status)}`,
      `Direction: ${formatDirection(analysis.pullback?.direction)}`,
      `Price: ${formatNumber(analysis.price)}`,
      "",
      `Trend: ${formatDirection(analysis.basic?.direction)}`,
      `Structure: ${formatDirection(analysis.structure?.direction)}`
    ].join("\n");
  }

  if (requestType === "rsi") {
    return [
      `📊 ${displaySymbol(analysis.symbol)} RSI`,
      `⏱️ ${timeframe}`,
      "",
      `RSI: ${formatNumber(analysis.rsi)}`,
      `Trend: ${formatDirection(analysis.basic?.direction)}`
    ].join("\n");
  }

  if (requestType === "macd") {
    return [
      `📊 ${displaySymbol(analysis.symbol)} MACD`,
      `⏱️ ${timeframe}`,
      "",
      `MACD: ${formatNumber(analysis.macd?.macd)}`,
      `Signal: ${formatNumber(analysis.macd?.signal)}`,
      `Histogram: ${formatNumber(analysis.macd?.histogram)}`,
      `Direction: ${formatDirection(analysis.macd?.direction)}`
    ].join("\n");
  }

  if (requestType === "ao") {
    return [
      `📊 ${displaySymbol(analysis.symbol)} AO`,
      `⏱️ ${timeframe}`,
      "",
      `Awesome Oscillator: ${formatNumber(analysis.basic?.ao)}`,
      `Trend: ${formatDirection(analysis.basic?.direction)}`
    ].join("\n");
  }

  if (requestType === "atr") {
    return [
      `📊 ${displaySymbol(analysis.symbol)} ATR`,
      `⏱️ ${timeframe}`,
      "",
      `ATR: ${formatNumber(analysis.basic?.atr)}`,
      `Price: ${formatNumber(analysis.price)}`,
      `Volatility: ${formatDirection(analysis.speed?.speed)}`
    ].join("\n");
  }

  if (requestType === "structure") {
    return [
      `🏗️ ${displaySymbol(analysis.symbol)} MARKET STRUCTURE`,
      `⏱️ ${timeframe}`,
      "",
      `Structure: ${formatDirection(analysis.structure?.direction)}`,
      `BOS: ${formatDirection(analysis.structure?.bos)}`,
      `Higher High: ${analysis.structure?.highStructure === "HH" ? "YES" : "NO"}`,
      `Higher Low: ${analysis.structure?.lowStructure === "HL" ? "YES" : "NO"}`,
      `Lower High: ${analysis.structure?.highStructure === "LH" ? "YES" : "NO"}`,
      `Lower Low: ${analysis.structure?.lowStructure === "LL" ? "YES" : "NO"}`
    ].join("\n");
  }

  if (
    requestType ===
    "directional_change"
  ) {
    return [
      `🔄 ${displaySymbol(analysis.symbol)} DIRECTIONAL CHANGE`,
      `⏱️ ${timeframe}`,
      "",
      `Change: ${formatDirection(analysis.directionalChange)}`,
      `Structure: ${formatDirection(analysis.structure?.direction)}`,
      `Trend: ${formatDirection(analysis.basic?.direction)}`
    ].join("\n");
  }

  if (requestType === "fvg") {
    return [
      `🧠 ${displaySymbol(analysis.symbol)} FVG`,
      `⏱️ ${timeframe}`,
      "",
      `Direction: ${formatDirection(analysis.fvg?.bullish ? "BULLISH" : analysis.fvg?.bearish ? "BEARISH" : "NONE")}`,
      `Zone: ${formatNumber(analysis.fvg?.low)} - ${formatNumber(analysis.fvg?.high)}`
    ].join("\n");
  }

  if (requestType === "order_block") {
    return [
      `🧠 ${displaySymbol(analysis.symbol)} ORDER BLOCK`,
      `⏱️ ${timeframe}`,
      "",
      `Direction: ${formatDirection(analysis.orderBlock?.type)}`,
      `Zone: ${formatNumber(analysis.orderBlock?.low)} - ${formatNumber(analysis.orderBlock?.high)}`
    ].join("\n");
  }

  if (
    requestType ===
    "premium_discount"
  ) {
    return [
      `⚖️ ${displaySymbol(analysis.symbol)} PREMIUM / DISCOUNT`,
      `⏱️ ${timeframe}`,
      "",
      `Zone: ${formatDirection(analysis.premiumDiscount?.zone)}`,
      `Equilibrium: ${formatNumber(analysis.premiumDiscount?.equilibrium)}`,
      `Range Low: ${formatNumber(analysis.premiumDiscount?.low)}`,
      `Range High: ${formatNumber(analysis.premiumDiscount?.high)}`
    ].join("\n");
  }

  if (requestType === "ema") {
    return [
      `📈 ${displaySymbol(analysis.symbol)} EMA`,
      `⏱️ ${timeframe}`,
      "",
      `EMA20: ${formatNumber(analysis.basic?.ema20)}`,
      `EMA50: ${formatNumber(analysis.basic?.ema50)}`,
      `EMA200: ${formatNumber(analysis.basic?.ema200)}`,
      `Direction: ${formatDirection(analysis.basic?.direction)}`
    ].join("\n");
  }

  return formatAnalysis(
    analysis
  );
}



async function getWatches(env, chatId) {
  if (!env.WATCHES) {
    throw new Error("WATCHES KV is not configured");
  }

  const data = await env.WATCHES.get(
    `chat:${chatId}`,
    "json"
  );

  return Array.isArray(data) ? data : [];
}

async function saveWatches(env, chatId, watches) {
  if (!env.WATCHES) {
    throw new Error("WATCHES KV is not configured");
  }

  await env.WATCHES.put(
    `chat:${chatId}`,
    JSON.stringify(watches)
  );
}

function parseWatchRequest(text) {
  const input = text.trim().replace(/\s+/g, " ");

  const priceMatch = input.match(
    /^(?:watch|alert(?:\s+me)?(?:\s+when)?|send\s+me\s+(?:a\s+)?signal\s+when)\s+([A-Za-z0-9._/-]+)\s+(5M|15M|1H|2H|4H|1D|1W)\s+reaches\s+([0-9]+(?:\.[0-9]+)?)$/i
  );

  if (priceMatch) {
    return {
      symbol: normalizeSymbol(priceMatch[1]),
      type: "PRICE",
      timeframe: normalizeTimeframe(priceMatch[2]),
      target: Number(priceMatch[3])
    };
  }

  const pullbackEndMatch = input.match(
    /^(?:watch|alert(?:\s+me)?(?:\s+when)?|send\s+me\s+(?:a\s+)?signal\s+when)\s+([A-Za-z0-9._/-]+)\s+(5M|15M|1H|2H|4H|1D|1W)\s+(bullish|bearish)\s+pullback\s+ends?$/i
  );

  if (pullbackEndMatch) {
    return {
      symbol: normalizeSymbol(pullbackEndMatch[1]),
      type: "PULLBACK_END",
      timeframe: normalizeTimeframe(pullbackEndMatch[2]),
      target: pullbackEndMatch[3].toUpperCase()
    };
  }

  const match = input.match(
    /^(?:watch|alert(?:\s+me)?(?:\s+when)?)\s+([A-Za-z0-9._/-]+)\s+(support|resistance|trend(?:\s+change)?|bullish|bearish)(?:\s+(5M|15M|1H|2H|4H|1D|1W))?$/i
  );

  if (!match) return null;

  const symbol = normalizeSymbol(match[1]);
  const rawType = match[2].toUpperCase();
  const timeframe = normalizeTimeframe(match[3] || "1H");

  let type = "TREND";
  let target = null;

  if (rawType === "SUPPORT") {
    type = "SUPPORT";
  } else if (rawType === "RESISTANCE") {
    type = "RESISTANCE";
  } else if (
    rawType === "BULLISH" ||
    rawType === "BEARISH"
  ) {
    target = rawType;
  }

  return {
    symbol,
    type,
    timeframe,
    target
  };
}

function watchDescription(watch, index) {
  if (watch.type === "SUPPORT") {
    return `${index}. ${watch.symbol} support ${watch.timeframe}`;
  }

  if (watch.type === "RESISTANCE") {
    return `${index}. ${watch.symbol} resistance ${watch.timeframe}`;
  }

  if (watch.type === "PULLBACK_END") {
    return `${index}. ${watch.symbol} ${watch.timeframe} ${watch.target} pullback ends`;
  }

  if (watch.type === "PRICE") {
    return `${index}. ${watch.symbol} ${watch.timeframe} reaches ${watch.target}`;
  }

  return `${index}. ${watch.symbol} trend ${watch.target} ${watch.timeframe}`;
}

async function addWatch(env, chatId, request) {
  const watches = await getWatches(env, chatId);

  const existing = watches.find(
    watch =>
      watch.symbol === request.symbol &&
      watch.type === request.type &&
      watch.timeframe === request.timeframe &&
      watch.target === request.target
  );

  if (existing) {
    return {
      added: false,
      message: "⚠️ That watch is already active."
    };
  }

  let priceDirection = null;

  if (request.type === "PRICE") {
    const analysis = await fullAnalysis(
      request.symbol,
      request.timeframe,
      env
    );

    const currentPrice = analysis?.basic?.price;

    if (
      typeof currentPrice === "number" &&
      Number.isFinite(currentPrice)
    ) {
      if (currentPrice < request.target) {
        priceDirection = "UP";
      } else if (currentPrice > request.target) {
        priceDirection = "DOWN";
      } else {
        priceDirection = "REACHED";
      }
    }
  }

  const watch = {
    id: crypto.randomUUID(),
    symbol: request.symbol,
    type: request.type,
    timeframe: request.timeframe,
    target: request.target,
    priceDirection,
    createdAt: Date.now()
  };

  watches.push(watch);

  await saveWatches(
    env,
    chatId,
    watches
  );

  return {
    added: true,
    watch
  };
}

async function removeWatch(env, chatId, index) {
  const watches = await getWatches(env, chatId);

  if (
    index < 1 ||
    index > watches.length
  ) {
    return false;
  }

  watches.splice(index - 1, 1);

  await saveWatches(
    env,
    chatId,
    watches
  );

  return true;
}

async function formatWatchList(env, chatId) {
  const watches = await getWatches(env, chatId);

  if (!watches.length) {
    return [
      "👀 ACTIVE WATCHES",
      "",
      "No active watches."
    ].join("\n");
  }

  return [
    "👀 ACTIVE WATCHES",
    "",
    ...watches.map(
      (watch, index) =>
        watchDescription(watch, index + 1)
    ),
    "",
    "Use /stopwatch NUMBER to remove a watch."
  ].join("\n");
}

async function checkWatch(watch, env) {
  const analysis = await fullAnalysis(
    watch.symbol,
    watch.timeframe,
    env
  );

  const price = analysis?.basic?.price;

  if (
    typeof price !== "number" ||
    !Number.isFinite(price)
  ) {
    return null;
  }

  if (watch.type === "PRICE") {
    const target = Number(watch.target);

    if (
      Number.isFinite(target) &&
      (
        watch.priceDirection === "REACHED" ||
        (watch.priceDirection === "UP" && price >= target) ||
        (watch.priceDirection === "DOWN" && price <= target)
      )
    ) {
      return {
        triggered: true,
        message: [
          "🚨 PRICE TARGET REACHED",
          "",
          `${watch.symbol} ${watch.timeframe}`,
          `Target: ${target}`,
          "",
          `Price: ${price}`
        ].join("\n")
      };
    }
  }

  if (watch.type === "SUPPORT") {
    const support =
      analysis?.supportResistance?.support;

    if (
      typeof support === "number" &&
      price <= support
    ) {
      return {
        triggered: true,
        message: [
          "🚨 WATCH TRIGGERED",
          "",
          `${watch.symbol} ${watch.timeframe}`,
          "Support reached",
          "",
          `Price: ${price}`,
          `Support: ${support}`
        ].join("\n")
      };
    }
  }

  if (watch.type === "RESISTANCE") {
    const resistance =
      analysis?.supportResistance?.resistance;

    if (
      typeof resistance === "number" &&
      price >= resistance
    ) {
      return {
        triggered: true,
        message: [
          "🚨 WATCH TRIGGERED",
          "",
          `${watch.symbol} ${watch.timeframe}`,
          "Resistance reached",
          "",
          `Price: ${price}`,
          `Resistance: ${resistance}`
        ].join("\n")
      };
    }
  }

  if (watch.type === "PULLBACK_END") {
    const pullback =
      analysis?.pullback;

    if (
      pullback?.status === "ENDED" &&
      pullback?.direction === watch.target
    ) {
      return {
        triggered: true,
        message: [
          "🚨 PULLBACK ENDED",
          "",
          `${watch.symbol} ${watch.timeframe}`,
          `${watch.target} pullback has ended`,
          "",
          `Price: ${price}`,
          `Trend: ${analysis?.basic?.direction || "N/A"}`,
          `Structure: ${analysis?.structure || "N/A"}`
        ].join("\n")
      };
    }
  }

  if (watch.type === "TREND") {
    const direction =
      analysis?.basic?.direction;

    if (direction === watch.target) {
      return {
        triggered: true,
        message: [
          "🚨 WATCH TRIGGERED",
          "",
          `${watch.symbol} ${watch.timeframe}`,
          `Trend is now ${watch.target}`,
          "",
          `Price: ${price}`,
          `Trend: ${direction}`
        ].join("\n")
      };
    }
  }

  return null;
}

async function checkAllWatches(env) {
  if (!env.WATCHES) return;

  const list = await env.WATCHES.list({
    prefix: "chat:"
  });

  for (const key of list.keys) {
    const chatId = key.name.slice(5);
    const watches = await getWatches(env, chatId);

    if (!watches.length) continue;

    const remaining = [];

    for (const watch of watches) {
      try {
        const result =
          await checkWatch(watch, env);

        if (result?.triggered) {
          await sendTelegramMessage(
            chatId,
            result.message,
            env
          );
        } else {
          remaining.push(watch);
        }
      } catch (error) {
        remaining.push(watch);
      }
    }

    await saveWatches(
      env,
      chatId,
      remaining
    );
  }
}

async function sendTelegramMessage(
  chatId,
  text,
  env
) {
  if (
    !env ||
    !env.TELEGRAM_BOT_TOKEN
  ) {
    throw new Error(
      "TELEGRAM_BOT_TOKEN is not configured"
    );
  }

  const url =
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;

  const response =
    await fetch(
      url,
      {
        method: "POST",
        headers: {
          "Content-Type":
            "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: text
        })
      }
    );

  if (!response.ok) {
    throw new Error(
      `Telegram error: ${response.status}`
    );
  }

  return response.json();
}

async function handleTelegramUpdate(
  update,
  env
) {
  const message =
    update?.message;

  if (!message) {
    return {
      ok: true
    };
  }

  const chatId =
    message.chat?.id;

  const text =
    message.text || "";

  if (!chatId) {
    return {
      ok: true
    };
  }

  if (
    text.trim() === "/start"
  ) {
    await sendTelegramMessage(
      chatId,
      [
        "🤖 Trading Analyst Bot",
        "",
        "Ask me anything about the market.",
        "",
        "Examples:",
        "• Analyze EURUSD",
        "• Support EURUSD 1H",
        "• Resistance GBPUSD 1H",
        "• Trend speed EURUSD 1H",
        "• Pullback EURCAD 2H",
        "• RSI EURUSD 15M",
        "• MACD GBPUSD 1H",
        "• AO EURUSD 1H",
        "• Market structure EURUSD 4H",
        "• FVG EURUSD 1H",
        "• Order block EURUSD 1H"
      ].join("\n"),
      env
    );

    return {
      ok: true
    };
  }

  const watchRequest =
    parseWatchRequest(text);

  if (watchRequest) {
    try {
      const result =
        await addWatch(
          env,
          chatId,
          watchRequest
        );

      await sendTelegramMessage(
        chatId,
        result.added
          ? [
              "👀 WATCH ADDED",
              "",
              watchDescription(
                result.watch,
                1
              ),
              "",
              "I will alert you when the condition is reached."
            ].join("\n")
          : result.message,
        env
      );
    } catch (error) {
      await sendTelegramMessage(
        chatId,
        `❌ Watch error:\n${error.message}`,
        env
      );
    }

    return { ok: true };
  }

  if (text.trim() === "/watches") {
    try {
      await sendTelegramMessage(
        chatId,
        await formatWatchList(env, chatId),
        env
      );
    } catch (error) {
      await sendTelegramMessage(
        chatId,
        `❌ Watch error:\n${error.message}`,
        env
      );
    }

    return { ok: true };
  }

  const stopMatch =
    text.trim().match(
      /^\/stopwatch\s+(\d+)$/i
    );

  if (stopMatch) {
    try {
      const removed =
        await removeWatch(
          env,
          chatId,
          Number(stopMatch[1])
        );

      await sendTelegramMessage(
        chatId,
        removed
          ? "🗑️ Watch removed."
          : "❌ Invalid watch number.",
        env
      );
    } catch (error) {
      await sendTelegramMessage(
        chatId,
        `❌ Watch error:\n${error.message}`,
        env
      );
    }

    return { ok: true };
  }

  if (
    text.trim() === "/help"
  ) {
    await sendTelegramMessage(
      chatId,
      [
        "📚 Trading Analyst Bot",
        "",
        "You can ask natural-language trading questions.",
        "",
        "Examples:",
        "Support EURUSD 1H",
        "Trend speed EURUSD 1H",
        "Pullback EURCAD 2H",
        "RSI GBPUSD 15M",
        "MACD EURUSD 1H",
        "AO EURUSD 1H",
        "Structure EURUSD 4H",
        "FVG EURUSD 1H",
        "Order block EURUSD 1H",
        "Analyze EURUSD"
      ].join("\n"),
      env
    );

    return {
      ok: true
    };
  }

  if (
    !text.trim()
  ) {
    return {
      ok: true
    };
  }

  try {
    const answer =
      await answerTradingRequest(
        text,
        env
      );

    await sendTelegramMessage(
      chatId,
      answer,
      env
    );
  } catch (error) {
    await sendTelegramMessage(
      chatId,
      `❌ Analysis error:\n${error.message}`,
      env
    );
  }

  return {
    ok: true
  };
}

export default {
  async scheduled(
    event,
    env,
    ctx
  ) {
    ctx.waitUntil(
      checkAllWatches(env)
    );
  },

  async fetch(
    request,
    env
  ) {
    const url =
      new URL(request.url);

    if (
      url.pathname === "/"
    ) {
      return new Response(
        "Trading Analyst Bot is running.",
        {
          status: 200
        }
      );
    }

    if (
      url.pathname === "/test"
    ) {
      try {
        const symbol =
          url.searchParams.get(
            "symbol"
          ) || "EURUSD";

        const timeframe =
          normalizeTimeframe(
            url.searchParams.get(
              "tf"
            ) || "1H"
          );

        const analysis =
          await fullAnalysis(
            symbol,
            timeframe,
            env
          );

        analysis.symbol =
          normalizeSymbol(
            symbol
          );

        analysis.timeframe =
          timeframe;

        return new Response(
          JSON.stringify(
            analysis,
            null,
            2
          ),
          {
            status: 200,
            headers: {
              "Content-Type":
                "application/json"
            }
          }
        );
      } catch (error) {
        return new Response(
          JSON.stringify({
            error:
              error.message
          }),
          {
            status: 500,
            headers: {
              "Content-Type":
                "application/json"
            }
          }
        );
      }
    }

    if (
      url.pathname === "/ask"
    ) {
      try {
        const question =
          url.searchParams.get(
            "q"
          );

        if (!question) {
          return new Response(
            "Missing q parameter.",
            {
              status: 400
            }
          );
        }

        const answer =
          await answerTradingRequest(
            question,
            env
          );

        return new Response(
          answer,
          {
            status: 200,
            headers: {
              "Content-Type":
                "text/plain; charset=utf-8"
            }
          }
        );
      } catch (error) {
        return new Response(
          `Error: ${error.message}`,
          {
            status: 500
          }
        );
      }
    }

    if (
      url.pathname === "/telegram" &&
      request.method === "POST"
    ) {
      try {
        const update =
          await request.json();

        await handleTelegramUpdate(
          update,
          env
        );

        return new Response(
          "OK",
          {
            status: 200
          }
        );
      } catch (error) {
        return new Response(
          `Telegram error: ${error.message}`,
          {
            status: 500
          }
        );
      }
    }

    return new Response(
      "Not found.",
      {
        status: 404
      }
    );
  }
};

