import { test, expect } from '@playwright/test';
import { DATA_SOURCES, applyDataSourceOverride } from './testDataSources';

const BASE_PAGES = [
    { name: 'Data Mesh', expectedText: 'Data Mesh' },
    { name: 'Data Products', expectedText: 'Data Products' },
    { name: 'Architecture Fitness', expectedText: 'Architecture Fitness' },
    { name: 'Settings', expectedText: 'Settings' },
];

test.describe('Base page navigation', () => {
    for (const target of BASE_PAGES) {
        test(`navigates to ${target.name} via side panel without runtime errors`, async ({ page }) => {
            const pageErrors: string[] = [];
            page.on('pageerror', (err) => pageErrors.push(err.message));

            await applyDataSourceOverride(page, DATA_SOURCES[0]);
            await page.goto('/');
            await expect(page.locator('#root')).not.toBeEmpty({ timeout: 10000 });
            await page.getByText(target.name, { exact: true }).first().click();
            await expect(page.getByText('This page has not been implemented')).toHaveCount(0);
            await expect(page.getByRole('heading', { name: target.expectedText }).first()).toBeVisible({ timeout: 15000 });
            expect(pageErrors, `Uncaught page errors on ${target.name}: ${pageErrors.join('; ')}`).toEqual([]);
        });
    }
});
