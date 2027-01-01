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

import { Parser, Writer, DataFactory } from 'n3';
import {
    LinkmlSchema,
    LinkmlClass,
    LinkmlSlot,
    DMESH_UI_ANNOTATION,
    createEmptyLinkmlSchema,
    sanitizeLinkmlSchema,
} from './linkml';
import { toSnakeCase } from './types';

const { namedNode, literal } = DataFactory;

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const RDFS = 'http://www.w3.org/2000/01/rdf-schema#';
const OWL = 'http://www.w3.org/2002/07/owl#';
const XSD = 'http://www.w3.org/2001/XMLSchema#';
const SKOS = 'http://www.w3.org/2004/02/skos/core#';
const DMESH = 'https://w3id.org/dmesh/';

const LINKML_TO_XSD: Record<string, string> = {
    string: `${XSD}string`,
    integer: `${XSD}integer`,
    float: `${XSD}float`,
    double: `${XSD}double`,
    decimal: `${XSD}decimal`,
    boolean: `${XSD}boolean`,
    date: `${XSD}date`,
    datetime: `${XSD}dateTime`,
    uri: `${XSD}anyURI`,
    any: `${XSD}anyType`,
};

const XSD_TO_LINKML: Record<string, string> = {
    string: 'string',
    integer: 'integer',
    int: 'integer',
    long: 'integer',
    float: 'float',
    double: 'double',
    decimal: 'decimal',
    boolean: 'boolean',
    date: 'date',
    dateTime: 'datetime',
    anyURI: 'uri',
    anyType: 'any',
};

function localName(iri: string): string {
    const hashIdx = iri.lastIndexOf('#');
    if (hashIdx !== -1 && hashIdx < iri.length - 1) return iri.slice(hashIdx + 1);
    const slashIdx = iri.lastIndexOf('/');
    if (slashIdx !== -1 && slashIdx < iri.length - 1) return iri.slice(slashIdx + 1);
    return iri;
}

function escapeXml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function ttlStr(value: string): string {
    return JSON.stringify(value);
}

function toPascalCase(name: string): string {
    return name
        .trim()
        .split(/[\s_-]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join('');
}

function toCamelCase(name: string): string {
    const pascal = toPascalCase(name);
    return pascal ? pascal.charAt(0).toLowerCase() + pascal.slice(1) : pascal;
}

function ttlQname(name: string, kind: 'class' | 'prop' = 'class'): string {
    const formatted = kind === 'class' ? toPascalCase(name) : toCamelCase(name);
    return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(formatted) ? `:${formatted}` : `:${encodeURIComponent(formatted)}`;
}

/**
 * Serialize a LinkML schema to OWL/RDF Turtle (.ttl) organized with section comments:
 * Prefixes -> Ontology -> Classes -> Object Properties (Relationships) -> Datatype Properties (Attributes).
 */
export function linkmlToTurtle(schema: LinkmlSchema): string {
    const baseNs = schema.id.endsWith("/") || schema.id.endsWith("#") ? schema.id : `${schema.id}#`;
    const classNames = new Set(Object.keys(schema.classes || {}));
    const divider = "# =============================================================================";

    const lines: string[] = [
        `@prefix owl: <${OWL}> .`,
        `@prefix rdf: <${RDF}> .`,
        `@prefix rdfs: <${RDFS}> .`,
        `@prefix xsd: <${XSD}> .`,
        `@prefix skos: <${SKOS}> .`,
        `@prefix dmesh: <${DMESH}> .`,
        `@prefix : <${baseNs}> .`,
        "",
        `<${schema.id}> a owl:Ontology ;`,
    ];
    if (schema.description) {
        lines.push(`    rdfs:label ${ttlStr(schema.name)} ;`);
        lines.push(`    rdfs:comment ${ttlStr(schema.description)} .`);
    } else {
        lines.push(`    rdfs:label ${ttlStr(schema.name)} .`);
    }

    // Classes section
    lines.push("", divider, "# Classes", divider, "");
    const objectProps: Array<{ className: string; attrName: string; attr: LinkmlSlot; range: string }> = [];
    const dataPropsByClass = new Map<string, Array<{ attrName: string; attr: LinkmlSlot; range: string }>>();

    for (const [className, cls] of Object.entries(schema.classes || {})) {
        const clsRef = cls.class_uri ? `<${cls.class_uri}>` : ttlQname(className);
        const stmts: string[] = ["a owl:Class", `rdfs:label ${ttlStr(className)}`];
        if (cls.description) stmts.push(`rdfs:comment ${ttlStr(cls.description)}`);
        if (cls.aliases) {
            for (const alias of cls.aliases) stmts.push(`skos:altLabel ${ttlStr(alias)}`);
        }
        const aiInstructions = cls.annotations?.["dmesh:ai_instructions"];
        if (typeof aiInstructions === "string" && aiInstructions.trim()) {
            stmts.push(`skos:scopeNote ${ttlStr(aiInstructions)}`);
        }
        const aiExamples = cls.annotations?.["dmesh:ai_examples"];
        if (Array.isArray(aiExamples)) {
            for (const ex of aiExamples) stmts.push(`skos:example ${ttlStr(String(ex))}`);
        }
        if (cls.is_a) stmts.push(`rdfs:subClassOf ${ttlQname(cls.is_a)}`);
        if (cls.mixins) {
            for (const mixin of cls.mixins) stmts.push(`rdfs:subClassOf ${ttlQname(mixin)}`);
        }
        const ui = cls.annotations?.[DMESH_UI_ANNOTATION];
        if (ui) stmts.push(`dmesh:ui ${ttlStr(JSON.stringify(ui))}`);

        for (const [attrName, attr] of Object.entries(cls.attributes || {})) {
            const range = attr.range || schema.default_range || "string";
            const isObjectProp = classNames.has(range);
            if (attr.required === true || attr.multivalued === false) {
                const cardPred = attr.required && attr.multivalued === false
                    ? "owl:qualifiedCardinality"
                    : attr.required
                        ? "owl:minQualifiedCardinality"
                        : "owl:maxQualifiedCardinality";
                const onPred = isObjectProp ? "owl:onClass" : "owl:onDataRange";
                const rangeRef = isObjectProp ? ttlQname(range) : `xsd:${localName(LINKML_TO_XSD[range] || `${XSD}string`)}`;
                stmts.push(`rdfs:subClassOf [ a owl:Restriction ; owl:onProperty ${ttlQname(attrName, 'prop')} ; ${onPred} ${rangeRef} ; ${cardPred} "1"^^xsd:nonNegativeInteger ]`);
            }
            if (isObjectProp) {
                objectProps.push({ className, attrName, attr, range });
            } else {
                const list = dataPropsByClass.get(className) || [];
                list.push({ attrName, attr, range });
                dataPropsByClass.set(className, list);
            }
        }

        lines.push(`${clsRef} ${stmts[0]} ;`);
        for (let i = 1; i < stmts.length; i++) {
            const term = i === stmts.length - 1 ? " ." : " ;";
            lines.push(`    ${stmts[i]}${term}`);
        }
        lines.push("");
    }

    // Object Properties section
    if (objectProps.length > 0) {
        lines.push(divider, "# Object Properties (Relationships)", divider, "");
        for (const { className, attrName, attr, range } of objectProps) {
            const multAnnotation = attr.annotations?.["dmesh:multiplicity"] as string | undefined;
            const types = ["owl:ObjectProperty"];
            if (attr.multivalued === false || multAnnotation === "OneToOne" || multAnnotation === "ManyToOne") {
                types.push("owl:FunctionalProperty");
            }
            if (multAnnotation === "OneToOne") {
                types.push("owl:InverseFunctionalProperty");
            }
            const stmts: string[] = [`a ${types.join(", ")}`, `rdfs:label ${ttlStr(attrName)}`];
            if (attr.description) stmts.push(`rdfs:comment ${ttlStr(attr.description)}`);
            stmts.push(`rdfs:domain ${ttlQname(className)}`);
            stmts.push(`rdfs:range ${ttlQname(range)}`);
            lines.push(`${ttlQname(attrName, 'prop')} ${stmts[0]} ;`);
            for (let i = 1; i < stmts.length; i++) {
                const term = i === stmts.length - 1 ? " ." : " ;";
                lines.push(`    ${stmts[i]}${term}`);
            }
            lines.push("");
        }
    }

    // Datatype Properties section
    if (dataPropsByClass.size > 0) {
        lines.push(divider, "# Datatype Properties (Attributes)", divider, "");
        for (const [className, attrs] of dataPropsByClass.entries()) {
            lines.push(`# ${className} attributes`);
            for (const { attrName, attr, range } of attrs) {
                const multAnnotation = attr.annotations?.["dmesh:multiplicity"] as string | undefined;
                const types = ["owl:DatatypeProperty"];
                if (attr.multivalued === false || multAnnotation === "OneToOne" || multAnnotation === "ManyToOne") {
                    types.push("owl:FunctionalProperty");
                }
                if (multAnnotation === "OneToOne") {
                    types.push("owl:InverseFunctionalProperty");
                }
                const xsdShort = `xsd:${localName(LINKML_TO_XSD[range] || `${XSD}string`)}`;
                const stmts: string[] = [`a ${types.join(", ")}`, `rdfs:label ${ttlStr(attrName)}`];
                if (attr.description) stmts.push(`rdfs:comment ${ttlStr(attr.description)}`);
                stmts.push(`rdfs:domain ${ttlQname(className)}`);
                stmts.push(`rdfs:range ${xsdShort}`);
                lines.push(`${ttlQname(attrName, 'prop')} ${stmts[0]} ;`);
                for (let i = 1; i < stmts.length; i++) {
                    const term = i === stmts.length - 1 ? " ." : " ;";
                    lines.push(`    ${stmts[i]}${term}`);
                }
                lines.push("");
            }
        }
    }

    return lines.join("\n").trimEnd() + "\n";
}

/**
 * Serialize a LinkML schema to OWL/RDF XML (.owl / .rdf).
 */
export function linkmlToRdfXml(schema: LinkmlSchema): string {
    const baseNs = schema.id.endsWith('/') || schema.id.endsWith('#') ? schema.id : `${schema.id}#`;
    const classNames = new Set(Object.keys(schema.classes || {}));
    const lines: string[] = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        `<rdf:RDF xmlns="${escapeXml(baseNs)}"`,
        `         xmlns:rdf="${RDF}"`,
        `         xmlns:rdfs="${RDFS}"`,
        `         xmlns:owl="${OWL}"`,
        `         xmlns:xsd="${XSD}"`,
        `         xmlns:skos="${SKOS}"`,
        `         xmlns:dmesh="${DMESH}">`,
        `  <owl:Ontology rdf:about="${escapeXml(schema.id)}">`,
        `    <rdfs:label>${escapeXml(schema.name)}</rdfs:label>`,
    ];
    if (schema.description) {
        lines.push(`    <rdfs:comment>${escapeXml(schema.description)}</rdfs:comment>`);
    }
    lines.push('  </owl:Ontology>');

    for (const [className, cls] of Object.entries(schema.classes || {})) {
        const clsIri = cls.class_uri || `${baseNs}${encodeURIComponent(toPascalCase(className))}`;
        lines.push(`  <owl:Class rdf:about="${escapeXml(clsIri)}">`);
        lines.push(`    <rdfs:label>${escapeXml(className)}</rdfs:label>`);
        if (cls.description) lines.push(`    <rdfs:comment>${escapeXml(cls.description)}</rdfs:comment>`);
        if (cls.aliases) {
            for (const alias of cls.aliases) {
                lines.push(`    <skos:altLabel>${escapeXml(alias)}</skos:altLabel>`);
            }
        }
        const aiInstructions = cls.annotations?.['dmesh:ai_instructions'];
        if (typeof aiInstructions === 'string' && aiInstructions.trim()) {
            lines.push(`    <skos:scopeNote>${escapeXml(aiInstructions)}</skos:scopeNote>`);
        }
        const aiExamples = cls.annotations?.['dmesh:ai_examples'];
        if (Array.isArray(aiExamples)) {
            for (const ex of aiExamples) {
                lines.push(`    <skos:example>${escapeXml(String(ex))}</skos:example>`);
            }
        }
        if (cls.is_a) {
            lines.push(`    <rdfs:subClassOf rdf:resource="${escapeXml(`${baseNs}${encodeURIComponent(cls.is_a)}`)}" />`);
        }
        if (cls.mixins) {
            for (const mixin of cls.mixins) {
                lines.push(`    <rdfs:subClassOf rdf:resource="${escapeXml(`${baseNs}${encodeURIComponent(mixin)}`)}" />`);
            }
        }
        const ui = cls.annotations?.[DMESH_UI_ANNOTATION];
        if (ui) {
            lines.push(`    <dmesh:ui>${escapeXml(JSON.stringify(ui))}</dmesh:ui>`);
        }
        lines.push('  </owl:Class>');

        for (const [attrName, attr] of Object.entries(cls.attributes || {})) {
            const range = attr.range || schema.default_range || 'string';
            const isObjectProp = classNames.has(range);
            const propTag = isObjectProp ? 'owl:ObjectProperty' : 'owl:DatatypeProperty';
            const propIri = `${baseNs}${encodeURIComponent(toCamelCase(attrName))}`;
            const rangeIri = isObjectProp
                ? `${baseNs}${encodeURIComponent(toPascalCase(range))}`
                : (LINKML_TO_XSD[range] || `${XSD}string`);
            lines.push(`  <${propTag} rdf:about="${escapeXml(propIri)}">`);
            lines.push(`    <rdfs:label>${escapeXml(attrName)}</rdfs:label>`);
            lines.push(`    <rdfs:domain rdf:resource="${escapeXml(clsIri)}" />`);
            lines.push(`    <rdfs:range rdf:resource="${escapeXml(rangeIri)}" />`);
            if (attr.description) lines.push(`    <rdfs:comment>${escapeXml(attr.description)}</rdfs:comment>`);
            lines.push(`  </${propTag}>`);
        }
    }

    lines.push('</rdf:RDF>');
    return lines.join('\n');
}

interface ParsedProp {
    name: string;
    domains: string[];
    range?: string;
    description?: string;
}

/**
 * Parse an OWL/RDF Turtle (.ttl) string into a LinkML schema using n3.
 */
export function turtleToLinkml(text: string, fallbackName = 'imported_ontology'): LinkmlSchema {
    const parser = new Parser();
    const quads = parser.parse(text);

    const schema = createEmptyLinkmlSchema(fallbackName);
    const classIris = new Set<string>();
    const iriToClassName = new Map<string, string>();
    const props = new Map<string, ParsedProp>();
    const subClassMap = new Map<string, string[]>();
    const comments = new Map<string, string>();
    const labels = new Map<string, string>();
    const aliases = new Map<string, string[]>();
    const scopeNotes = new Map<string, string>();
    const examplesMap = new Map<string, string[]>();
    const uiMap = new Map<string, { x: number; y: number }>();

    for (const q of quads) {
        const s = q.subject.value;
        const p = q.predicate.value;
        const o = q.object.value;

        if (p === `${RDF}type`) {
            if (o === `${OWL}Ontology`) {
                schema.id = s;
            } else if (o === `${OWL}Class` || o === `${RDFS}Class`) {
                classIris.add(s);
            } else if (o === `${OWL}ObjectProperty` || o === `${OWL}DatatypeProperty` || o === `${RDF}Property`) {
                if (!props.has(s)) props.set(s, { name: localName(s), domains: [] });
            }
        } else if (p === `${RDFS}label`) {
            labels.set(s, o);
            const prop = props.get(s);
            if (prop) prop.name = o;
        } else if (p === `${RDFS}comment`) {
            comments.set(s, o);
        } else if (p === `${SKOS}altLabel`) {
            const list = aliases.get(s) || [];
            list.push(o);
            aliases.set(s, list);
        } else if (p === `${SKOS}scopeNote`) {
            scopeNotes.set(s, o);
        } else if (p === `${SKOS}example`) {
            const list = examplesMap.get(s) || [];
            list.push(o);
            examplesMap.set(s, list);
        } else if (p === `${RDFS}subClassOf` && q.object.termType === 'NamedNode') {
            const list = subClassMap.get(s) || [];
            list.push(o);
            subClassMap.set(s, list);
        } else if (p === `${RDFS}domain`) {
            const prop = props.get(s) || { name: labels.get(s) || localName(s), domains: [] };
            prop.domains.push(o);
            props.set(s, prop);
        } else if (p === `${RDFS}range`) {
            const prop = props.get(s) || { name: labels.get(s) || localName(s), domains: [] };
            prop.range = o;
            props.set(s, prop);
        } else if (p === `${DMESH}ui`) {
            try {
                const parsed = JSON.parse(o);
                if (parsed && typeof parsed.x === 'number' && typeof parsed.y === 'number') {
                    uiMap.set(s, { x: parsed.x, y: parsed.y });
                }
            } catch {
                // ignore invalid ui JSON
            }
        }
    }

    if (labels.get(schema.id)) schema.name = labels.get(schema.id)!;
    if (comments.get(schema.id)) schema.description = comments.get(schema.id)!;

    for (const iri of classIris) {
        const clsName = labels.get(iri) || decodeURIComponent(localName(iri));
        iriToClassName.set(iri, clsName);
        const cls: LinkmlClass = {};
        if (comments.get(iri)) cls.description = comments.get(iri);
        if (aliases.get(iri)) cls.aliases = aliases.get(iri);
        cls.class_uri = iri;
        const clsAnnotations: Record<string, unknown> = {};
        const ui = uiMap.get(iri);
        if (ui) clsAnnotations[DMESH_UI_ANNOTATION] = ui;
        const note = scopeNotes.get(iri);
        if (note) clsAnnotations['dmesh:ai_instructions'] = note;
        const exList = examplesMap.get(iri);
        if (exList && exList.length > 0) clsAnnotations['dmesh:ai_examples'] = exList;
        if (Object.keys(clsAnnotations).length > 0) cls.annotations = clsAnnotations;
        schema.classes[clsName] = cls;
    }

    for (const [iri, parents] of subClassMap.entries()) {
        const clsName = iriToClassName.get(iri);
        if (!clsName || !schema.classes[clsName]) continue;
        const parentNames = parents
            .map((pIri) => iriToClassName.get(pIri) || decodeURIComponent(localName(pIri)))
            .filter(Boolean);
        if (parentNames.length > 0) {
            schema.classes[clsName].is_a = parentNames[0];
            if (parentNames.length > 1) {
                schema.classes[clsName].mixins = parentNames.slice(1);
            }
        }
    }

    for (const [propIri, prop] of props.entries()) {
        const attrName = labels.get(propIri) || decodeURIComponent(prop.name);
        const rangeName = prop.range
            ? (prop.range.startsWith(XSD)
                ? (XSD_TO_LINKML[localName(prop.range)] || 'string')
                : (iriToClassName.get(prop.range) || decodeURIComponent(localName(prop.range))))
            : 'string';
        const slot: LinkmlSlot = {
            range: rangeName,
            ...(comments.get(propIri) ? { description: comments.get(propIri) } : {}),
        };
        for (const domIri of prop.domains) {
            const clsName = iriToClassName.get(domIri);
            if (!clsName || !schema.classes[clsName]) continue;
            if (!schema.classes[clsName].attributes) schema.classes[clsName].attributes = {};
            schema.classes[clsName].attributes![attrName] = { ...slot };
        }
    }

    if (!schema.name || schema.name === 'imported_ontology') {
        schema.name = toSnakeCase(fallbackName) || 'imported_ontology';
    }

    return sanitizeLinkmlSchema(schema);
}

/**
 * Parse an OWL/RDF XML (.owl / .rdf) string into a LinkML schema using browser DOMParser.
 */
export function rdfXmlToLinkml(text: string, fallbackName = 'imported_ontology'): LinkmlSchema {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'application/xml');
    const parseErr = doc.querySelector('parsererror');
    if (parseErr) {
        throw new Error(`Invalid RDF/XML: ${parseErr.textContent?.trim() || 'parse error'}`);
    }

    const schema = createEmptyLinkmlSchema(fallbackName);
    const iriToClassName = new Map<string, string>();
    const subClassQueue: Array<{ clsName: string; parentIri: string }> = [];

    const getAttr = (el: Element, local: string): string | null =>
        el.getAttribute(`rdf:${local}`) || el.getAttributeNS(RDF, local) || null;

    const getChildText = (el: Element, ns: string, local: string): string | undefined => {
        const node = el.getElementsByTagNameNS(ns, local)[0] || el.getElementsByTagName(local)[0];
        const t = node?.textContent?.trim();
        return t || undefined;
    };

    const ontologies = Array.from(doc.getElementsByTagNameNS(OWL, 'Ontology'));
    if (ontologies[0]) {
        const about = getAttr(ontologies[0], 'about');
        if (about) schema.id = about;
        const lbl = getChildText(ontologies[0], RDFS, 'label');
        if (lbl) schema.name = lbl;
        const desc = getChildText(ontologies[0], RDFS, 'comment');
        if (desc) schema.description = desc;
    }

    const classes = Array.from(doc.getElementsByTagNameNS(OWL, 'Class'));
    for (const el of classes) {
        const about = getAttr(el, 'about') || getAttr(el, 'ID');
        if (!about) continue;
        const clsName = getChildText(el, RDFS, 'label') || decodeURIComponent(localName(about));
        iriToClassName.set(about, clsName);
        const cls: LinkmlClass = { class_uri: about };
        const desc = getChildText(el, RDFS, 'comment');
        if (desc) cls.description = desc;

        const altNodes = Array.from(el.getElementsByTagNameNS(SKOS, 'altLabel'));
        if (altNodes.length > 0) {
            cls.aliases = altNodes.map((n) => n.textContent?.trim() || '').filter(Boolean);
        }

        const uiText = getChildText(el, DMESH, 'ui');
        if (uiText) {
            try {
                const parsed = JSON.parse(uiText);
                if (parsed && typeof parsed.x === 'number' && typeof parsed.y === 'number') {
                    cls.annotations = { [DMESH_UI_ANNOTATION]: { x: parsed.x, y: parsed.y } };
                }
            } catch {
                // ignore invalid ui JSON
            }
        }

        const subEls = Array.from(el.getElementsByTagNameNS(RDFS, 'subClassOf'));
        for (const sub of subEls) {
            const res = getAttr(sub, 'resource');
            if (res) subClassQueue.push({ clsName, parentIri: res });
        }

        schema.classes[clsName] = cls;
    }

    for (const { clsName, parentIri } of subClassQueue) {
        const parentName = iriToClassName.get(parentIri) || decodeURIComponent(localName(parentIri));
        const cls = schema.classes[clsName];
        if (!cls || !parentName) continue;
        if (!cls.is_a) {
            cls.is_a = parentName;
        } else {
            cls.mixins = Array.from(new Set([...(cls.mixins || []), parentName]));
        }
    }

    const propEls = [
        ...Array.from(doc.getElementsByTagNameNS(OWL, 'ObjectProperty')),
        ...Array.from(doc.getElementsByTagNameNS(OWL, 'DatatypeProperty')),
    ];
    for (const el of propEls) {
        const about = getAttr(el, 'about') || getAttr(el, 'ID');
        if (!about) continue;
        const propName = getChildText(el, RDFS, 'label') || decodeURIComponent(localName(about));
        const desc = getChildText(el, RDFS, 'comment');
        const rangeEl = el.getElementsByTagNameNS(RDFS, 'range')[0];
        const rangeIri = rangeEl ? getAttr(rangeEl, 'resource') : null;
        const rangeName = rangeIri
            ? (rangeIri.startsWith(XSD)
                ? (XSD_TO_LINKML[localName(rangeIri)] || 'string')
                : (iriToClassName.get(rangeIri) || decodeURIComponent(localName(rangeIri))))
            : 'string';

        const domEls = Array.from(el.getElementsByTagNameNS(RDFS, 'domain'));
        for (const dom of domEls) {
            const domIri = getAttr(dom, 'resource');
            if (!domIri) continue;
            const clsName = iriToClassName.get(domIri);
            if (!clsName || !schema.classes[clsName]) continue;
            if (!schema.classes[clsName].attributes) schema.classes[clsName].attributes = {};
            schema.classes[clsName].attributes![propName] = {
                range: rangeName,
                ...(desc ? { description: desc } : {}),
            };
        }
    }

    return sanitizeLinkmlSchema(schema);
}
