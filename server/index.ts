import "dotenv/config";
import express from "express";
import cors from "cors";
import { uploadRouter } from "./routes/upload";
import { extractRouter } from "./routes/extract";
import { calculateRouter } from "./routes/calculate";
import { chatRouter } from "./routes/chat";
import { exportRouter } from "./routes/export";

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json({ limit: "50mb" }));

app.use("/api", uploadRouter);
app.use("/api", extractRouter);
app.use("/api", calculateRouter);
app.use("/api", chatRouter);
app.use("/api", exportRouter);

app.listen(PORT, () => {
  console.log(`HMRC Tax Analyser server running on http://localhost:${PORT}`);
});
