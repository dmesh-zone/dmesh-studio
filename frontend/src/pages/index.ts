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

const basePages = import.meta.glob<{ default: any }>('./base/*/index.tsx', { eager: true });
const customPages = import.meta.glob<{ default: any }>('./custom/*/index.tsx', { eager: true });

const pages: Record<string, any> = {};

// Load base pages
for (const path in basePages) {
    const match = path.match(/\.\/base\/(.+)\/index\.tsx$/);
    if (match) {
        const name = match[1];
        pages[name] = basePages[path].default;
        pages[name.toLowerCase()] = basePages[path].default;
    }
}

// Load custom pages (overrides base if same name)
for (const path in customPages) {
    const match = path.match(/\.\/custom\/(.+)\/index\.tsx$/);
    if (match) {
        const name = match[1];
        pages[name] = customPages[path].default;
        pages[name.toLowerCase()] = customPages[path].default;
    }
}

export default pages;

