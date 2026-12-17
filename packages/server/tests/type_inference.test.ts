import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createBrandedId,
  defineContract,
  defineController,
  defineRepository,
  defineService,
  defineSettings,
  err,
  ok,
  schema,
} from "../dist/index.js";

import type { Brand, Infer, Result } from "../dist/index.js";

interface PayoutRecord {
  readonly id: string;
  readonly destinationIban: string;
  readonly amountCents: number;
}

type BrandedPayoutOrder = Brand<{ readonly amountCents: number }, "PayoutOrder">;

function consumeDomainOrder(order: BrandedPayoutOrder): number {
  return order.amountCents;
}

void describe("End-to-End TypeScript Inference and Compile-Time Guards", () => {
  void it("preserves literal error unions, branded domain models, typed repositories, and typed settings at compile time", () => {
    const createPayoutContract = defineContract({
      protocol: "http",
      method: "POST",
      path: "/v1/payouts",
      input: schema.object({
        destinationIban: schema.string().min(10),
        amountCents: schema.int().min(1),
      }),
      output: schema.object({ payoutId: schema.string() }),
      errors: ["InvalidIban", "DailyLimitExceeded"] as const,
    });

    const payoutSettings = defineSettings("payouts", {
      dailyLimitCents: schema.int().min(1),
      partnerWebhookSecret: schema.string().secret(),
    });

    type InferredSettings = Infer<typeof payoutSettings.schema>;
    const validSettings: InferredSettings = {
      dailyLimitCents: 100_000,
      partnerWebhookSecret: "secret",
    };
    assert.equal(validSettings.dailyLimitCents, 100_000);

    const badSettings: InferredSettings = {
      // @ts-expect-error -- dailyLimitCents must infer strictly as number, not string
      dailyLimitCents: "not-a-number",
      partnerWebhookSecret: "secret",
    };
    assert.ok(badSettings.partnerWebhookSecret.length > 0);

    const repo = defineRepository<PayoutRecord, { readonly sumAmounts: () => Promise<number> }>({
      collection: "payouts",
      tenantScoped: true,
      encryptedFields: ["destinationIban"],
      methods: ({ store }) => ({
        sumAmounts: async () => {
          const validSum = await store.sum("amountCents");
          // @ts-expect-error -- NumericKeys<PayoutRecord> rejects string column "destinationIban"
          await store.sum("destinationIban");
          return validSum.ok ? validSum.value : 0;
        },
      }),
    });
    assert.equal(repo.collection, "payouts");

    defineRepository<PayoutRecord, { readonly noop: () => void }>({
      collection: "payouts",
      tenantScoped: true,
      // @ts-expect-error -- encryptedFields must match exact keys of PayoutRecord
      encryptedFields: ["nonExistentColumn"],
      methods: () => ({ noop: () => undefined }),
    });

    const rawDto = { amountCents: 500 };
    // @ts-expect-error -- raw wire DTO cannot satisfy branded Domain Model parameter
    const bypassAttempt = () => consumeDomainOrder(rawDto);
    assert.equal(typeof bypassAttempt, "function");

    const payoutService = defineService({
      name: "payoutSvc",
      inject: { settings: payoutSettings },
      methods: ({ deps }) => ({
        execute: async (
          amountCents: number,
        ): Promise<Result<{ readonly payoutId: string }, "InvalidIban" | "DailyLimitExceeded">> => {
          await Promise.resolve();
          if (amountCents > deps.settings.dailyLimitCents) {
            return err("DailyLimitExceeded");
          }
          return ok({ payoutId: createBrandedId("PayoutId", "pay-1") });
        },
        executeWithUndeclaredError: async (): Promise<
          Result<{ readonly payoutId: string }, "InvalidIban" | "AccountFrozen">
        > => {
          await Promise.resolve();
          return err("AccountFrozen");
        },
      }),
    });

    const validController = defineController({
      contract: createPayoutContract,
      inject: { payouts: payoutService },
      handle: async ({ input, deps }) => deps.payouts.execute(input.amountCents),
    });
    assert.equal(validController.contract.path, "/v1/payouts");

    defineController({
      contract: createPayoutContract,
      inject: { payouts: payoutService },
      // @ts-expect-error -- AccountFrozen is not declared in createPayoutContract.errors
      handle: async ({ deps }) => deps.payouts.executeWithUndeclaredError(),
    });
  });
});
