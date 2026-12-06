
const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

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

app.listen(PORT, () => {
  console.log(`Trade Genius AI running on port ${PORT}`);
});
