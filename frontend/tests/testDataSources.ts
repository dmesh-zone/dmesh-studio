import { APIRequestContext, Page, expect } from '@playwright/test';
import YAML from 'yaml';

export interface OutputPort {
    name?: string;
    contractId?: string;
}

export interface ContractSchemaItem {
    name?: string;
}

export interface MeshItem {
    kind?: string;
    id?: string;
    name?: string;
    domain?: string;
    environment?: string;
    outputPorts?: OutputPort[];
    schema?: ContractSchemaItem[];
}

export interface DataSourceConfig {
    label: string;
    overrideUrl: string;
    dynamicOnly: boolean;
}

export const DATA_SOURCES: DataSourceConfig[] = [
    {
        label: 'sample YAML (/sampleData/base/DataMeshOperationalDataPetsMultiEnvExample.yaml)',
        overrideUrl: '/sampleData/base/DataMeshOperationalDataPetsMultiEnvExample.yaml',
        dynamicOnly: false,
    },
    {
        label: 'dynamic (http://localhost:8000/dmesh/discover-multi-environment)',
        overrideUrl: 'http://localhost:8000/dmesh/discover-multi-environment',
        dynamicOnly: true,
    },
];

export async function applyDataSourceOverride(page: Page, source: DataSourceConfig): Promise<void> {
    await page.addInitScript((url) => {
        localStorage.setItem('dmesh-test-operational-data-url', url);
    }, source.overrideUrl);
}

export async function fetchOperationalData(
    request: APIRequestContext,
    source: DataSourceConfig
): Promise<{ products: MeshItem[]; contracts: MeshItem[] }> {
    const dataRes = await request.get(source.overrideUrl);
    expect(dataRes.ok()).toBeTruthy();
    const parsed = YAML.parse(await dataRes.text()) as unknown;

    const products: MeshItem[] = [];
    const contracts: MeshItem[] = [];
    const collectItems = (node: unknown, currentEnv?: string) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
            for (const entry of node) collectItems(entry, currentEnv);
            return;
        }
        const obj = node as Record<string, unknown>;
        if (obj.kind === 'DataProduct' && typeof obj.id === 'string' && typeof obj.domain === 'string') {
            products.push({
                ...(obj as MeshItem),
                environment: (obj.environment as string | undefined) || currentEnv,
            });
            return;
        }
        if (obj.kind === 'DataContract' && typeof obj.id === 'string') {
            contracts.push(obj as MeshItem);
            return;
        }
        for (const [key, val] of Object.entries(obj)) {
            const nextEnv = ['Dev', 'Prod', 'QA', 'Staging', 'UAT'].includes(key) ? key : currentEnv;
            collectItems(val, nextEnv);
        }
    };
    collectItems(parsed);

    return { products, contracts };
}
