import type { Page } from "@playwright/test";
import { ar } from "./app";

/** Fills the address step with a valid Dubai address (Dubai is the form's default emirate). */
export async function fillAddress(page: Page, email: string): Promise<void> {
  const inputs = page.locator("main input:visible");
  await inputs.first().waitFor();
  const total = await inputs.count();
  for (let i = 0; i < total; i++) {
    const input = inputs.nth(i);
    const type = (await input.getAttribute("type")) ?? "text";
    if (type === "radio" || type === "checkbox") continue;
    await input.fill(type === "email" ? email : type === "tel" ? "0501234567" : "Test Value");
  }
}

export const nextButton = (page: Page) => page.getByRole("button", { name: /التالي/ });
export const payButton = (page: Page) => page.getByRole("button", { name: new RegExp(ar("pay_now")) });

/** From the address step to the payment step, where the pay button shows the total. */
export async function toPayment(page: Page, email: string): Promise<void> {
  await fillAddress(page, email);
  await nextButton(page).click();
  await nextButton(page).click();
  await payButton(page).waitFor();
}

/** The first number in a price text, whether it is written with Latin or Arabic-Indic digits. */
export function amount(text: string): number {
  const latin = text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/٬|,/g, "")
    .replace(/٫/g, ".");
  const match = /\d+(\.\d+)?/.exec(latin);
  return match ? Number(match[0]) : NaN;
}

/** The total the customer is shown on the pay button. */
export async function shownTotal(page: Page): Promise<number> {
  return amount((await payButton(page).innerText()).replace(ar("pay_now"), ""));
}
