const express = require("express");
const { SmartAPI, WebSocketV2 } = require("smartapi-javascript");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

let angelSession = {
  jwtToken: null,
  feedToken: null,
  apiKey: null,
  clientCode: null
};

let marketSocket = null;
let marketConnected = false;
let marketError = null;
let latestTicks = [];

// Home
app.get("/", (req, res) => {
  res.json({
    app: "Trade Genius AI",
    status: "Backend running"
  });
});

// Health
app.get("/health", (req, res) => {
  res.json({ status: "OK" });
});

// Connect WebSocket V2
async function connectMarketSocket() {
  if (!angelSession.jwtToken || !angelSession.feedToken) {
    throw new Error("Angel One login required");
  }

  const socket = new WebSocketV2({
    jwttoken: angelSession.jwtToken,
    apikey: angelSession.apiKey,
    clientcode: angelSession.clientCode,
    feedtype: angelSession.feedToken
  });

  marketSocket = socket;
  marketConnected = false;
  marketError = null;

  socket.on("tick", (data) => {
    latestTicks.unshift({
      receivedAt: new Date().toISOString(),
      data
    });

    latestTicks = latestTicks.slice(0, 100);
    console.log("LIVE MARKET TICK:", data);
  });

  socket.on("error", (error) => {
    marketError = error.message || String(error);
    marketConnected = false;
    console.error("Market WebSocket Error:", marketError);
  });

  await socket.connect();

  marketConnected = true;

  console.log("Angel One WebSocket V2 Connected");

  return true;
}

// Angel One Login
app.post("/angel/login", async (req, res) => {
  try {
    const apiKey = process.env.ANGEL_API_KEY;
    const clientCode = process.env.ANGEL_CLIENT_CODE;
    const pin = process.env.ANGEL_PIN;
    const { totp } = req.body;

    if (!apiKey || !clientCode || !pin) {
      return res.status(500).json({
        success: false,
        message: "Angel One environment variables missing"
      });
    }

    if (!totp) {
      return res.status(400).json({
        success: false,
        message: "TOTP is required"
      });
    }

    const smartApi = new SmartAPI({
      api_key: apiKey
    });

    const result = await smartApi.generateSession(
      clientCode,
      pin,
      totp
    );

    if (!result || !result.status || !result.data) {
      console.error("Angel Login Response:", result);

      return res.status(401).json({
        success: false,
        message: result?.message || "Angel One login failed"
      });
    }

    angelSession.jwtToken = result.data.jwtToken;
    angelSession.feedToken = result.data.feedToken;
    angelSession.apiKey = apiKey;
    angelSession.clientCode = clientCode;

    let websocketSuccess = false;

    try {
      await connectMarketSocket();
      websocketSuccess = true;
    } catch (wsError) {
      marketError = wsError.message;
      console.error("WebSocket Connection Failed:", wsError.message);
    }

    return res.json({
      success: true,
      message: "Angel One connected successfully",
      marketDataConnected: websocketSuccess
    });

  } catch (error) {
    console.error("Angel Login Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed. Check credentials and TOTP."
    });
  }
});

// Angel Connection Status
app.get("/angel/status", (req, res) => {
  res.json({
    connected: !!(
      angelSession.jwtToken &&
      angelSession.feedToken
    ),
    marketDataConnected: marketConnected,
    marketError
  });
});

// Connect Market WebSocket manually
app.post("/angel/market/connect", async (req, res) => {
  try {
    await connectMarketSocket();

    res.json({
      success: true,
      message: "Market WebSocket connected"
    });

  } catch (error) {
    marketError = error.message;

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Subscribe to Live Market Data
app.post("/angel/market/subscribe", (req, res) => {
  try {
    if (!marketSocket || !marketConnected) {
      return res.status(400).json({
        success: false,
        message: "Market WebSocket is not connected"
      });
    }

    const {
      exchangeType,
      tokens,
      mode = 1
    } = req.body;

    if (
      !Number.isInteger(exchangeType) ||
      !Array.isArray(tokens) ||
      tokens.length === 0 ||
      !tokens.every(token => typeof token === "string") ||
      ![1, 2, 3].includes(mode)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid exchangeType, tokens or mode"
      });
    }

    const request = {
      correlationID: "market1234",
      action: 1,
      mode: mode,
      exchangeType: exchangeType,
      tokens: tokens
    };

    marketSocket.fetchData(request);

    res.json({
      success: true,
      message: "Market subscription request sent",
      request
    });

  } catch (error) {
    console.error("Subscribe Error:", error.message);

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Latest Live Market Ticks
app.get("/angel/market/ticks", (req, res) => {
  res.json({
    success: true,
    connected: marketConnected,
    count: latestTicks.length,
    ticks: latestTicks
  });
});

app.listen(PORT, () => {
  console.log(
    `Trade Genius AI running on port ${PORT}`
  );
});
