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

import YAML from 'yaml';

self.onmessage = (e: MessageEvent<{ text: string; isJson?: boolean }>) => {
    const { text, isJson } = e.data;
    try {
        const trimmed = text.trimStart();
        const looksLikeJson = isJson || trimmed.startsWith('{') || trimmed.startsWith('[');
        const data = looksLikeJson ? JSON.parse(text) : YAML.parse(text);
        self.postMessage({ ok: true, data });
    } catch (err) {
        self.postMessage({
            ok: false,
            error: err instanceof Error ? err.message : String(err),
        });
    }
};
