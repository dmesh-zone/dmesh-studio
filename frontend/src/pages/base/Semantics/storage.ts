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

import {
    OssieOntology,
    SAMPLE_OSSIE_ONTOLOGY,
    SAMPLE_CONCEPT_POSITIONS,
    createEmptyOssieOntology,
    sanitizeOssieOntology,
} from './types';

export const ACTIVE_MODEL_KEY = 'dmesh-semantics-active-model-name';
export const MODELS_INDEX_KEY = 'dmesh-semantics-models-list';
export const MODEL_STORAGE_PREFIX = 'dmesh-semantics-model:';
export const POSITIONS_STORAGE_PREFIX = 'dmesh-semantics-positions:';
const LEGACY_STORAGE_KEY = 'dmesh-semantics-ossie-ontology';
const LEGACY_POSITIONS_KEY = 'dmesh-semantics-concept-positions';

export interface StoredModelData {
    model: OssieOntology;
    positions: Record<string, { x: number; y: number }>;
}

/**
 * Retrieve list of all saved semantic model names from localStorage.
 */
export function getSavedModelNames(): string[] {
    try {
        const raw = localStorage.getItem(MODELS_INDEX_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return Array.from(new Set(parsed));
            }
        }

        // Migrate legacy single model if present
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyRaw) {
            const legacyModel = JSON.parse(legacyRaw);
            const modelName = legacyModel?.name || 'EcommerceOntology';
            const initialList = [modelName];
            localStorage.setItem(MODELS_INDEX_KEY, JSON.stringify(initialList));
            localStorage.setItem(MODEL_STORAGE_PREFIX + modelName, JSON.stringify(legacyModel));
            const legacyPos = localStorage.getItem(LEGACY_POSITIONS_KEY);
            if (legacyPos) {
                localStorage.setItem(POSITIONS_STORAGE_PREFIX + modelName, legacyPos);
            }
            return initialList;
        }
    } catch (e) {
        console.warn('Error reading saved model names index:', e);
    }

    const defaultList = ['EcommerceOntology'];
    try {
        localStorage.setItem(MODELS_INDEX_KEY, JSON.stringify(defaultList));
        localStorage.setItem(MODEL_STORAGE_PREFIX + 'EcommerceOntology', JSON.stringify(SAMPLE_OSSIE_ONTOLOGY));
        localStorage.setItem(POSITIONS_STORAGE_PREFIX + 'EcommerceOntology', JSON.stringify(SAMPLE_CONCEPT_POSITIONS));
    } catch {
        // ignore
    }
    return defaultList;
}

/**
 * Get active model name from localStorage.
 */
export function getActiveModelName(): string {
    try {
        const active = localStorage.getItem(ACTIVE_MODEL_KEY);
        if (active) {
            const names = getSavedModelNames();
            if (names.includes(active)) {
                return active;
            }
        }
    } catch {
        // ignore
    }
    const names = getSavedModelNames();
    return names[0] || 'EcommerceOntology';
}

/**
 * Set active model name in localStorage.
 */
export function setActiveModelName(name: string): void {
    try {
        localStorage.setItem(ACTIVE_MODEL_KEY, name);
    } catch (e) {
        console.warn('Error saving active model name:', e);
    }
}

export const DMESH_UI_ANNOTATION = 'dmesh:ui';

export function extractPositionsFromModel(model: OssieOntology): Record<string, { x: number; y: number }> {
    const positions: Record<string, { x: number; y: number }> = {};
    for (const c of model.ontology) {
        const ui = c.annotations?.[DMESH_UI_ANNOTATION] as { x?: unknown; y?: unknown } | undefined;
        if (ui && typeof ui.x === 'number' && typeof ui.y === 'number') {
            positions[c.concept] = { x: ui.x, y: ui.y };
        }
    }
    return positions;
}

/**
 * Load a semantic model and its canvas node positions by name.
 */
export function loadSemanticModel(name: string): StoredModelData {
    let model: OssieOntology = SAMPLE_OSSIE_ONTOLOGY;
    let positions: Record<string, { x: number; y: number }> = SAMPLE_CONCEPT_POSITIONS;

    try {
        const rawModel = localStorage.getItem(MODEL_STORAGE_PREFIX + name);
        if (rawModel) {
            const parsed = JSON.parse(rawModel);
            if (parsed && Array.isArray(parsed.ontology)) {
                model = sanitizeOssieOntology(parsed);
            }
        } else if (name === 'EcommerceOntology') {
            model = SAMPLE_OSSIE_ONTOLOGY;
        } else {
            model = createEmptyOssieOntology(name);
        }

        const annotationPositions = extractPositionsFromModel(model);
        if (Object.keys(annotationPositions).length > 0) {
            positions = annotationPositions;
        } else {
            // Backward-compatible fallback for models saved before dmesh:ui annotations
            const rawPositions = localStorage.getItem(POSITIONS_STORAGE_PREFIX + name);
            if (rawPositions) {
                positions = JSON.parse(rawPositions);
            } else if (name === 'EcommerceOntology') {
                positions = SAMPLE_CONCEPT_POSITIONS;
            } else {
                positions = {};
            }
        }
    } catch (e) {
        console.warn(`Error loading model "${name}":`, e);
    }

    return { model, positions };
}

export function attachPositionsToModel(
    model: OssieOntology,
    positions: Record<string, { x: number; y: number }>
): OssieOntology {
    return {
        ...model,
        ontology: (model.ontology || []).map((c) => {
            const pos = positions[c.concept] ?? (c.id ? positions[c.id] : undefined);
            if (!pos) return c;
            return {
                ...c,
                annotations: {
                    ...(c.annotations || {}),
                    [DMESH_UI_ANNOTATION]: { x: Math.round(pos.x), y: Math.round(pos.y) },
                },
            };
        }),
    };
}

/**
 * Save a semantic model and its canvas node positions by name.
 * Concept coordinates are stored as `annotations["dmesh:ui"] = { x, y }`.
 */
export function saveSemanticModel(
    name: string,
    model: OssieOntology,
    positions: Record<string, { x: number; y: number }>
): void {
    try {
        const modelWithPositions = attachPositionsToModel({ ...model, name }, positions);
        const sanitized = sanitizeOssieOntology(modelWithPositions);
        localStorage.setItem(MODEL_STORAGE_PREFIX + name, JSON.stringify(sanitized));
        localStorage.removeItem(POSITIONS_STORAGE_PREFIX + name);

        const names = getSavedModelNames();
        if (!names.includes(name)) {
            const updated = [...names, name];
            localStorage.setItem(MODELS_INDEX_KEY, JSON.stringify(updated));
        }
        localStorage.setItem(ACTIVE_MODEL_KEY, name);
    } catch (e) {
        console.warn(`Error saving model "${name}":`, e);
    }
}

/**
 * Delete a semantic model by name from localStorage.
 */
export function deleteSemanticModel(name: string): string[] {
    try {
        localStorage.removeItem(MODEL_STORAGE_PREFIX + name);
        localStorage.removeItem(POSITIONS_STORAGE_PREFIX + name);

        const names = getSavedModelNames().filter((n) => n !== name);
        const nextList = names.length > 0 ? names : ['EcommerceOntology'];
        localStorage.setItem(MODELS_INDEX_KEY, JSON.stringify(nextList));

        const currentActive = getActiveModelName();
        if (currentActive === name) {
            setActiveModelName(nextList[0]);
        }

        return nextList;
    } catch (e) {
        console.warn(`Error deleting model "${name}":`, e);
        return getSavedModelNames();
    }
}
