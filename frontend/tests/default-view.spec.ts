import { test, expect } from '@playwright/test';
import { DATA_SOURCES, applyDataSourceOverride, fetchOperationalData } from './testDataSources';

test.describe('Default Data Mesh view', () => {
    for (const source of DATA_SOURCES) {
        test(`renders Data Mesh nodes on default view (${source.label})`, async ({ page, request }, testInfo) => {
            test.skip(source.dynamicOnly && testInfo.project.name !== 'playright-run-inc-dynamic', 'Dynamic data test only runs in playright-run-inc-dynamic');
            const errors: string[] = [];
            page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
            page.on('console', (msg) => {
                if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
            });

            await applyDataSourceOverride(page, source);
            const { products } = await fetchOperationalData(request, source);
            expect(products.length).toBeGreaterThan(0);

            const firstProduct = products[0];
            const env = firstProduct.environment || 'Prod';

            await page.goto(`/mesh?env=${encodeURIComponent(env)}&domains=*`);

            await expect(page.getByText(`⚠️ Test Mode: defaultDataMeshOperationalDataUrl = ${source.overrideUrl}`)).toBeVisible({ timeout: 15000 });

            const breadcrumb = page.locator('nav[aria-label="breadcrumb"]');
            await expect(breadcrumb).toContainText('Home');
            await expect(breadcrumb).toContainText('Data Mesh');

            expect(errors, `Browser errors: ${errors.join(' | ')}`).toEqual([]);
            await expect(page.locator('.react-flow__node').first()).toBeVisible({ timeout: 15000 });
        });
    }
});
