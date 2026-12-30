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

export function filterContractSchema<T extends { name?: string; physicalName?: string; columns?: any[]; properties?: any[] }>(
    schema: T[],
    query: string
): T[] {
    const q = query.trim().toLowerCase();
    if (!q) return schema;
    return schema.filter((table) => {
        const tableName = (table.physicalName || table.name || '').toLowerCase();
        if (tableName.includes(q)) return true;
        const cols = table.columns || table.properties || [];
        return cols.some((col: any) => {
            const colName = (col.physicalName || col.name || '').toLowerCase();
            return colName.includes(q);
        });
    });
}
