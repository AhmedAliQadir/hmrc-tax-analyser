import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { getSession } from "../store";
import { validateChatRequest, sanitizeError } from "../lib/validation";

export const chatRouter = Router();

const SYSTEM_PROMPT = `You are a helpful UK tax assistant. You have access to the user's extracted HMRC payment data and tax calculations. Use this data to answer their questions accurately.

Key rules:
- Always reference specific numbers from their data when relevant
- Explain tax concepts in plain English
- If they ask about refunds, compare actual tax paid vs expected tax
- Use £ for currency
- Be concise but thorough
- If you're unsure about something, say so
- Do not give formal tax advice — suggest consulting HMRC or an accountant for complex situations`;

chatRouter.post("/chat", async (req, res) => {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: "AI service not configured" });
      return;
    }

    const validated = validateChatRequest(req.body);
    if (!validated) {
      res.status(400).json({ error: "Invalid request. Session ID and message (max 5000 chars) required." });
      return;
    }

    const { sessionId, message, history } = validated;

    const session = getSession(sessionId);
    if (!session) {
      res.status(404).json({ error: "Session not found. Please re-upload your files." });
      return;
    }

    // Build data context
    const dataContext = buildDataContext(session);

    const client = new Anthropic({ apiKey });

    // Build messages from validated history
    const messages: Anthropic.MessageParam[] = [];
    for (const msg of history) {
      messages.push({ role: msg.role, content: msg.content });
    }
    messages.push({ role: "user", content: message });

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: `${SYSTEM_PROMPT}\n\n--- USER'S TAX DATA ---\n${dataContext}`,
      messages,
    });

    const responseText =
      response.content[0].type === "text" ? response.content[0].text : "";

    res.json({ response: responseText });
  } catch (err: any) {
    console.error("Chat error:", err.message);
    const status = err.status === 401 ? 401 : 500;
    res.status(status).json({ error: sanitizeError(err) });
  }
});

function buildDataContext(session: import("../types").SessionData): string {
  const parts: string[] = [];

  if (session.records.length > 0) {
    parts.push(`Total payment records: ${session.records.length}`);
    parts.push("");

    for (const ty of session.taxYears) {
      parts.push(`Tax Year ${ty.taxYear}:`);
      parts.push(`  Records: ${ty.records.length}`);
      parts.push(`  Total Gross Pay: £${ty.totalGrossPay.toFixed(2)}`);
      parts.push(`  Total Income Tax: £${ty.totalIncomeTax.toFixed(2)}`);
      parts.push(`  Total NI: £${ty.totalNationalInsurance.toFixed(2)}`);

      const calc = session.calculations.find((c) => c.taxYear === ty.taxYear);
      if (calc) {
        parts.push(`  Personal Allowance: £${calc.personalAllowance.toFixed(2)}`);
        parts.push(`  Taxable Income: £${calc.taxableIncome.toFixed(2)}`);
        parts.push(`  Expected Tax: £${calc.expectedTax.toFixed(2)}`);
        parts.push(`  Actual Tax Paid: £${calc.actualTaxPaid.toFixed(2)}`);
        parts.push(
          `  Tax Difference: £${calc.difference.toFixed(2)} (${calc.difference > 0 ? "OVERPAID — refund owed" : calc.difference < 0 ? "UNDERPAID" : "exact"})`
        );
        parts.push(`  Expected NI: £${calc.expectedNI.toFixed(2)}`);
        parts.push(`  Actual NI Paid: £${calc.actualNIPaid.toFixed(2)}`);
        parts.push(
          `  NI Difference: £${calc.niDifference.toFixed(2)} (${calc.niDifference > 0 ? "OVERPAID" : calc.niDifference < 0 ? "UNDERPAID" : "exact"})`
        );
      }
      parts.push("");
    }

    // Individual records
    parts.push("Individual Records:");
    for (const r of session.records) {
      parts.push(
        `  ${r.date} | ${r.employer} | Gross: £${r.grossPay.toFixed(2)} | Tax: £${r.incomeTax.toFixed(2)} | NI: £${r.nationalInsurance.toFixed(2)}`
      );
    }
  } else {
    parts.push("No payment data has been extracted yet.");
  }

  return parts.join("\n");
}
