/**
 * Billing over the unified JSON-LD action endpoint (BILLING-ACTION-API
 * scope routing): every request carries a `scope` PropertyValue in
 * `object.additionalProperty`. Only the routes the server has actually
 * shipped are exposed here — cost-ceiling read (SearchAction) and update
 * (UpdateAction, OWNER/ADMIN). The remaining `billing.*` scopes return
 * NOT_IMPLEMENTED server-side and stay on the labeled side APIs
 * (agentdb/side-apis) until they ship.
 */

import { ActionResult, CONTEXT } from "../core/jsonld";
import { BootstrapClient } from "./bootstrap-client";

/** Server shape of `checkCostCeiling` / `setCostCeiling`. */
export interface CostCeilingStatus {
  has_ceiling?: boolean;
  ceiling_cents?: number | null;
  ceiling_dollars?: number | null;
  total_cost_cents?: number;
  total_cost_dollars?: number;
  remaining_cents?: number | null;
  remaining_dollars?: number | null;
  percentage_used?: number;
  exceeded?: boolean;
  allowed?: boolean;
  is_in_grace_period?: boolean;
  [key: string]: unknown;
}

function scoped(
  actionType: string,
  objectType: string,
  scope: string,
  objectExtra?: Record<string, unknown>
) {
  return {
    "@context": CONTEXT,
    "@type": actionType,
    object: {
      "@type": objectType,
      ...(objectExtra ?? {}),
      additionalProperty: [
        { "@type": "PropertyValue", name: "scope", value: scope },
      ],
    },
  };
}

export class BillingClient {
  constructor(private readonly client: BootstrapClient) {}

  /** `billing.costCeiling` read — current ceiling + spend status. */
  async costCeiling(
    token: string
  ): Promise<ActionResult & { ceiling?: CostCeilingStatus }> {
    const res = await this.client.action(
      scoped("SearchAction", "MonetaryAmount", "billing.costCeiling"),
      "Read cost ceiling",
      token
    );
    return { ...res, ceiling: res.data?.result?.costCeiling };
  }

  /**
   * `billing.costCeiling` update (OWNER/ADMIN): set the ceiling in
   * currency major units, or null to remove it.
   */
  async setCostCeiling(
    token: string,
    dollars: number | null
  ): Promise<ActionResult & { ceiling?: CostCeilingStatus }> {
    const res = await this.client.action(
      scoped("UpdateAction", "MonetaryAmount", "billing.costCeiling", {
        currency: "USD",
        value: dollars,
      }),
      dollars === null
        ? "Remove cost ceiling"
        : `Set cost ceiling to $${dollars}`,
      token
    );
    return { ...res, ceiling: res.data?.result?.costCeiling };
  }
}
