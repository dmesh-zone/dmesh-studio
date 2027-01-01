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
    OssieConcept,
    OssieRelationship,
    Multiplicity,
    toSnakeCase,
    SAMPLE_OSSIE_ONTOLOGY,
    SAMPLE_CONCEPT_POSITIONS,
} from './types';

export const DMESH_UI_ANNOTATION = 'dmesh:ui';

export const LINKML_BUILTIN_TYPES = [
    'string',
    'integer',
    'float',
    'double',
    'decimal',
    'boolean',
    'date',
    'datetime',
    'uri',
    'any',
] as const;

export type LinkmlBuiltinType = typeof LINKML_BUILTIN_TYPES[number];

export interface LinkmlSlot {
    range?: string;
    description?: string;
    identifier?: boolean;
    required?: boolean;
    multivalued?: boolean;
    aliases?: string[];
    annotations?: Record<string, unknown>;
}

export interface LinkmlClass {
    description?: string;
    is_a?: string;
    mixins?: string[];
    aliases?: string[];
    class_uri?: string;
    attributes?: Record<string, LinkmlSlot>;
    annotations?: Record<string, unknown>;
}

export interface LinkmlType {
    typeof?: string;
    description?: string;
    uri?: string;
    annotations?: Record<string, unknown>;
}

export interface LinkmlSchema {
    id: string;
    name: string;
    description?: string;
    version?: string;
    prefixes?: Record<string, string>;
    default_range?: string;
    types?: Record<string, LinkmlType>;
    classes: Record<string, LinkmlClass>;
}

const OSSIE_TO_LINKML_TYPE: Record<string, string> = {
    Any: 'any',
    Boolean: 'boolean',
    Date: 'date',
    DateTime: 'datetime',
    Decimal: 'decimal',
    Float: 'float',
    Integer: 'integer',
    String: 'string',
};

const LINKML_TO_OSSIE_TYPE: Record<string, string> = {
    any: 'Any',
    boolean: 'Boolean',
    date: 'Date',
    datetime: 'DateTime',
    decimal: 'Decimal',
    double: 'Decimal',
    float: 'Float',
    integer: 'Integer',
    string: 'String',
    uri: 'String',
};

export function isLinkmlSchema(obj: unknown): obj is LinkmlSchema {
    if (!obj || typeof obj !== 'object') return false;
    const o = obj as Record<string, unknown>;
    return (
        typeof o.classes === 'object' &&
        o.classes !== null &&
        !Array.isArray(o.classes) &&
        !Array.isArray(o.ontology)
    );
}

export function isOssieOntology(obj: unknown): obj is OssieOntology {
    if (!obj || typeof obj !== 'object') return false;
    return Array.isArray((obj as Record<string, unknown>).ontology);
}

export function createEmptyLinkmlSchema(name = 'enterprise_ontology'): LinkmlSchema {
    const slug = toSnakeCase(name) || 'enterprise_ontology';
    return {
        id: `https://w3id.org/dmesh/${slug}`,
        name,
        version: '0.1.0',
        description: 'Enterprise ontology stored in LinkML format',
        prefixes: {
            linkml: 'https://w3id.org/linkml/',
            dmesh: 'https://w3id.org/dmesh/',
            skos: 'http://www.w3.org/2004/02/skos/core#',
        },
        default_range: 'string',
        classes: {},
    };
}

export function sanitizeLinkmlSchema(schema: LinkmlSchema): LinkmlSchema {
    const name = schema.name || 'enterprise_ontology';
    const slug = toSnakeCase(name) || 'enterprise_ontology';
    const clean: LinkmlSchema = {
        id: schema.id || `https://w3id.org/dmesh/${slug}`,
        name,
        ...(schema.version ? { version: schema.version } : {}),
        ...(schema.description ? { description: schema.description } : {}),
        prefixes: {
            linkml: 'https://w3id.org/linkml/',
            dmesh: 'https://w3id.org/dmesh/',
            skos: 'http://www.w3.org/2004/02/skos/core#',
            ...(schema.prefixes || {}),
        },
        default_range: schema.default_range || 'string',
        classes: {},
    };

    if (schema.types && Object.keys(schema.types).length > 0) {
        clean.types = { ...schema.types };
    }

    for (const [className, cls] of Object.entries(schema.classes || {})) {
        if (!cls || typeof cls !== 'object') continue;
        const cleanCls: LinkmlClass = {};
        if (cls.description) cleanCls.description = cls.description;
        if (cls.is_a) cleanCls.is_a = cls.is_a;
        if (cls.mixins && cls.mixins.length > 0) cleanCls.mixins = Array.from(new Set(cls.mixins));
        if (cls.aliases && cls.aliases.length > 0) cleanCls.aliases = Array.from(new Set(cls.aliases));
        if (cls.class_uri) cleanCls.class_uri = cls.class_uri;
        if (cls.annotations && Object.keys(cls.annotations).length > 0) {
            cleanCls.annotations = { ...cls.annotations };
        }
        if (cls.attributes && Object.keys(cls.attributes).length > 0) {
            cleanCls.attributes = {};
            for (const [attrName, attr] of Object.entries(cls.attributes)) {
                if (!attr || typeof attr !== 'object') continue;
                const cleanAttr: LinkmlSlot = {};
                if (attr.range) cleanAttr.range = attr.range;
                if (attr.description) cleanAttr.description = attr.description;
                if (attr.identifier) cleanAttr.identifier = true;
                if (attr.required) cleanAttr.required = true;
                if (attr.multivalued) cleanAttr.multivalued = true;
                if (attr.aliases && attr.aliases.length > 0) cleanAttr.aliases = Array.from(new Set(attr.aliases));
                if (attr.annotations && Object.keys(attr.annotations).length > 0) {
                    cleanAttr.annotations = { ...attr.annotations };
                }
                cleanCls.attributes[attrName] = cleanAttr;
            }
        }
        clean.classes[className] = cleanCls;
    }

    return clean;
}

export function extractPositionsFromLinkml(schema: LinkmlSchema): Record<string, { x: number; y: number }> {
    const positions: Record<string, { x: number; y: number }> = {};
    for (const [className, cls] of Object.entries(schema.classes || {})) {
        const ui = cls.annotations?.[DMESH_UI_ANNOTATION] as { x?: unknown; y?: unknown } | undefined;
        if (ui && typeof ui.x === 'number' && typeof ui.y === 'number') {
            positions[className] = { x: ui.x, y: ui.y };
        }
    }
    return positions;
}

export function attachPositionsToLinkml(
    schema: LinkmlSchema,
    positions: Record<string, { x: number; y: number }>
): LinkmlSchema {
    const updatedClasses: Record<string, LinkmlClass> = {};
    for (const [className, cls] of Object.entries(schema.classes || {})) {
        const pos = positions[className] ?? positions[toSnakeCase(className)];
        if (!pos) {
            updatedClasses[className] = cls;
            continue;
        }
        updatedClasses[className] = {
            ...cls,
            annotations: {
                ...(cls.annotations || {}),
                [DMESH_UI_ANNOTATION]: { x: Math.round(pos.x), y: Math.round(pos.y) },
            },
        };
    }
    return { ...schema, classes: updatedClasses };
}

/**
 * Convert an Apache Ossie Ontology into the canonical LinkML schema.
 */
export function ossieToLinkml(
    ossie: OssieOntology,
    positions?: Record<string, { x: number; y: number }>
): LinkmlSchema {
    const name = ossie.name || 'enterprise_ontology';
    const slug = toSnakeCase(name) || 'enterprise_ontology';
    const schema: LinkmlSchema = {
        id: `https://w3id.org/dmesh/${slug}`,
        name,
        version: ossie.version || '0.3.0.dev0',
        ...(ossie.description ? { description: ossie.description } : {}),
        prefixes: {
            linkml: 'https://w3id.org/linkml/',
            dmesh: 'https://w3id.org/dmesh/',
            skos: 'http://www.w3.org/2004/02/skos/core#',
            ...(ossie.prefixes || {}),
        },
        default_range: 'string',
        types: {},
        classes: {},
    };

    for (const c of ossie.ontology || []) {
        if (c.type === 'ValueType') {
            const base = c.extends?.[0];
            const mappedBase = base ? (OSSIE_TO_LINKML_TYPE[base] || base.toLowerCase()) : 'string';
            schema.types![c.concept] = {
                typeof: mappedBase,
                ...(c.description ? { description: c.description } : {}),
                ...(c.iri ? { uri: c.iri } : {}),
                ...(c.annotations && Object.keys(c.annotations).length > 0 ? { annotations: { ...c.annotations } } : {}),
            };
            continue;
        }

        const cls: LinkmlClass = {};
        if (c.description) cls.description = c.description;
        if (c.iri) cls.class_uri = c.iri;

        // Primary parent -> is_a, additional parents -> mixins
        if (c.extends && c.extends.length > 0) {
            cls.is_a = c.extends[0];
            if (c.extends.length > 1) {
                cls.mixins = c.extends.slice(1);
            }
        }

        if (c.ai_context && typeof c.ai_context === 'object' && Array.isArray(c.ai_context.synonyms) && c.ai_context.synonyms.length > 0) {
            cls.aliases = [...c.ai_context.synonyms];
        }

        const annotations: Record<string, unknown> = { ...(c.annotations || {}) };
        if (positions) {
            const pos = positions[c.concept] ?? (c.id ? positions[c.id] : undefined);
            if (pos) {
                annotations[DMESH_UI_ANNOTATION] = { x: Math.round(pos.x), y: Math.round(pos.y) };
            }
        }
        if (c.ai_context && typeof c.ai_context === 'object' && c.ai_context.instructions) {
            annotations['dmesh:ai_instructions'] = c.ai_context.instructions;
        } else if (typeof c.ai_context === 'string' && c.ai_context.trim()) {
            annotations['dmesh:ai_instructions'] = c.ai_context.trim();
        }
        if (c.ai_context && typeof c.ai_context === 'object' && Array.isArray(c.ai_context.examples) && c.ai_context.examples.length > 0) {
            annotations['dmesh:ai_examples'] = [...c.ai_context.examples];
        }
        if (c.requires && c.requires.length > 0) {
            annotations['dmesh:requires'] = [...c.requires];
        }
        if (Object.keys(annotations).length > 0) {
            cls.annotations = annotations;
        }

        const idSet = new Set(c.identify_by || []);
        if (c.relationships && c.relationships.length > 0) {
            cls.attributes = {};
            for (const rel of c.relationships) {
                const target = rel.roles?.[0]?.concept;
                const mappedRange = target ? (OSSIE_TO_LINKML_TYPE[target] || target) : 'string';
                const attr: LinkmlSlot = { range: mappedRange };
                if (rel.description) attr.description = rel.description;
                if (idSet.has(rel.name)) {
                    attr.identifier = true;
                    attr.required = true;
                }
                if (rel.multiplicity === 'OneToOne') {
                    attr.multivalued = false;
                }
                const relAnnotations: Record<string, unknown> = {};
                if (rel.multiplicity) relAnnotations['dmesh:multiplicity'] = rel.multiplicity;
                if (rel.verbalizes && rel.verbalizes.length > 0) relAnnotations['dmesh:verbalizes'] = [...rel.verbalizes];
                if (rel.requires && rel.requires.length > 0) relAnnotations['dmesh:requires'] = [...rel.requires];
                if (Object.keys(relAnnotations).length > 0) attr.annotations = relAnnotations;
                cls.attributes[rel.name] = attr;
            }
        }

        schema.classes[c.concept] = cls;
    }

    if (schema.types && Object.keys(schema.types).length === 0) {
        delete schema.types;
    }

    return sanitizeLinkmlSchema(schema);
}

/**
 * Convert a LinkML schema back into the OssieOntology view model used by the React Flow canvas.
 */
export function linkmlToOssie(schema: LinkmlSchema): {
    model: OssieOntology;
    positions: Record<string, { x: number; y: number }>;
} {
    const concepts: OssieConcept[] = [];
    const positions = extractPositionsFromLinkml(schema);

    for (const [className, cls] of Object.entries(schema.classes || {})) {
        const extendsList: string[] = [];
        if (cls.is_a) extendsList.push(cls.is_a);
        if (cls.mixins && cls.mixins.length > 0) {
            for (const m of cls.mixins) {
                if (!extendsList.includes(m)) extendsList.push(m);
            }
        }

        const identifyBy: string[] = [];
        const relationships: OssieRelationship[] = [];

        for (const [attrName, attr] of Object.entries(cls.attributes || {})) {
            if (attr.identifier) identifyBy.push(attrName);
            const rawRange = attr.range || schema.default_range || 'string';
            const mappedConcept = LINKML_TO_OSSIE_TYPE[rawRange] || rawRange;
            const multFromAnnotation = attr.annotations?.['dmesh:multiplicity'] as Multiplicity | undefined;
            const multiplicity: Multiplicity = multFromAnnotation || (attr.multivalued ? 'ManyToOne' : 'ManyToOne');
            const verbFromAnnotation = attr.annotations?.['dmesh:verbalizes'] as string[] | undefined;
            const reqFromAnnotation = attr.annotations?.['dmesh:requires'] as string[] | undefined;
            relationships.push({
                name: attrName,
                ...(attr.description ? { description: attr.description } : {}),
                roles: [{ concept: mappedConcept }],
                multiplicity,
                ...(reqFromAnnotation && reqFromAnnotation.length > 0 ? { requires: reqFromAnnotation } : {}),
                verbalizes: verbFromAnnotation && verbFromAnnotation.length > 0
                    ? verbFromAnnotation
                    : [`{${className}} ${attrName.replace(/_/g, ' ')} {${mappedConcept}}`],
            });
        }

        const instructions = cls.annotations?.['dmesh:ai_instructions'] as string | undefined;
        const synonyms = cls.aliases && cls.aliases.length > 0 ? [...cls.aliases] : undefined;
        const examples = cls.annotations?.['dmesh:ai_examples'] as string[] | undefined;
        const reqs = cls.annotations?.['dmesh:requires'] as string[] | undefined;

        const concept: OssieConcept = {
            id: toSnakeCase(className),
            concept: className,
            type: 'EntityType',
            ...(cls.description ? { description: cls.description } : {}),
            ...(cls.class_uri ? { iri: cls.class_uri } : {}),
            ...(extendsList.length > 0 ? { extends: extendsList } : {}),
            ...(identifyBy.length > 0 ? { identify_by: identifyBy } : {}),
            ...(reqs && reqs.length > 0 ? { requires: reqs } : {}),
            ...(instructions || synonyms || (examples && examples.length > 0)
                ? {
                    ai_context: {
                        ...(instructions ? { instructions } : {}),
                        ...(synonyms ? { synonyms } : {}),
                        ...(examples && examples.length > 0 ? { examples } : {}),
                    },
                }
                : {}),
            ...(relationships.length > 0 ? { relationships } : {}),
            ...(cls.annotations && Object.keys(cls.annotations).length > 0 ? { annotations: { ...cls.annotations } } : {}),
        };
        concepts.push(concept);
    }

    for (const [typeName, t] of Object.entries(schema.types || {})) {
        const base = t.typeof ? (LINKML_TO_OSSIE_TYPE[t.typeof] || t.typeof) : 'String';
        concepts.push({
            id: toSnakeCase(typeName),
            concept: typeName,
            type: 'ValueType',
            extends: [base],
            ...(t.description ? { description: t.description } : {}),
            ...(t.uri ? { iri: t.uri } : {}),
            ...(t.annotations && Object.keys(t.annotations).length > 0 ? { annotations: { ...t.annotations } } : {}),
        });
    }

    const model: OssieOntology = {
        version: '0.3.0.dev0',
        name: schema.name || 'enterprise_ontology',
        ...(schema.description ? { description: schema.description } : {}),
        ...(schema.prefixes && Object.keys(schema.prefixes).length > 0 ? { prefixes: { ...schema.prefixes } } : {}),
        ontology: concepts,
    };

    return { model, positions };
}

export const SAMPLE_LINKML_SCHEMA: LinkmlSchema = ossieToLinkml(
    SAMPLE_OSSIE_ONTOLOGY,
    SAMPLE_CONCEPT_POSITIONS
);
