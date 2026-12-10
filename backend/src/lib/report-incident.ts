import { z } from "zod";

export const reportIncidentSchema = z.object({
  conversationSummary: z.string().trim().max(800),
  incidentType: z.string().trim().max(100),
  paymentMethod: z.string().trim().max(100),
  paymentStatus: z.string().trim().max(100),
  amount: z.string().trim().max(100),
  impact: z.string().trim().max(250),
});

export const emptyReportIncident = {
  conversationSummary: "", incidentType: "", paymentMethod: "",
  paymentStatus: "", amount: "", impact: "",
} satisfies z.infer<typeof reportIncidentSchema>;
