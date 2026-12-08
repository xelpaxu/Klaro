import type { NextRequest } from "next/server";
import { z } from "zod";
import { moderatorContext } from "@/lib/moderation-auth";
import { isOperatorOrigin, operatorRequest } from "@/lib/operator-session";
import { reply, reportRpc } from "@/lib/report-access";
import { serviceModeSchema } from "@/lib/service-mode";

const serviceStatus = z.object({ mode: serviceModeSchema, updatedAt: z.iso.datetime({ offset: true }) });
const update = z.object({ mode: serviceModeSchema });

async function service(request: NextRequest) {
  const writing = request.method === "PATCH";
  if (writing && !isOperatorOrigin(request)) return reply({ error: "forbidden" }, 403);
  const context = await moderatorContext(operatorRequest(request));
  if (context.error) return context.error;

  try {
    let result: Response;
    if (writing) {
      if (Number(request.headers.get("content-length")) > 1024) return reply({ error: "invalid_request" }, 400);
      const parsed = update.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return reply({ error: "invalid_request" }, 400);
      result = await reportRpc(context, "klaro_set_service_mode", {
        next_mode: parsed.data.mode, operator_id: context.owner,
      });
    } else {
      result = await reportRpc(context, "klaro_service_status", {});
    }
    if (result.ok) {
      const parsed = serviceStatus.safeParse(await result.json());
      if (parsed.success) return reply(parsed.data);
    }
  } catch {
    // Keep storage errors private.
  }
  return reply({ error: "service_status_unavailable" }, 503);
}

export { service as GET, service as PATCH };
