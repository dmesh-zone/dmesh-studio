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
import {
    LinkmlSchema,
    SAMPLE_LINKML_SCHEMA,
    DMESH_UI_ANNOTATION,
    isLinkmlSchema,
    isOssieOntology,
    ossieToLinkml,
    linkmlToOssie,
    createEmptyLinkmlSchema,
    sanitizeLinkmlSchema,
    attachPositionsToLinkml,
} from './linkml';

export { DMESH_UI_ANNOTATION };

export const ACTIVE_MODEL_KEY = 'dmesh-semantics-active-model-name';
export const MODELS_INDEX_KEY = 'dmesh-semantics-models-list';
export const LINKML_STORAGE_PREFIX = 'dmesh-semantics-linkml-model:';
export const MODEL_STORAGE_PREFIX = 'dmesh-semantics-model:';
export const POSITIONS_STORAGE_PREFIX = 'dmesh-semantics-positions:';
const LEGACY_STORAGE_KEY = 'dmesh-semantics-ossie-ontology';
const LEGACY_POSITIONS_KEY = 'dmesh-semantics-concept-positions';

export interface StoredModelData {
    model: OssieOntology;
    positions: Record<string, { x: number; y: number }>;
    linkml: LinkmlSchema;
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

        // Migrate legacy single Ossie model if present
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyRaw) {
            const legacyModel = JSON.parse(legacyRaw);
            const modelName = legacyModel?.name || 'EcommerceOntology';
            const legacyPosRaw = localStorage.getItem(LEGACY_POSITIONS_KEY);
            const legacyPos = legacyPosRaw ? JSON.parse(legacyPosRaw) : undefined;
            const linkml = isLinkmlSchema(legacyModel)
                ? sanitizeLinkmlSchema(legacyModel)
                : ossieToLinkml(sanitizeOssieOntology(legacyModel), legacyPos);
            const initialList = [modelName];
            localStorage.setItem(MODELS_INDEX_KEY, JSON.stringify(initialList));
            localStorage.setItem(LINKML_STORAGE_PREFIX + modelName, JSON.stringify(linkml));
            return initialList;
        }
    } catch (e) {
        console.warn('Error reading saved model names index:', e);
    }

    const defaultList = ['EcommerceOntology'];
    try {
        localStorage.setItem(MODELS_INDEX_KEY, JSON.stringify(defaultList));
        localStorage.setItem(LINKML_STORAGE_PREFIX + 'EcommerceOntology', JSON.stringify(SAMPLE_LINKML_SCHEMA));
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
 * Load a semantic model (canonical LinkML) and project it to the canvas view model.
 * Automatically migrates legacy Ossie localStorage models into LinkML.
 */
export function loadSemanticModel(name: string): StoredModelData {
    try {
        // 1. Canonical LinkML storage
        const rawLinkml = localStorage.getItem(LINKML_STORAGE_PREFIX + name);
        if (rawLinkml) {
            const parsed = JSON.parse(rawLinkml);
            if (isLinkmlSchema(parsed)) {
                const linkml = sanitizeLinkmlSchema(parsed);
                const { model, positions } = linkmlToOssie(linkml);
                return { model, positions, linkml };
            }
        }

        // 2. Auto-migrate existing Ossie model from localStorage
        const rawOssie = localStorage.getItem(MODEL_STORAGE_PREFIX + name);
        if (rawOssie) {
            const parsed = JSON.parse(rawOssie);
            let linkml: LinkmlSchema;
            if (isLinkmlSchema(parsed)) {
                linkml = sanitizeLinkmlSchema(parsed);
            } else if (isOssieOntology(parsed)) {
                const sanitized = sanitizeOssieOntology(parsed);
                const extractedPos = extractPositionsFromModel(sanitized);
                const rawPos = localStorage.getItem(POSITIONS_STORAGE_PREFIX + name);
                const legacyPos = rawPos ? JSON.parse(rawPos) : {};
                const mergedPos = Object.keys(extractedPos).length > 0 ? extractedPos : legacyPos;
                linkml = ossieToLinkml(sanitized, mergedPos);
            } else {
                linkml = createEmptyLinkmlSchema(name);
            }
            localStorage.setItem(LINKML_STORAGE_PREFIX + name, JSON.stringify(linkml));
            const { model, positions } = linkmlToOssie(linkml);
            return { model, positions, linkml };
        }

        // 3. Default seed or empty model
        if (name === 'EcommerceOntology') {
            const linkml = SAMPLE_LINKML_SCHEMA;
            return {
                model: SAMPLE_OSSIE_ONTOLOGY,
                positions: SAMPLE_CONCEPT_POSITIONS,
                linkml,
            };
        }
    } catch (e) {
        console.warn(`Error loading model "${name}":`, e);
    }

    const emptyLinkml = createEmptyLinkmlSchema(name);
    return {
        model: createEmptyOssieOntology(name),
        positions: {},
        linkml: emptyLinkml,
    };
}

/**
 * Save a semantic model and its canvas coordinates in canonical LinkML format.
 * Coordinates are stored as `annotations["dmesh:ui"] = { x, y }` on each class.
 */
export function saveSemanticModel(
    name: string,
    model: OssieOntology,
    positions: Record<string, { x: number; y: number }>
): void {
    try {
        const modelWithPositions = attachPositionsToModel({ ...model, name }, positions);
        const sanitized = sanitizeOssieOntology(modelWithPositions);
        const linkml = attachPositionsToLinkml(ossieToLinkml(sanitized, positions), positions);
        localStorage.setItem(LINKML_STORAGE_PREFIX + name, JSON.stringify(linkml));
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
        localStorage.removeItem(LINKML_STORAGE_PREFIX + name);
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
