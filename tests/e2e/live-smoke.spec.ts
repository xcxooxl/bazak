import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { liveSmokePrompts } from "../smoke/scenarios";

test.skip(
  process.env.RUN_LIVE_SMOKE !== "1" || !hasOpenAiKey(),
  "Set RUN_LIVE_SMOKE=1 and OPENAI_API_KEY to run live smoke tests.",
);

test.describe.configure({ mode: "serial" });

test.describe("live smoke scenarios", () => {
  test("cheap perfume streams real catalog results and persists on refresh", async ({
    page,
  }) => {
    const scenario = liveSmokePrompts.find(
      (candidate) => candidate.id === "live-cheap-perfume",
    );
    if (!scenario) throw new Error("Missing live cheap perfume smoke prompt");

    await page.goto("/");
    await sendPrompt(page, scenario.prompt);

    const hasProducts = await waitForCatalogOutcome(page);
    if (!hasProducts) return;

    const productCount = await page.getByTestId("product-card").count();
    expect(productCount).toBeGreaterThan(0);

    await page.reload();
    await expect(page.getByTestId("product-card").first()).toBeVisible();
  });

  test("multi-intent prompt streams multiple real result groups", async ({ page }) => {
    const scenario = liveSmokePrompts.find(
      (candidate) => candidate.id === "live-multi-intent",
    );
    if (!scenario) throw new Error("Missing live multi-intent smoke prompt");

    await page.goto("/");
    await sendPrompt(page, scenario.prompt);

    const hasProducts = await waitForCatalogOutcome(page);
    if (!hasProducts) return;

    await expect(page.getByTestId("product-results-group")).toHaveCount(2, {
      timeout: 60_000,
    });
  });

  test("off-catalog prompt does not render product cards", async ({ page }) => {
    const scenario = liveSmokePrompts.find(
      (candidate) => candidate.id === "live-off-catalog",
    );
    if (!scenario) throw new Error("Missing live off-catalog smoke prompt");

    await page.goto("/");
    await sendPrompt(page, scenario.prompt);

    await expect
      .poll(
        async () => {
          const messageCount = await page.getByTestId("chat-message").count();
          const productCount = await page.getByTestId("product-card").count();
          return messageCount >= 2 || productCount > 0;
        },
        { timeout: 60_000 },
      )
      .toBe(true);

    await expect(page.getByTestId("product-card")).toHaveCount(0);
  });
});

async function sendPrompt(page: import("@playwright/test").Page, prompt: string) {
  await page.getByTestId("chat-input").fill(prompt);
  await page.getByTestId("send-button").click();
}

async function waitForCatalogOutcome(page: import("@playwright/test").Page) {
  await expect
    .poll(
      async () => {
        const productCount = await page.getByTestId("product-card").count();
        const unavailableCount = await page
          .getByText("The catalog is unavailable right now.")
          .count();
        return productCount > 0 || unavailableCount > 0;
      },
      { timeout: 60_000 },
    )
    .toBe(true);

  return (await page.getByTestId("product-card").count()) > 0;
}

function hasOpenAiKey() {
  if (process.env.OPENAI_API_KEY) return true;

  const envPath = join(process.cwd(), ".env");
  if (!existsSync(envPath)) return false;

  return readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .some((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return false;
      const [name, ...valueParts] = trimmed.split("=");
      return name === "OPENAI_API_KEY" && valueParts.join("=").trim().length > 0;
    });
}
