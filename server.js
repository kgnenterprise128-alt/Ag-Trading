const express = require("express");
const { SmartAPI } = require("smartapi-javascript");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

let angelSession = {
  jwtToken: null,
  feedToken: null
};

app.get("/", (req, res) => {
  res.json({
    app: "Trade Genius AI",
    status: "Backend running"
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "OK" });
});

// Angel One SmartAPI Login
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
  console.error("Angel API Login Response:", {
    status: result?.status,
    message: result?.message,
    errorcode: result?.errorcode
  });

  return res.status(401).json({
    success: false,
    message: result?.message || "Angel One login failed",
    errorcode: result?.errorcode || "UNKNOWN"
  });
}

    angelSession.jwtToken = result.data.jwtToken;
    angelSession.feedToken = result.data.feedToken;

    return res.json({
      success: true,
      message: "Angel One connected successfully"
    });

  } catch (error) {
    console.error("Angel Login Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed. Check credentials and TOTP."
    });
  }
});

// Check Angel One connection
app.get("/angel/status", (req, res) => {
  res.json({
    connected: !!(
      angelSession.jwtToken &&
      angelSession.feedToken
    )
  });
});

app.listen(PORT, () => {
  console.log(
    `Trade Genius AI running on port ${PORT}`
  );
});
