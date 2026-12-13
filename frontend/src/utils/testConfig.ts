/*
 * Copyright 2026 Joao Vicente
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

export const TEST_DATA_URL_STORAGE_KEY = 'dmesh-test-operational-data-url';

export function isTestConfigMode(): boolean {
    if (typeof window === 'undefined') return false;
    return window.location.hash.startsWith('#test');
}

export function getTestDataUrlOverride(): string | null {
    if (typeof window === 'undefined') return null;
    try {
        // Support #test?defaultDataMeshOperationalDataUrl=...
        const hash = window.location.hash;
        if (hash.startsWith('#test')) {
            const qIndex = hash.indexOf('?');
            if (qIndex !== -1) {
                const params = new URLSearchParams(hash.slice(qIndex + 1));
                const fromHash = params.get('defaultDataMeshOperationalDataUrl');
                if (fromHash && fromHash.trim()) {
                    return fromHash.trim();
                }
            }
        }
        const stored = localStorage.getItem(TEST_DATA_URL_STORAGE_KEY);
        return stored && stored.trim() ? stored.trim() : null;
    } catch {
        return null;
    }
}

export function setTestDataUrlOverride(url: string | null): void {
    if (typeof window === 'undefined') return;
    try {
        if (url && url.trim()) {
            localStorage.setItem(TEST_DATA_URL_STORAGE_KEY, url.trim());
        } else {
            localStorage.removeItem(TEST_DATA_URL_STORAGE_KEY);
        }
    } catch {
        // ignore
    }
}
