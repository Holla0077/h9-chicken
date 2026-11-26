require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { adminRouter } = require("./routes/admin");
const { menuRouter } = require("./routes/menu");
const { ordersRouter } = require("./routes/orders");
const { workersRouter } = require("./routes/workers");
const { sendError } = require("./lib/http");

const port = Number(process.env.PORT || 4000);
const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (request, response) => {
  response.json({ ok: true, service: "h9-api", phase: 10 });
});

app.use("/admin", adminRouter);
app.use("/menu", menuRouter);
app.use("/orders", ordersRouter);
app.use("/workers", workersRouter);

app.use((request, response) => {
  sendError(response, 404, "Route not found");
});

app.use((error, request, response, next) => {
  console.error(error);
  sendError(response, 500, "Internal server error");
});

app.listen(port, () => {
  console.log(`H9 API listening on http://localhost:${port}`);
});
