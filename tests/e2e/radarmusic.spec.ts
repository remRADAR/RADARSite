import { expect, test } from "@playwright/test";

test.describe("RADARMusic sky", () => {
  test("renders the sky signals and links the remRADAR star to the catalog", async ({ page }) => {
    const response = await page.goto("/radarmusic");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("region", { name: "RADARMusic moon" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open remRADAR" })).toHaveAttribute("href", "/remradar");
    await expect(page.getByRole("link", { name: "Open Charts" })).toHaveAttribute("href", "/charts");
  });
});
