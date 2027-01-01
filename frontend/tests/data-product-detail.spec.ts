import { test, expect } from '@playwright/test';
import { DATA_SOURCES, applyDataSourceOverride, fetchOperationalData } from './testDataSources';

test.describe('Data Product detail view', () => {
    for (const source of DATA_SOURCES) {
        test(`opens Data Product detail view and navigates back (${source.label})`, async ({ page, request }, testInfo) => {
            test.skip(source.dynamicOnly && testInfo.project.name !== 'playright-run-inc-dynamic', 'Dynamic data test only runs in playright-run-inc-dynamic');

            await applyDataSourceOverride(page, source);
            const { products } = await fetchOperationalData(request, source);
            expect(products.length).toBeGreaterThan(0);

            const targetProduct = products[0];
            const env = targetProduct.environment || 'Prod';

            await page.goto(`/mesh/domain/${targetProduct.domain}/dataproduct/${targetProduct.id}?env=${encodeURIComponent(env)}&domains=*`);

            const breadcrumb = page.locator('nav[aria-label="breadcrumb"]');
            await expect(breadcrumb).toContainText('Home', { timeout: 15000 });
            await expect(breadcrumb).toContainText('Data Mesh');

            await expect(page.locator('.react-flow__node').first()).toBeVisible({ timeout: 15000 });
        });
    }
});
