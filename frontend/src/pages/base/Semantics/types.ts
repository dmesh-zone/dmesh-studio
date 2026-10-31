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

export const OSSIE_DATATYPES = [
    'String',
    'Integer',
    'Decimal',
    'Float',
    'Boolean',
    'Date',
    'Time',
    'DateTime',
    'DateTimeTz',
    'Opaque',
] as const;

export type OssieDataType = typeof OSSIE_DATATYPES[number];

export interface OssieField {
    name: string;
    datatype?: string;
    description?: string;
    expression: {
        sql: string;
        dialects?: Array<{ dialect: string; expression: string }>;
    };
    dimension?: {
        is_time?: boolean;
    };
}

export interface OssieMetric {
    name: string;
    description?: string;
    datatype?: string;
    expression: {
        sql: string;
        dialects?: Array<{ dialect: string; expression: string }>;
    };
}

export interface OssieDataset {
    name: string;
    source: string;
    description?: string;
    primary_key?: string[];
    unique_keys?: string[][];
    fields?: OssieField[];
    metrics?: OssieMetric[];
}

export interface OssieRelationship {
    name: string;
    from: string;
    to: string;
    from_columns: string[];
    to_columns: string[];
    description?: string;
    label?: string;
    sourceHandle?: string;
    targetHandle?: string;
    sourceCardinality?: string;
    targetCardinality?: string;
}

export interface OssieModel {
    version: string;
    name: string;
    description?: string;
    datasets: OssieDataset[];
    relationships: OssieRelationship[];
    metrics?: OssieMetric[];
}

export const createEmptyOssieModel = (name = 'enterprise_ontology'): OssieModel => ({
    version: '0.2.0.dev0',
    name,
    description: 'Enterprise semantic model and ontology specification',
    datasets: [],
    relationships: [],
    metrics: [],
});

export const SAMPLE_CONCEPT_POSITIONS: Record<string, { x: number; y: number }> = {
    Category: { x: 340, y: 50 },
    Product: { x: 90, y: 240 },
    LineItem: { x: 360, y: 350 },
    LargeOrder: { x: 620, y: 290 },
    Payment: { x: 220, y: 620 },
    Order: { x: 520, y: 620 },
    Customer: { x: 800, y: 520 },
    Shipment: { x: 350, y: 890 },
};

export const SAMPLE_OSSIE_MODEL: OssieModel = {
    version: '0.2.0.dev0',
    name: 'EcommerceSemantics',
    description: 'E-Commerce Enterprise Semantic Model and Ontology',
    datasets: [
        {
            name: 'Category',
            source: 'analytics.catalog.categories',
            description: 'Product taxonomy categorization and hierarchy',
            primary_key: ['category_id'],
            fields: [
                {
                    name: 'category_id',
                    datatype: 'String',
                    description: 'Unique category identifier',
                    expression: { sql: 'category_id' },
                },
                {
                    name: 'parent_category_id',
                    datatype: 'String',
                    description: 'Reference to parent category',
                    expression: { sql: 'parent_category_id' },
                },
                {
                    name: 'category_name',
                    datatype: 'String',
                    description: 'Human-readable category title',
                    expression: { sql: 'category_name' },
                },
            ],
            metrics: [],
        },
        {
            name: 'Product',
            source: 'analytics.catalog.products',
            description: 'Catalog products, pricing, and category mapping',
            primary_key: ['product_id'],
            fields: [
                {
                    name: 'product_id',
                    datatype: 'String',
                    description: 'Unique product SKU or identifier',
                    expression: { sql: 'product_id' },
                },
                {
                    name: 'category_id',
                    datatype: 'String',
                    description: 'Foreign key to Category',
                    expression: { sql: 'category_id' },
                },
                {
                    name: 'product_name',
                    datatype: 'String',
                    description: 'Marketed product title',
                    expression: { sql: 'product_name' },
                },
                {
                    name: 'base_price',
                    datatype: 'Decimal',
                    description: 'Standard retail price',
                    expression: { sql: 'base_price' },
                },
            ],
            metrics: [
                {
                    name: 'catalog_product_count',
                    datatype: 'Integer',
                    description: 'Total active products in the catalog',
                    expression: { sql: 'COUNT(product_id)' },
                },
            ],
        },
        {
            name: 'LineItem',
            source: 'analytics.sales.line_items',
            description: 'Itemized product quantities per order',
            primary_key: ['line_item_id'],
            fields: [
                {
                    name: 'line_item_id',
                    datatype: 'String',
                    description: 'Unique line item identifier',
                    expression: { sql: 'line_item_id' },
                },
                {
                    name: 'order_id',
                    datatype: 'String',
                    description: 'Reference to parent transaction order',
                    expression: { sql: 'order_id' },
                },
                {
                    name: 'product_id',
                    datatype: 'String',
                    description: 'Reference to purchased catalog product',
                    expression: { sql: 'product_id' },
                },
                {
                    name: 'quantity',
                    datatype: 'Integer',
                    description: 'Quantity ordered',
                    expression: { sql: 'quantity' },
                },
                {
                    name: 'unit_price',
                    datatype: 'Decimal',
                    description: 'Item price at order placement',
                    expression: { sql: 'unit_price' },
                },
            ],
            metrics: [
                {
                    name: 'total_units_sold',
                    datatype: 'Integer',
                    description: 'Total item units sold',
                    expression: { sql: 'SUM(quantity)' },
                },
            ],
        },
        {
            name: 'LargeOrder',
            source: 'analytics.sales.large_orders',
            description: 'Special high-volume or wholesale order tier',
            primary_key: ['order_id'],
            fields: [
                {
                    name: 'order_id',
                    datatype: 'String',
                    description: 'Reference to base order',
                    expression: { sql: 'order_id' },
                },
                {
                    name: 'minimum_threshold',
                    datatype: 'Decimal',
                    description: 'Minimum revenue threshold for tier qualification',
                    expression: { sql: 'minimum_threshold' },
                },
                {
                    name: 'priority_level',
                    datatype: 'String',
                    description: 'Expedited processing priority tier',
                    expression: { sql: 'priority_level' },
                },
            ],
            metrics: [],
        },
        {
            name: 'Payment',
            source: 'analytics.finance.payments',
            description: 'Order payment transactions and settlement records',
            primary_key: ['payment_id'],
            fields: [
                {
                    name: 'payment_id',
                    datatype: 'String',
                    description: 'Unique payment authorization transaction ID',
                    expression: { sql: 'payment_id' },
                },
                {
                    name: 'order_id',
                    datatype: 'String',
                    description: 'Reference to paid order',
                    expression: { sql: 'order_id' },
                },
                {
                    name: 'amount',
                    datatype: 'Decimal',
                    description: 'Payment authorization amount',
                    expression: { sql: 'amount' },
                },
                {
                    name: 'payment_method',
                    datatype: 'String',
                    description: 'Credit Card, PayPal, Wire, etc.',
                    expression: { sql: 'payment_method' },
                },
            ],
            metrics: [
                {
                    name: 'total_settled_amount',
                    datatype: 'Decimal',
                    description: 'Sum of all completed payments',
                    expression: { sql: 'SUM(amount)' },
                },
            ],
        },
        {
            name: 'Order',
            source: 'analytics.sales.orders',
            description: 'Customer order transactions and checkout totals',
            primary_key: ['order_id'],
            fields: [
                {
                    name: 'order_id',
                    datatype: 'String',
                    description: 'Unique order identifier',
                    expression: { sql: 'order_id' },
                },
                {
                    name: 'customer_id',
                    datatype: 'String',
                    description: 'Foreign key to purchasing customer',
                    expression: { sql: 'customer_id' },
                },
                {
                    name: 'order_date',
                    datatype: 'DateTime',
                    description: 'Timestamp when order was placed',
                    expression: { sql: 'order_date' },
                    dimension: { is_time: true },
                },
                {
                    name: 'status',
                    datatype: 'String',
                    description: 'Fulfillment status (pending, completed, refunded)',
                    expression: { sql: 'status' },
                },
                {
                    name: 'total_amount',
                    datatype: 'Decimal',
                    description: 'Net order total amount',
                    expression: { sql: 'total_amount' },
                },
            ],
            metrics: [
                {
                    name: 'total_revenue',
                    datatype: 'Decimal',
                    description: 'Total sum of order sales',
                    expression: { sql: 'SUM(total_amount)' },
                },
                {
                    name: 'order_count',
                    datatype: 'Integer',
                    description: 'Total orders placed',
                    expression: { sql: 'COUNT(order_id)' },
                },
            ],
        },
        {
            name: 'Customer',
            source: 'analytics.crm.customers',
            description: 'Customer master entity with profile and demographic data',
            primary_key: ['customer_id'],
            fields: [
                {
                    name: 'customer_id',
                    datatype: 'String',
                    description: 'Unique customer identifier',
                    expression: { sql: 'customer_id' },
                },
                {
                    name: 'customer_name',
                    datatype: 'String',
                    description: 'Full name of customer',
                    expression: { sql: "first_name || ' ' || last_name" },
                },
                {
                    name: 'email',
                    datatype: 'String',
                    description: 'Contact email address',
                    expression: { sql: 'email' },
                },
                {
                    name: 'country',
                    datatype: 'String',
                    description: 'Billing country code',
                    expression: { sql: 'country' },
                },
                {
                    name: 'phone',
                    datatype: 'String',
                    description: 'Primary contact phone number',
                    expression: { sql: 'phone' },
                },
                {
                    name: 'preferred_language',
                    datatype: 'String',
                    description: 'Customer communication locale preference',
                    expression: { sql: 'preferred_language' },
                },
                {
                    name: 'status',
                    datatype: 'String',
                    description: 'Account verification standing',
                    expression: { sql: 'status' },
                },
                {
                    name: 'signup_date',
                    datatype: 'Date',
                    description: 'Date customer registered',
                    expression: { sql: 'signup_date' },
                    dimension: { is_time: true },
                },
            ],
            metrics: [
                {
                    name: 'customer_count',
                    datatype: 'Integer',
                    description: 'Total number of registered customers',
                    expression: { sql: 'COUNT(customer_id)' },
                },
            ],
        },
        {
            name: 'Shipment',
            source: 'analytics.logistics.shipments',
            description: 'Logistics fulfillment, carrier tracking, and deliveries',
            primary_key: ['shipment_id'],
            fields: [
                {
                    name: 'shipment_id',
                    datatype: 'String',
                    description: 'Unique shipment identifier',
                    expression: { sql: 'shipment_id' },
                },
                {
                    name: 'order_id',
                    datatype: 'String',
                    description: 'Foreign key to fulfilled order',
                    expression: { sql: 'order_id' },
                },
                {
                    name: 'tracking_number',
                    datatype: 'String',
                    description: 'Carrier tracking code',
                    expression: { sql: 'tracking_number' },
                },
                {
                    name: 'carrier',
                    datatype: 'String',
                    description: 'Logistics provider name',
                    expression: { sql: 'carrier' },
                },
            ],
            metrics: [],
        },
    ],
    relationships: [
        {
            name: 'Product_to_Category',
            from: 'Product',
            to: 'Category',
            label: 'belongs to',
            from_columns: ['category_id'],
            to_columns: ['category_id'],
            sourceHandle: 'top',
            targetHandle: 'left',
            sourceCardinality: 'n',
            targetCardinality: '1',
            description: 'Product belongs to a catalog Category',
        },
        {
            name: 'Category_self_loop',
            from: 'Category',
            to: 'Category',
            label: 'is a subcategory of',
            from_columns: ['parent_category_id'],
            to_columns: ['category_id'],
            sourceHandle: 'right',
            targetHandle: 'right',
            description: 'Category hierarchy self-reference',
        },
        {
            name: 'LineItem_to_Product',
            from: 'LineItem',
            to: 'Product',
            label: 'is for',
            from_columns: ['product_id'],
            to_columns: ['product_id'],
            sourceHandle: 'left',
            targetHandle: 'right',
            sourceCardinality: 'n',
            targetCardinality: '1',
            description: 'LineItem references catalog Product',
        },
        {
            name: 'LineItem_to_Order',
            from: 'LineItem',
            to: 'Order',
            label: 'belongs to',
            from_columns: ['order_id'],
            to_columns: ['order_id'],
            sourceHandle: 'bottom',
            targetHandle: 'top-left',
            sourceCardinality: 'n',
            targetCardinality: '1',
            description: 'LineItem belongs to parent Order',
        },
        {
            name: 'LargeOrder_to_Order',
            from: 'LargeOrder',
            to: 'Order',
            label: 'is a',
            from_columns: ['order_id'],
            to_columns: ['order_id'],
            sourceHandle: 'bottom',
            targetHandle: 'top-right',
            sourceCardinality: 'n',
            targetCardinality: '1',
            description: 'LargeOrder is a specialization of Order',
        },
        {
            name: 'Payment_to_Order',
            from: 'Payment',
            to: 'Order',
            label: 'pays',
            from_columns: ['order_id'],
            to_columns: ['order_id'],
            sourceHandle: 'right',
            targetHandle: 'left',
            sourceCardinality: 'n',
            targetCardinality: '1',
            description: 'Payment settles Order',
        },
        {
            name: 'Order_to_Customer',
            from: 'Order',
            to: 'Customer',
            label: 'is placed by',
            from_columns: ['customer_id'],
            to_columns: ['customer_id'],
            sourceHandle: 'right',
            targetHandle: 'left',
            sourceCardinality: '1',
            targetCardinality: 'n',
            description: 'Order is placed by purchasing Customer',
        },
        {
            name: 'Shipment_to_Order',
            from: 'Shipment',
            to: 'Order',
            label: 'delivers',
            from_columns: ['order_id'],
            to_columns: ['order_id'],
            sourceHandle: 'top',
            targetHandle: 'bottom',
            sourceCardinality: 'n',
            targetCardinality: '1',
            description: 'Shipment fulfills and delivers Order',
        },
    ],
    metrics: [],
};
