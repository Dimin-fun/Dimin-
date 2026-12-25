import { test as base, expect } from "@playwright/test";

export const test = base.extend({
  page: async ({ page, baseURL }, runTest) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    page.on("response", (response) => {
      if (response.status() >= 400) problems.push(response.status() + " " + response.url());
    });
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== baseURL)
        problems.push("Unexpected origin " + request.url());
    });
    await runTest(page);
    expect(problems).toEqual([]);
  },
});

export { expect };
