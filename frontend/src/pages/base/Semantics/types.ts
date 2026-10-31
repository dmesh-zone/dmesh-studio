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

export type ConceptType = 'EntityType' | 'ValueType';
export type Multiplicity = 'ManyToOne' | 'OneToOne';

export const BUILT_IN_CONCEPTS = [
    'Any',
    'Boolean',
    'Date',
    'DateTime',
    'Decimal',
    'Float',
    'Integer',
    'String',
] as const;

export type BuiltInConcept = typeof BUILT_IN_CONCEPTS[number];

export interface OssieRole {
    concept: string;
    name?: string;
}

export interface OssieRelationship {
    name: string;
    description?: string;
    roles?: OssieRole[];
    multiplicity?: Multiplicity;
    derived_by?: string[];
    requires?: string[];
    verbalizes: string[];
    iri?: string;
}

export interface OssieConcept {
    concept: string;
    type: ConceptType;
    description?: string;
    extends?: string[];
    derived_by?: string[];
    identify_by?: string[];
    requires?: string[];
    relationships?: OssieRelationship[];
    iri?: string;
}

export interface OssieOntology {
    version: string;
    name: string;
    description?: string;
    ai_context?: unknown;
    requires?: string[];
    ontology: OssieConcept[];
    prefixes?: Record<string, string>;
}

export const createEmptyOssieOntology = (name = 'enterprise_ontology'): OssieOntology => ({
    version: '0.2.0.dev0',
    name,
    description: 'Enterprise conceptual ontology specification adhering to Apache Ossie',
    ontology: [],
});

export const SAMPLE_CONCEPT_POSITIONS: Record<string, { x: number; y: number }> = {
    Product: { x: 280, y: 195 },
    Article: { x: 420, y: 120 },
    'B2C Customer': { x: 105, y: 545 },
    'Shipping Address': { x: 340, y: 535 },
    Order: { x: 530, y: 535 },
    'Postal Address': { x: 770, y: 535 },
    'Line Item': { x: 640, y: 395 },
    'Billing Address': { x: 630, y: 665 },
    Shipment: { x: 285, y: 865 },
    'B2B Customer': { x: 515, y: 880 },
};

export const SAMPLE_OSSIE_ONTOLOGY: OssieOntology = {
    version: '0.2.0.dev0',
    name: 'EcommerceOntology',
    description: 'Enterprise conceptual ontology model adhering to Apache Ossie ontology specification',
    ontology: [
        {
            concept: 'Product',
            type: 'EntityType',
            description: 'Catalog products and merchandised goods',
            relationships: [
                {
                    name: 'has_variant',
                    roles: [{ concept: 'Article' }],
                    verbalizes: ['{Product} has variant {Article}'],
                },
            ],
        },
        {
            concept: 'Article',
            type: 'EntityType',
            description: 'Specific stock keeping variant article of a product',
        },
        {
            concept: 'Order',
            type: 'EntityType',
            description: 'Customer order transaction, status, and settlement totals',
            relationships: [
                {
                    name: 'references',
                    roles: [{ concept: 'Article' }],
                    verbalizes: ['{Order} references {Article}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'contains',
                    roles: [{ concept: 'Line Item' }],
                    verbalizes: ['{Order} contains {Line Item}'],
                },
                {
                    name: 'ships_to',
                    roles: [{ concept: 'Shipping Address' }],
                    verbalizes: ['{Order} ships to {Shipping Address}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'bills_to',
                    roles: [{ concept: 'Billing Address' }],
                    verbalizes: ['{Order} bills to {Billing Address}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'is_a',
                    roles: [{ concept: 'Postal Address' }],
                    verbalizes: ['{Order} is a {Postal Address}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            concept: 'Line Item',
            type: 'EntityType',
            description: 'Itemized purchase entry in an order',
        },
        {
            concept: 'Shipping Address',
            type: 'EntityType',
            description: 'Delivery destination instructions and physical access criteria',
        },
        {
            concept: 'Postal Address',
            type: 'EntityType',
            description: 'Standardized physical geographic street and postal address',
        },
        {
            concept: 'Billing Address',
            type: 'EntityType',
            description: 'Tax invoicing destination and registered legal business entity address',
            relationships: [
                {
                    name: 'is_a',
                    roles: [{ concept: 'Postal Address' }],
                    verbalizes: ['{Billing Address} is a {Postal Address}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            concept: 'B2C Customer',
            type: 'EntityType',
            description: 'Consumer retail individual customer account and profile',
            relationships: [
                {
                    name: 'saves',
                    roles: [{ concept: 'Shipping Address' }],
                    verbalizes: ['{B2C Customer} saves {Shipping Address}'],
                },
                {
                    name: 'places',
                    roles: [{ concept: 'Order' }],
                    verbalizes: ['{B2C Customer} places {Order}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            concept: 'Shipment',
            type: 'EntityType',
            description: 'Warehouse logistics fulfillment, tracking, and carrier deliveries',
            relationships: [
                {
                    name: 'delivers_to',
                    roles: [{ concept: 'Shipping Address' }],
                    verbalizes: ['{Shipment} delivers to {Shipping Address}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'fulfilled_by',
                    roles: [{ concept: 'Order' }],
                    verbalizes: ['{Shipment} fulfilled by {Order}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            concept: 'B2B Customer',
            type: 'EntityType',
            description: 'Corporate business customer profile, D-U-N-S, and commercial credit terms',
            relationships: [
                {
                    name: 'places',
                    roles: [{ concept: 'Order' }],
                    verbalizes: ['{B2B Customer} places {Order}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'invoiced_at',
                    roles: [{ concept: 'Billing Address' }],
                    verbalizes: ['{B2B Customer} invoiced at {Billing Address}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'subsidiary_of',
                    roles: [{ concept: 'B2B Customer' }],
                    verbalizes: ['{B2B Customer} is subsidiary of {B2B Customer}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
    ],
};

export function sanitizeOssieOntology(ontology: OssieOntology): OssieOntology {
    const clean: OssieOntology = {
        version: ontology.version || '0.2.0.dev0',
        name: ontology.name || 'enterprise_ontology',
        ontology: (ontology.ontology || []).map((c) => {
            const comp: OssieConcept = {
                concept: c.concept,
                type: c.type || 'EntityType',
            };
            if (c.description) comp.description = c.description;
            if (c.extends && c.extends.length > 0) comp.extends = c.extends;
            if (c.identify_by && c.identify_by.length > 0) comp.identify_by = c.identify_by;
            if (c.derived_by && c.derived_by.length > 0) comp.derived_by = c.derived_by;
            if (c.requires && c.requires.length > 0) comp.requires = c.requires;
            if (c.iri) comp.iri = c.iri;
            if (c.relationships && c.relationships.length > 0) {
                comp.relationships = c.relationships.map((r) => {
                    const rel: OssieRelationship = {
                        name: r.name,
                        verbalizes: r.verbalizes && r.verbalizes.length > 0
                            ? r.verbalizes
                            : [`{${c.concept}} ${r.name.replace(/_/g, ' ')} {${r.roles?.[0]?.concept || c.concept}}`],
                    };
                    if (r.description) rel.description = r.description;
                    if (r.roles && r.roles.length > 0) {
                        rel.roles = r.roles.map((role) => ({
                            concept: role.concept,
                            ...(role.name ? { name: role.name } : {}),
                        }));
                    }
                    if (r.multiplicity) rel.multiplicity = r.multiplicity;
                    if (r.derived_by && r.derived_by.length > 0) rel.derived_by = r.derived_by;
                    if (r.requires && r.requires.length > 0) rel.requires = r.requires;
                    if (r.iri) rel.iri = r.iri;
                    return rel;
                });
            }
            return comp;
        }),
    };
    if (ontology.description) clean.description = ontology.description;
    if (ontology.prefixes && Object.keys(ontology.prefixes).length > 0) clean.prefixes = ontology.prefixes;
    if (ontology.requires && ontology.requires.length > 0) clean.requires = ontology.requires;
    if (ontology.ai_context) clean.ai_context = ontology.ai_context;
    return clean;
}
