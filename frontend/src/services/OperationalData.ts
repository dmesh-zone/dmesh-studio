import YAML from 'yaml';
import { getTestDataUrlOverride } from '../utils/testConfig';

// Helper to normalize path
const normalizePath = (path) => {
    if (!path) return path;
    const base = import.meta.env.BASE_URL || '/';

    // If it's the absolute localhost backend, normalize it to the proxy path
    // ONLY in development mode where the Vite proxy is active.
    if (import.meta.env.DEV && path.startsWith('http://localhost:8000/dmesh')) {
        const relativePath = path.replace('http://localhost:8000/', '');
        return `${base}${relativePath}`.replace(/\/\//g, '/');
    }

    if (path.startsWith('http')) return path;

    // If it already starts with base, don't normalize again
    if (path.startsWith(base)) return path;

    // Prefix relative paths starting with / with base
    if (path.startsWith('/')) {
        return `${base}${path.slice(1)}`.replace(/\/\//g, '/');
    }
    return path;
};

class OperationalData {
    static _configCache: any = null;
    static _dataMeshOpsCache: any = null;
    static _mockOpsState: any = null;

    static async getConfig() {
        if (this._configCache) return this._configCache;

        try {
            const configRes = await fetch(normalizePath(`/config/base/config.yaml?t=${Date.now()}`));
            if (!configRes.ok) throw new Error('Failed to load config/base/config.yaml');
            const configText = await configRes.text();
            let configData = YAML.parse(configText) || {};

            // Load customConfig if exists
            try {
                const customRes = await fetch(normalizePath(`/config/custom/config.yaml?t=${Date.now()}`));
                if (customRes.ok) {
                    const customText = await customRes.text();
                    const customData = YAML.parse(customText);
                    if (customData && typeof customData === 'object') {
                        configData = { ...configData, ...customData };
                    }
                }
            } catch (e) {
                console.log('No custom config found or error parsing it', e);
            }

            this._configCache = configData;
            return configData;
        } catch (err) {
            console.error('OperationalData.getConfig error:', err);
            throw err;
        }
    }

    static async getDataMeshOperations() {
        if (this._dataMeshOpsCache) return this._dataMeshOpsCache;
        const configData = await this.getConfig();
        const url = normalizePath(getTestDataUrlOverride() || configData.defaultDataMeshOperationalDataUrl);
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed to load dataMeshOperations from ${url}`);
        const text = await res.text();
        const data = YAML.parse(text);
        
        this._dataMeshOpsCache = Array.isArray(data) ? data : [data];
        return this._dataMeshOpsCache;
    }

    static async DataProducts(tierFilter = null) {
        const configData = await this.getConfig();
        const envsData = await this.getDataMeshOperations();
        
        const isMultiEnv = envsData.some(item => item.env !== undefined);
        let envList = configData['multi-environment'];

        if (!envList || !Array.isArray(envList)) {
            if (isMultiEnv) {
                // Infer environments in the order they appear in the data
                envList = Array.from(new Set(envsData.map(e => e.env).filter(Boolean)));
            } else {
                envList = ['Dev', 'QA', 'Prod'];
            }
        }

        const productsMap = new Map();
        const domainsSet = new Set();
        const typesSet = new Set();

        envsData.forEach(envObj => {
            const envName = envObj.env;
            const items = envObj.data || [];

            items.forEach(item => {
                if (item.kind === 'DataProduct') {
                    const type = item.type || 'dataSource';
                    
                    // Filter early if tierFilter is provided
                    if (tierFilter) {
                        if (Array.isArray(tierFilter)) {
                            if (!tierFilter.includes(type)) return;
                        } else if (typeof tierFilter === 'function') {
                            if (!tierFilter(type)) return;
                        } else if (type !== tierFilter) {
                            return;
                        }
                    }

                    const id = item.id;
                    const domain = item.domain || 'unknown';
                    const name = item.name || '';
                    const purpose = item.description?.purpose || '';

                    domainsSet.add(domain);
                    typesSet.add(type);

                    const key = id;
                    if (!productsMap.has(key)) {
                        productsMap.set(key, {
                            id,
                            domain,
                            name,
                            purpose,
                            type,
                            envs: new Map()
                        });
                    }
                    productsMap.get(key).envs.set(envName, item);
                }
            });
        });

        // Calculate highest environment for each product
        const processedProducts = Array.from(productsMap.values()).map(prod => {
            let highestEnv = 'None';
            for (let i = envList.length - 1; i >= 0; i--) {
                const envName = envList[i];
                const match = Array.from(prod.envs.keys()).find(e => String(e).toLowerCase() === String(envName).toLowerCase());
                if (match) {
                    highestEnv = envName;
                    break;
                }
            }
            
            // Extract the raw item from the highest environment, or first available
            const matchKey = Array.from(prod.envs.keys()).find(e => String(e).toLowerCase() === String(highestEnv).toLowerCase());
            const rawItem = matchKey ? prod.envs.get(matchKey) : Array.from(prod.envs.values())[0];

            return {
                ...prod,
                highestEnv,
                raw: rawItem,
                envs: new Set(prod.envs.keys()) // Revert envs back to a Set of names to avoid breaking existing usages
            };
        });

        return {
            config: configData,
            environments: envList,
            domains: Array.from(domainsSet).sort(),
            types: Array.from(typesSet).sort(),
            products: processedProducts
        };
    }
}

OperationalData._configCache = null;
OperationalData._dataMeshOpsCache = null;

export default OperationalData;
