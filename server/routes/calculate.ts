import { Router } from "express";
import { getSession } from "../store";
import { calculateAllTaxYears } from "../lib/taxCalculator";
import { isValidUUID } from "../lib/validation";

export const calculateRouter = Router();

calculateRouter.post("/calculate", async (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!isValidUUID(sessionId)) {
      res.status(400).json({ error: "Valid session ID required" });
      return;
    }

    const session = getSession(sessionId);
    if (!session) {
      res.status(404).json({ error: "Session not found. Please re-upload your files." });
      return;
    }

    if (session.records.length === 0) {
      res.status(400).json({ error: "No records found. Please extract data first." });
      return;
    }

    const { taxYears, calculations } = calculateAllTaxYears(session.records);
    session.taxYears = taxYears;
    session.calculations = calculations;

    // Compute overall totals
    const totalRefund = calculations.reduce((sum, c) => sum + c.difference, 0);
    const totalNIRefund = calculations.reduce((sum, c) => sum + c.niDifference, 0);

    res.json({
      calculations,
      totalRefund: Math.round(totalRefund * 100) / 100,
      totalNIRefund: Math.round(totalNIRefund * 100) / 100,
    });
  } catch (err: any) {
    console.error("Calculate error:", err.message);
    res.status(500).json({ error: "Calculation failed" });
  }
});
