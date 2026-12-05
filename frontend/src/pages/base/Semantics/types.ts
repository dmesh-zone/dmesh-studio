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

export interface OssieAIContextObject {
    instructions?: string;
    synonyms?: string[];
    examples?: string[];
}

export type OssieAIContext = string | OssieAIContextObject;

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
    id?: string;
    concept: string;
    type: ConceptType;
    description?: string;
    ai_context?: OssieAIContext;
    extends?: string[];
    derived_by?: string[];
    identify_by?: string[];
    requires?: string[];
    relationships?: OssieRelationship[];
    iri?: string;
    annotations?: Record<string, unknown>;
}

/**
 * Converts a concept business name into a snake_case id.
 * e.g. "Order Item" -> "order_item", "LineItem" -> "line_item", "Product" -> "product"
 */
export function toSnakeCase(str: string): string {
    return str
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[\s\-_]+/g, '_')
        .toLowerCase();
}

export interface OssieOntology {
    version: string;
    name: string;
    description?: string;
    ai_context?: OssieAIContext;
    requires?: string[];
    ontology: OssieConcept[];
    prefixes?: Record<string, string>;
}

export const createEmptyOssieOntology = (name = 'enterprise_ontology'): OssieOntology => ({
    version: '0.3.0.dev0',
    name,
    description: 'Enterprise conceptual ontology specification adhering to Apache Ossie',
    ontology: [],
});

export const SAMPLE_CONCEPT_POSITIONS: Record<string, { x: number; y: number }> = {
    Category: { x: 420, y: 30 },
    Product: { x: 60, y: 150 },
    LargeOrder: { x: 680, y: 270 },
    LineItem: { x: 350, y: 350 },
    Customer: { x: 880, y: 460 },
    Order: { x: 560, y: 600 },
    Payment: { x: 190, y: 620 },
    Shipment: { x: 350, y: 880 },
};

export const DEFAULT_CONCEPT_DESCRIPTIONS: Record<string, string> = {
    Category: 'Hierarchical classification category organizing products and subcategories in the catalog.',
    Product: 'Commercial product or service offered in the catalog with price and specifications.',
    LineItem: 'Individual order line item capturing ordered product, quantity, and billed unit price.',
    'Line Item': 'Individual order line item capturing ordered product, quantity, and billed unit price.',
    'Order Item': 'Individual order line item capturing ordered product, quantity, and billed unit price.',
    LargeOrder: 'Specialized high-volume or enterprise order exceeding standard transaction thresholds.',
    'Large Order': 'Specialized high-volume or enterprise order exceeding standard transaction thresholds.',
    Order: 'Customer sales order recording purchase lifecycle, placement date, totals, and fulfillment.',
    Customer: 'Registered buyer or business entity placing orders and receiving shipments.',
    Payment: 'Financial transaction settling customer order amount via a designated payment method.',
    Shipment: 'Physical logistics dispatch delivering ordered items to customer destination.',
};

export const SAMPLE_OSSIE_ONTOLOGY: OssieOntology = {
    version: '0.3.0.dev0',
    name: 'EcommerceOntology',
    description: 'Lean e-commerce domain ontology model adhering to Apache Ossie specification',
    ontology: [
        {
            id: 'category',
            concept: 'Category',
            type: 'EntityType',
            description: DEFAULT_CONCEPT_DESCRIPTIONS.Category,
            identify_by: ['named'],
            relationships: [
                {
                    name: 'named',
                    roles: [{ concept: 'CategoryName' }],
                    verbalizes: ['{Category} is named {CategoryName}'],
                    multiplicity: 'OneToOne',
                },
                {
                    name: 'is a subcategory of',
                    roles: [{ concept: 'Category' }],
                    verbalizes: ['{Category} is a subcategory of {Category}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            id: 'product',
            concept: 'Product',
            type: 'EntityType',
            description: DEFAULT_CONCEPT_DESCRIPTIONS.Product,
            identify_by: ['sku'],
            ai_context: {
                instructions: 'Commercial merchandise or service item available for purchase in the product catalog with an active stock keeping unit.',
                synonyms: ['Item', 'Merchandise', 'Catalog Item'],
            },
            relationships: [
                {
                    name: 'sku',
                    roles: [{ concept: 'Sku' }],
                    verbalizes: ['{Product} has sku {Sku}'],
                    multiplicity: 'OneToOne',
                },
                {
                    name: 'list_price',
                    roles: [{ concept: 'Amount' }],
                    verbalizes: ['{Product} has list price {Amount}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'belongs to',
                    roles: [{ concept: 'Category' }],
                    verbalizes: ['{Product} belongs to {Category}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            id: 'line_item',
            concept: 'LineItem',
            type: 'EntityType',
            description: DEFAULT_CONCEPT_DESCRIPTIONS.LineItem,
            identify_by: ['nr'],
            relationships: [
                {
                    name: 'nr',
                    roles: [{ concept: 'LineNr' }],
                    verbalizes: ['{LineItem} has number {LineNr}'],
                    multiplicity: 'OneToOne',
                },
                {
                    name: 'quantity',
                    roles: [{ concept: 'Quantity' }],
                    verbalizes: ['{LineItem} has quantity {Quantity}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'price',
                    roles: [{ concept: 'Amount' }],
                    verbalizes: ['{LineItem} has price {Amount}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'is for',
                    roles: [{ concept: 'Product' }],
                    verbalizes: ['{LineItem} is for {Product}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'belongs to',
                    roles: [{ concept: 'Order' }],
                    verbalizes: ['{LineItem} belongs to {Order}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            id: 'large_order',
            concept: 'LargeOrder',
            type: 'EntityType',
            extends: ['Order'],
            description: DEFAULT_CONCEPT_DESCRIPTIONS.LargeOrder,
            relationships: [
                {
                    name: 'is a',
                    roles: [{ concept: 'Order' }],
                    verbalizes: ['{LargeOrder} is a {Order}'],
                },
            ],
        },
        {
            id: 'order',
            concept: 'Order',
            type: 'EntityType',
            description: DEFAULT_CONCEPT_DESCRIPTIONS.Order,
            identify_by: ['nr'],
            relationships: [
                {
                    name: 'nr',
                    roles: [{ concept: 'OrderNr' }],
                    verbalizes: ['{Order} has number {OrderNr}'],
                    multiplicity: 'OneToOne',
                },
                {
                    name: 'placed_on',
                    roles: [{ concept: 'Date' }],
                    verbalizes: ['{Order} was placed on {Date}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'totals',
                    roles: [{ concept: 'Amount' }],
                    verbalizes: ['{Order} totals {Amount}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'is placed by',
                    roles: [{ concept: 'Customer' }],
                    verbalizes: ['{Order} is placed by {Customer}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            id: 'payment',
            concept: 'Payment',
            type: 'EntityType',
            description: DEFAULT_CONCEPT_DESCRIPTIONS.Payment,
            identify_by: ['nr'],
            relationships: [
                {
                    name: 'nr',
                    roles: [{ concept: 'PaymentNr' }],
                    verbalizes: ['{Payment} has number {PaymentNr}'],
                    multiplicity: 'OneToOne',
                },
                {
                    name: 'amounts_to',
                    roles: [{ concept: 'Amount' }],
                    verbalizes: ['{Payment} amounts to {Amount}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'uses',
                    roles: [{ concept: 'PaymentMethod' }],
                    verbalizes: ['{Payment} uses {PaymentMethod}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'received_at',
                    roles: [{ concept: 'DateTime' }],
                    verbalizes: ['{Payment} was received at {DateTime}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'pays',
                    roles: [{ concept: 'Order' }],
                    verbalizes: ['{Payment} pays {Order}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            id: 'shipment',
            concept: 'Shipment',
            type: 'EntityType',
            description: DEFAULT_CONCEPT_DESCRIPTIONS.Shipment,
            identify_by: ['tracking_nr'],
            relationships: [
                {
                    name: 'tracking_nr',
                    roles: [{ concept: 'TrackingNr' }],
                    verbalizes: ['{Shipment} has tracking number {TrackingNr}'],
                    multiplicity: 'OneToOne',
                },
                {
                    name: 'shipped_on',
                    roles: [{ concept: 'Date' }],
                    verbalizes: ['{Shipment} was shipped on {Date}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'delivered_on',
                    roles: [{ concept: 'Date' }],
                    verbalizes: ['{Shipment} was delivered on {Date}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'delivers',
                    roles: [{ concept: 'Order' }],
                    verbalizes: ['{Shipment} delivers {Order}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        {
            id: 'customer',
            concept: 'Customer',
            type: 'EntityType',
            description: DEFAULT_CONCEPT_DESCRIPTIONS.Customer,
            identify_by: ['nr'],
            relationships: [
                {
                    name: 'nr',
                    roles: [{ concept: 'CustomerNr' }],
                    verbalizes: ['{Customer} has number {CustomerNr}'],
                    multiplicity: 'OneToOne',
                },
                {
                    name: 'has_email',
                    roles: [{ concept: 'Email' }],
                    verbalizes: ['{Customer} has email {Email}'],
                    multiplicity: 'ManyToOne',
                },
                {
                    name: 'lives_in',
                    roles: [{ concept: 'Region' }],
                    verbalizes: ['{Customer} lives in {Region}'],
                    multiplicity: 'ManyToOne',
                },
            ],
        },
        { concept: 'CategoryName', type: 'ValueType', extends: ['String'] },
        { concept: 'Sku', type: 'ValueType', extends: ['String'] },
        { concept: 'Amount', type: 'ValueType', extends: ['Decimal'] },
        { concept: 'LineNr', type: 'ValueType', extends: ['Integer'] },
        { concept: 'Quantity', type: 'ValueType', extends: ['Integer'] },
        { concept: 'OrderNr', type: 'ValueType', extends: ['String'] },
        { concept: 'PaymentNr', type: 'ValueType', extends: ['String'] },
        { concept: 'PaymentMethod', type: 'ValueType', extends: ['String'] },
        { concept: 'TrackingNr', type: 'ValueType', extends: ['String'] },
        { concept: 'CustomerNr', type: 'ValueType', extends: ['String'] },
        { concept: 'Email', type: 'ValueType', extends: ['String'] },
        { concept: 'Region', type: 'ValueType', extends: ['String'] },
    ],
};

export function sanitizeOssieOntology(ontology: OssieOntology): OssieOntology {
    const clean: OssieOntology = {
        version: ontology.version || '0.3.0.dev0',
        name: ontology.name || 'enterprise_ontology',
        ontology: (ontology.ontology || []).map((c) => {
            const conceptId = c.id || toSnakeCase(c.concept);
            const comp: OssieConcept = {
                id: conceptId,
                concept: c.concept,
                type: c.type || 'EntityType',
            };
            const desc = c.description || DEFAULT_CONCEPT_DESCRIPTIONS[c.concept] || DEFAULT_CONCEPT_DESCRIPTIONS[conceptId];
            if (desc) comp.description = desc;
            if (c.ai_context) {
                if (typeof c.ai_context === 'string') {
                    if (c.ai_context.trim()) comp.ai_context = c.ai_context.trim();
                } else if (typeof c.ai_context === 'object' && c.ai_context !== null) {
                    const ai = c.ai_context as OssieAIContextObject;
                    const cleanedAi: OssieAIContextObject = {};
                    if (ai.instructions && ai.instructions.trim()) cleanedAi.instructions = ai.instructions.trim();
                    if (Array.isArray(ai.synonyms) && ai.synonyms.length > 0) {
                        const cleanedSynonyms = ai.synonyms.map((s) => s.trim()).filter(Boolean);
                        if (cleanedSynonyms.length > 0) cleanedAi.synonyms = cleanedSynonyms;
                    }
                    if (Array.isArray(ai.examples) && ai.examples.length > 0) cleanedAi.examples = ai.examples;
                    if (Object.keys(cleanedAi).length > 0) comp.ai_context = cleanedAi;
                }
            }
            if (c.extends && c.extends.length > 0) comp.extends = c.extends;
            if (c.identify_by && c.identify_by.length > 0) comp.identify_by = c.identify_by;
            if (c.derived_by && c.derived_by.length > 0) comp.derived_by = c.derived_by;
            if (c.requires && c.requires.length > 0) comp.requires = c.requires;
            if (c.iri) comp.iri = c.iri;
            if (c.annotations && Object.keys(c.annotations).length > 0) {
                comp.annotations = { ...c.annotations };
            }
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
