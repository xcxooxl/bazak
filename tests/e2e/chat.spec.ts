import { expect, test } from "@playwright/test";

const productOutput = {
  groups: [
    {
      id: "group-1",
      label: "cheap perfume",
      products: [
        {
          id: 2,
          title: "Chanel Coco Noir Eau De",
          description: "Elegant fragrance",
          price: 129.99,
          discountPercentage: 5,
          rating: 4.26,
          brand: "Chanel",
          category: "fragrances",
          thumbnail:
            "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
          availabilityStatus: "In Stock",
          stock: 4,
        },
      ],
      nearMisses: [],
      retrievalMeta: {
        mode: "category",
        endpoints: [
          { kind: "category-list", url: "https://dummyjson.com/products/category-list" },
          {
            kind: "category",
            url: "https://dummyjson.com/products/category/fragrances?select=id",
          },
        ],
        totalCandidates: 2,
        totalAfterFilters: 2,
        renderedCount: 1,
        sort: "price_asc",
        corrections: [],
      },
    },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/chat", async (route) => {
    const chunks = [
      { type: "start", messageId: `assistant-${Date.now()}` },
      { type: "tool-input-available", toolCallId: "call-1", toolName: "searchCatalog", input: { searches: [{ userNeed: "cheap perfume" }] } },
      { type: "tool-output-available", toolCallId: "call-1", output: productOutput },
      { type: "text-start", id: "text-1" },
      { type: "text-delta", id: "text-1", delta: "Here is a catalog result." },
      { type: "text-end", id: "text-1" },
      { type: "finish", finishReason: "stop" },
    ];

    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join(""),
    });
  });
});

test("renders product cards, persists after refresh, and switches conversations", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByTestId("chat-input").fill("cheap perfume");
  await page.getByTestId("send-button").click();

  await expect(page.getByTestId("product-card")).toHaveCount(1);
  await expect(page.getByTestId("product-card-title")).toContainText(
    "Chanel Coco Noir Eau De",
  );
  await expect(page.getByTestId("product-card-price")).toContainText("$129.99");
  await expect(page.getByTestId("product-card-image")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("product-card-title")).toContainText(
    "Chanel Coco Noir Eau De",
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
    "Chanel Coco Noir Eau De",
  );
});
