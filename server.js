
const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Angel One session (temporary memory storage)
let angelSession = {
  authToken: null,
  feedToken: null
};

app.get("/", (req, res) => {
  res.json({
    app: "Trade Genius AI",
    status: "Backend running",
    message: "Welcome to Trade Genius AI"
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "OK" });
});

// Angel One Login Callback
app.get("/angel/callback", (req, res) => {
  const { auth_token, feed_token } = req.query;

  if (!auth_token || !feed_token) {
    return res.status(400).send("Angel One login failed");
  }

  angelSession.authToken = auth_token;
  angelSession.feedToken = feed_token;

  res.send("Angel One connected successfully!");
});

// Check connection without exposing tokens
app.get("/angel/status", (req, res) => {
  res.json({
    connected: !!(
      angelSession.authToken &&
      angelSession.feedToken
    )
  });
});

app.listen(PORT, () => {
  console.log(`Trade Genius AI running on port ${PORT}`);
});
