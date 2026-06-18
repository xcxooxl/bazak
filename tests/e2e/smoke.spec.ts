import { expect, test } from "@playwright/test";
import { STORAGE_KEY } from "../../src/lib/storage";
import { mockedChatSmokeScenarios } from "../smoke/scenarios";
import { buildUiMessageStream } from "../smoke/ui-stream";

test.describe("mocked chat smoke scenarios", () => {
  for (const scenario of mockedChatSmokeScenarios) {
    test(scenario.title, async ({ page }) => {
      await page.route("**/api/chat", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "text/event-stream",
          body: buildUiMessageStream({
            input: scenario.toolInput,
            output: scenario.output,
            text: scenario.text,
          }),
        });
      });

      await page.goto("/");

      await test.step("send the scenario prompt", async () => {
        await page.getByTestId("chat-input").fill(scenario.prompt);
        await page.getByTestId("send-button").click();
      });

      await test.step("assert the rendered smoke outcome", async () => {
        if (typeof scenario.expected.groupCount === "number") {
          await expect(page.getByTestId("product-results-group")).toHaveCount(
            scenario.expected.groupCount,
          );
        }

        await expect(page.getByTestId("product-card")).toHaveCount(
          scenario.expected.productCardCount,
        );

        if (scenario.expected.title) {
          await expect(
            page
              .getByTestId("product-card-title")
              .filter({ hasText: scenario.expected.title }),
          ).toHaveCount(1);
        }

        if (scenario.expected.price) {
          await expect(page.getByTestId("product-card-price")).toContainText(
            scenario.expected.price,
          );
        }

        if (scenario.expected.noExactMatches) {
          await expect(page.getByText("No exact matches")).toBeVisible();
        }

        if (scenario.expected.messageText) {
          await expect(page.getByTestId("chat-message").last()).toContainText(
            scenario.expected.messageText,
          );
        }

        if (scenario.expected.debugText) {
          const debugPanel = page.getByTestId("debug-panel").first();
          await debugPanel.locator("summary").click();
          await expect(debugPanel).toContainText(scenario.expected.debugText);
        }
      });
    });
  }

  test("persists mocked catalog cards across refresh without refetching", async ({
    page,
  }) => {
    const scenario = mockedChatSmokeScenarios.find(
      (candidate) => candidate.id === "cheap-perfume",
    );
    if (!scenario) throw new Error("Missing cheap perfume smoke scenario");

    let apiCalls = 0;
    await page.route("**/api/chat", async (route) => {
      apiCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: buildUiMessageStream({
          input: scenario.toolInput,
          output: scenario.output,
          text: scenario.text,
        }),
      });
    });

    await page.goto("/");
    await page.getByTestId("chat-input").fill(scenario.prompt);
    await page.getByTestId("send-button").click();
    await expect(page.getByTestId("product-card-title")).toContainText(
      "Calvin Klein CK One",
    );

    await page.reload();

    await expect(page.getByTestId("product-card-title")).toContainText(
      "Calvin Klein CK One",
    );
    expect(apiCalls).toBe(1);
  });

  test("creates a new conversation, lists both in the sidebar, and switches back", async ({
    page,
  }) => {
    const scenario = mockedChatSmokeScenarios.find(
      (candidate) => candidate.id === "cheap-perfume",
    );
    if (!scenario) throw new Error("Missing cheap perfume smoke scenario");

    await page.route("**/api/chat", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: buildUiMessageStream({
          input: scenario.toolInput,
          output: scenario.output,
          text: scenario.text,
        }),
      });
    });

    await page.goto("/");
    await page.getByTestId("chat-input").fill(scenario.prompt);
    await page.getByTestId("send-button").click();
    await expect(page.getByTestId("product-card-title")).toContainText(
      "Calvin Klein CK One",
    );

    await page.getByTestId("new-conversation-button").click();
    await expect(page.getByTestId("clarification-text")).toBeVisible();
    await expect(page.getByTestId("sidebar-conversation")).toHaveCount(2);

    await page
      .getByTestId("sidebar-conversation")
      .filter({ hasText: "cheap perfume" })
      .getByRole("button", { name: /cheap perfume/i })
      .click();
    await expect(page.getByTestId("product-card-title")).toContainText(
      "Calvin Klein CK One",
    );
  });

  test("shows storage warning when browser persistence is full", async ({ page }) => {
    await page.addInitScript((key) => {
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function setItem(name, value) {
        if (name === key) {
          throw new DOMException("full", "QuotaExceededError");
        }
        return originalSetItem.call(this, name, value);
      };
    }, STORAGE_KEY);

    await page.goto("/");

    await expect(page.getByTestId("storage-warning")).toBeVisible();
  });
});
