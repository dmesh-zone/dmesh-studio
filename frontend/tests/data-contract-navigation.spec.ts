import { test, expect } from '@playwright/test';
import { DATA_SOURCES, applyDataSourceOverride, fetchOperationalData } from './testDataSources';

test.describe('Data Contract navigation', () => {
    test('app loads without runtime errors', async ({ page }) => {
        const pageErrors: string[] = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await page.goto('/');
        await expect(page.locator('#root')).not.toBeEmpty({ timeout: 10000 });
        expect(pageErrors, `Uncaught page errors: ${pageErrors.join('; ')}`).toEqual([]);
    });

    for (const source of DATA_SOURCES) {
        test(`clicking Data Contract opens Data Contract view (${source.label})`, async ({ page, request }, testInfo) => {
            test.skip(source.dynamicOnly && testInfo.project.name !== 'playright-run-inc-dynamic', 'Dynamic data test only runs in playright-run-inc-dynamic');

            await applyDataSourceOverride(page, source);
            const { products, contracts } = await fetchOperationalData(request, source);

            const targetProduct = products.find((p) =>
                p.outputPorts?.some((port) => port.contractId && contracts.some((c) => c.id === port.contractId))
            );
            expect(targetProduct, 'Expected at least one DataProduct with a matching DataContract').toBeTruthy();

            const targetPort = targetProduct!.outputPorts!.find(
                (port) => port.contractId && contracts.some((c) => c.id === port.contractId)
            )!;
            const contractId = targetPort.contractId!;
            const targetContract = contracts.find((c) => c.id === contractId);
            const expectedSchemaName = targetContract?.schema?.[0]?.name || targetPort.name;
            const env = targetProduct!.environment || 'Prod';
            const otherProduct = products.find((p) => p.id !== targetProduct!.id && p.name);

            await page.goto(`/mesh?env=${encodeURIComponent(env)}&domains=*`);
            await expect(page.getByText(`⚠️ Test Mode: defaultDataMeshOperationalDataUrl = ${source.overrideUrl}`)).toBeVisible({ timeout: 15000 });

            const productNode = page.locator(`.react-flow__node[data-id="${targetProduct!.id}"]`);
            await expect(productNode).toBeVisible({ timeout: 15000 });
            const portsBtn = productNode.getByText(/\d+\s+Ports?$/i);
            await expect(portsBtn).toBeVisible({ timeout: 15000 });
            await portsBtn.click();

            const dataContractBtn = page.locator('[aria-label="Data Contract"]').first();
            await expect(dataContractBtn).toBeVisible({ timeout: 15000 });
            await dataContractBtn.click();

            await expect(page).toHaveURL(
                new RegExp(`/mesh/domain/${targetProduct!.domain}/dataproduct/${targetProduct!.id}/contract/${contractId}/schema/`)
            );
            await expect(page.getByRole('button', { name: 'Back to Data Product' })).toBeVisible();

            const breadcrumb = page.locator('nav[aria-label="breadcrumb"]');
            await expect(breadcrumb).toContainText('Home');
            await expect(breadcrumb).toContainText('Data Contract');

            if (expectedSchemaName) {
                await expect(page.locator('.react-flow__node', { hasText: expectedSchemaName }).first()).toBeVisible();
            }

            if (otherProduct?.name) {
                await expect(page.locator('.react-flow__node', { hasText: otherProduct.name })).toHaveCount(0);
            }
        });
    }
});
