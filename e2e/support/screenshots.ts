import fs from "node:fs";
import path from "node:path";
import { Page } from "@playwright/test";

export async function shot(page: Page, name: string) {
    await page.screenshot({ path: `artifacts/lab-03/screenshots/${name}.png`, fullPage: true });
}

export async function shotLab4(page: Page, name: string) {
    const target = `artifacts/lab-04/screenshots/${name}.png`;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    await page.screenshot({ path: target, fullPage: true });
}