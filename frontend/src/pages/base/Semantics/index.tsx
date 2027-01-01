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

import React, { memo, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
    ReactFlow,
    Controls,
    Background,
    BackgroundVariant,
    useNodesState,
    useEdgesState,
    Connection,
    ConnectionMode,
    ConnectionLineType,
    OnConnectStart,
    OnConnectEnd,
    Edge,
    Node,
    NodeChange,
    MarkerType,
    ReactFlowProvider,
    ReactFlowInstance,
    Panel,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
    Box,
    Button,
    Typography,
    Tooltip,
    Chip,
    IconButton,
    Menu,
    MenuItem,
    ListItemIcon,
    ListItemText,
    Divider,
    Snackbar,
    Alert,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
} from '@mui/material';
import {
    Add as AddIcon,
    Code as CodeIcon,
    UploadFile as UploadFileIcon,
    RestartAlt as RestartAltIcon,
    AutoAwesome as AutoAwesomeIcon,
    Schema as SchemaIcon,
    OpenInNew as OpenInNewIcon,
    UnfoldMore as UnfoldMoreIcon,
    UnfoldLess as UnfoldLessIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    Save as SaveIcon,
    SaveAs as SaveAsIcon,
    AddBox as AddBoxIcon,
    Check as CheckIcon,
    DeleteOutlineOutlined as DeleteOutlineOutlinedIcon,
    WarningAmber as WarningAmberIcon,
} from '@mui/icons-material';

import { useThemeContext } from '../../../ThemeContext';
import ConceptNode, { ConceptNodeData } from './ConceptNode';
import ConceptDialog from './ConceptDialog';
import { RelationshipDialog } from './RelationshipDialog';
import { OssieSidePanel, SelectedRelationshipInfo } from './OssieSidePanel';
import OntologyEdge from './OntologyEdge';
import { ModelSaveDialog } from './ModelSaveDialog';
import YAML from 'yaml';
import {
    isLinkmlSchema,
    isOssieOntology,
    linkmlToOssie,
    sanitizeLinkmlSchema,
} from './linkml';
import {
    turtleToLinkml,
    rdfXmlToLinkml,
} from './owlConverter';
import {
    attachPositionsToModel,
    extractPositionsFromModel,
    getSavedModelNames,
    getActiveModelName,
    loadSemanticModel,
    saveSemanticModel,
    deleteSemanticModel,
} from './storage';
import {
    OssieOntology,
    OssieConcept,
    OssieRelationship,
    createEmptyOssieOntology,
    SAMPLE_OSSIE_ONTOLOGY,
    SAMPLE_CONCEPT_POSITIONS,
    toSnakeCase,
    sanitizeOssieOntology,
} from './types';

interface SemanticsProps {
    isExpanded?: boolean;
}

const nodeTypes = {
    conceptNode: ConceptNode,
};

const edgeTypes = {
    ontologyEdge: OntologyEdge,
};

export const getMultiplicityCardinality = (multiplicity?: string): { source: string; target: string; notation: string } => {
    switch (multiplicity) {
        case 'OneToOne':
            return { source: '1', target: '1', notation: '1:1' };
        case 'OneToMany':
            return { source: '1', target: 'N', notation: '1:N' };
        case 'ManyToMany':
            return { source: 'N', target: 'M', notation: 'N:M' };
        case 'ManyToOne':
        default:
            return { source: 'N', target: '1', notation: 'N:1' };
    }
};

const SemanticsCanvas = memo(({ isExpanded: _isExpanded }: SemanticsProps) => {
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const rfInstanceRef = useRef<ReactFlowInstance | null>(null);
    const reactFlowWrapperRef = useRef<HTMLDivElement>(null);

    // Active model name and saved models list from localStorage
    const [currentModelName, setCurrentModelName] = useState<string>(() => getActiveModelName());
    const [savedModelNames, setSavedModelNames] = useState<string[]>(() => getSavedModelNames());

    // Load initial model and canvas node positions for active model
    const initialDataRef = useRef<{
        model: OssieOntology;
        positions: Record<string, { x: number; y: number }>;
    } | null>(null);
    if (!initialDataRef.current) {
        initialDataRef.current = loadSemanticModel(getActiveModelName());
    }

    const [ontologyModel, setOntologyModel] = useState<OssieOntology>(() => initialDataRef.current!.model);
    const [nodePositions, setNodePositions] = useState<Record<string, { x: number; y: number }>>(
        () => initialDataRef.current!.positions
    );
    const modelWithPositions = useMemo(
        () => attachPositionsToModel(ontologyModel, nodePositions),
        [ontologyModel, nodePositions]
    );

    const [sidePanelOpen, setSidePanelOpen] = useState(false);
    const [isExpandedView, setIsExpandedView] = useState(false);
    const [conceptDialogOpen, setConceptDialogOpen] = useState(false);
    const [editingConcept, setEditingConcept] = useState<OssieConcept | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleLoadFromFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const text = await file.text();
            const lowerName = file.name.toLowerCase();
            const baseName = file.name.replace(/\.(ya?ml|json|ttl|owl|rdf|xml)$/i, '') || 'imported_ontology';

            let sanitized: OssieOntology;
            let loadedPositions: Record<string, { x: number; y: number }> = {};

            if (lowerName.endsWith('.ttl')) {
                const linkml = turtleToLinkml(text, baseName);
                const projected = linkmlToOssie(linkml);
                sanitized = sanitizeOssieOntology(projected.model);
                loadedPositions = projected.positions;
            } else if (
                lowerName.endsWith('.owl') ||
                lowerName.endsWith('.rdf') ||
                lowerName.endsWith('.xml') ||
                text.trimStart().startsWith('<')
            ) {
                const linkml = rdfXmlToLinkml(text, baseName);
                const projected = linkmlToOssie(linkml);
                sanitized = sanitizeOssieOntology(projected.model);
                loadedPositions = projected.positions;
            } else {
                const parsed = YAML.parse(text);
                if (isLinkmlSchema(parsed)) {
                    const linkml = sanitizeLinkmlSchema(parsed);
                    const projected = linkmlToOssie(linkml);
                    sanitized = sanitizeOssieOntology(projected.model);
                    loadedPositions = projected.positions;
                } else if (isOssieOntology(parsed)) {
                    sanitized = sanitizeOssieOntology(parsed);
                    loadedPositions = extractPositionsFromModel(sanitized);
                } else {
                    alert('Invalid ontology file. Supported formats: LinkML (.yaml/.json), Apache Ossie (.yaml/.json), OWL Turtle (.ttl), and RDF/XML (.owl/.rdf).');
                    return;
                }
            }

            const loadedName = sanitized.name || baseName;
            sanitized.name = loadedName;
            saveSemanticModel(loadedName, sanitized, loadedPositions);
            setSavedModelNames(getSavedModelNames());
            setOntologyModel(sanitized);
            setNodePositions(loadedPositions);
            setSelectedConceptName(null);
            setSelectedRelationship(null);
            setSidePanelOpen(false);
            setTimeout(() => {
                rfInstanceRef.current?.fitView({ padding: 0.2, duration: 600 });
            }, 100);
        } catch (err) {
            alert(`Failed to load ontology file: ${err instanceof Error ? err.message : String(err)}`);
        }
    }, []);

    const [relationshipDialogOpen, setRelationshipDialogOpen] = useState(false);
    const [activeConceptForRel, setActiveConceptForRel] = useState<string | null>(null);
    const [editingRelationship, setEditingRelationship] = useState<OssieRelationship | null>(null);

    // Concept & Relationship Selection & Side Panel State
    const [selectedConceptName, setSelectedConceptName] = useState<string | null>(null);
    const [selectedRelationship, setSelectedRelationship] = useState<SelectedRelationshipInfo | null>(null);
    const [sidePanelViewMode, setSidePanelViewMode] = useState<'visual' | 'yaml'>('visual');

    const handleSelectConcept = useCallback((conceptName: string | null) => {
        setSelectedConceptName(conceptName);
        setSelectedRelationship(null);
        if (conceptName) {
            setSidePanelViewMode('visual');
            setSidePanelOpen(true);
        }
    }, []);

    const handleSelectRelationship = useCallback((sourceConcept: string, relName: string) => {
        setSelectedConceptName(null);
        setSelectedRelationship({ sourceConcept, relationshipName: relName });
        setSidePanelViewMode('visual');
        setSidePanelOpen(true);
    }, []);

    const handleCloseSidePanel = useCallback(() => {
        setSidePanelOpen(false);
        setSelectedConceptName(null);
        setSelectedRelationship(null);
    }, []);

    // Unsaved changes tracking for Concept side panel
    const conceptDirtyStateRef = useRef<{
        isDirty: boolean;
        saveFn: () => boolean;
        conceptName: string;
    }>({ isDirty: false, saveFn: () => true, conceptName: '' });

    const handleConceptDirtyChange = useCallback(
        (isDirty: boolean, saveFn: () => boolean, conceptName: string) => {
            conceptDirtyStateRef.current = { isDirty, saveFn, conceptName };
        },
        []
    );

    const [unsavedChangesDialogOpen, setUnsavedChangesDialogOpen] = useState(false);
    const pendingActionRef = useRef<(() => void) | null>(null);

    const executeWithDirtyCheck = useCallback((action: () => void) => {
        if (conceptDirtyStateRef.current.isDirty) {
            pendingActionRef.current = action;
            setUnsavedChangesDialogOpen(true);
        } else {
            action();
        }
    }, []);

    // UI state for model dropdown menu, save dialog, and snackbar notifications
    const [modelMenuAnchor, setModelMenuAnchor] = useState<null | HTMLElement>(null);
    const [saveDialogOpen, setSaveDialogOpen] = useState(false);
    const [isNewModelDialog, setIsNewModelDialog] = useState(false);
    const [snackbarMsg, setSnackbarMsg] = useState<string | null>(null);

    // Persist model and positions to localStorage under the active model name
    const isInitialMount = useRef(true);
    useEffect(() => {
        if (isInitialMount.current) {
            isInitialMount.current = false;
            return;
        }
        saveSemanticModel(currentModelName, ontologyModel, nodePositions);
    }, [currentModelName, ontologyModel, nodePositions]);

    // Entity concepts are rendered as canvas nodes
    const entityConcepts = useMemo(() => {
        return (ontologyModel.ontology || []).filter((c) => c.type !== 'ValueType');
    }, [ontologyModel.ontology]);

    const entityNamesSet = useMemo(() => {
        const set = new Set<string>();
        for (const c of entityConcepts) {
            set.add(c.concept);
            if (c.id) set.add(c.id);
        }
        return set;
    }, [entityConcepts]);

    // Total inter-entity relationships count
    const totalEntityRelationships = useMemo(() => {
        let count = 0;
        for (const c of entityConcepts) {
            for (const r of c.relationships || []) {
                const target = r.roles?.[0]?.concept || c.concept;
                if (entityNamesSet.has(target)) {
                    count++;
                }
            }
        }
        return count;
    }, [entityConcepts, entityNamesSet]);

    // Concept Node Handlers
    const handleEditConcept = useCallback((concept: OssieConcept) => {
        handleSelectConcept(concept.concept);
    }, [handleSelectConcept]);

    const handleDeleteConcept = useCallback((conceptName: string) => {
        if (selectedConceptName === conceptName) {
            setSelectedConceptName(null);
        }
        setOntologyModel((prev) => ({
            ...prev,
            ontology: prev.ontology
                .filter((c) => c.concept !== conceptName && c.id !== conceptName)
                .map((c) => ({
                    ...c,
                    relationships: (c.relationships || []).filter(
                        (r) => !r.roles?.some((role) => role.concept === conceptName)
                    ),
                })),
        }));
    }, [selectedConceptName]);

    // Save Concept (Add or Edit)
    const handleSaveConcept = useCallback((savedConcept: OssieConcept, oldConceptName?: string) => {
        const conceptId = savedConcept.id || toSnakeCase(savedConcept.concept);
        const normalizedConcept: OssieConcept = {
            ...savedConcept,
            id: conceptId,
        };

        const origName = oldConceptName || editingConcept?.concept;
        const origId = editingConcept?.id;

        const exists = ontologyModel.ontology.some(
            (c) => c.concept === normalizedConcept.concept || (c.id && c.id === normalizedConcept.id) ||
                   (origName && (c.concept === origName || (c.id && c.id === origName)))
        );
        const isRenaming = Boolean(
            origName &&
            (origName !== normalizedConcept.concept || (origId && origId !== normalizedConcept.id))
        );

        // When adding a new concept, place it at the bottom-left of the current visible frame
        // so the user can easily locate and drag it to their target destination
        if (!exists && !isRenaming) {
            let newPos = { x: 80, y: 500 };
            if (rfInstanceRef.current && reactFlowWrapperRef.current) {
                const rect = reactFlowWrapperRef.current.getBoundingClientRect();
                const clientX = rect.left + 80;
                const clientY = rect.bottom - (isExpandedView ? 160 : 100);
                newPos = rfInstanceRef.current.screenToFlowPosition({
                    x: clientX,
                    y: clientY,
                });
            } else if (rfInstanceRef.current) {
                newPos = rfInstanceRef.current.screenToFlowPosition({
                    x: 80,
                    y: window.innerHeight - (isExpandedView ? 160 : 100),
                });
            }

            // Stagger slightly if another node already occupies this space
            let finalX = newPos.x;
            let finalY = newPos.y;
            let attempts = 0;
            while (attempts < 8) {
                const isOccupied = Object.values(nodePositions).some(
                    (p) => Math.hypot(p.x - finalX, p.y - finalY) < 40
                );
                if (!isOccupied) break;
                finalX += 28;
                finalY -= 28;
                attempts++;
            }
            const targetPos = { x: Math.round(finalX), y: Math.round(finalY) };

            setNodePositions((pos) => ({
                ...pos,
                [normalizedConcept.concept]: targetPos,
                ...(conceptId ? { [conceptId]: targetPos } : {}),
            }));
            setSnackbarMsg(`Added concept "${normalizedConcept.concept}" at bottom left`);
        }

        setOntologyModel((prev) => {
            if (isRenaming && (selectedConceptName === origName || (origId && selectedConceptName === origId))) {
                setSelectedConceptName(normalizedConcept.concept);
            }

            let updatedOntology: OssieConcept[];
            if (isRenaming && origName) {
                const oldName = origName;
                const newName = normalizedConcept.concept;
                const oldId = origId;
                updatedOntology = prev.ontology.map((c) => {
                    if (c.concept === oldName || (oldId && c.id === oldId)) {
                        return normalizedConcept;
                    }
                    if (c.relationships) {
                        return {
                            ...c,
                            relationships: c.relationships.map((r) => ({
                                ...r,
                                roles: r.roles?.map((role) =>
                                    role.concept === oldName || (oldId && role.concept === oldId)
                                        ? { ...role, concept: newName }
                                        : role
                                ),
                            })),
                        };
                    }
                    return c;
                });
                // Rename in position map
                setNodePositions((pos) => {
                    const posKey = pos[oldName] ? oldName : (oldId && pos[oldId] ? oldId : null);
                    if (!posKey) return pos;
                    const next = { ...pos, [newName]: pos[posKey] };
                    if (posKey !== newName) delete next[posKey];
                    return next;
                });
            } else if (exists) {
                updatedOntology = prev.ontology.map((c) =>
                    c.concept === normalizedConcept.concept || (c.id && c.id === normalizedConcept.id) ||
                    (origName && (c.concept === origName || (c.id && c.id === origName)))
                        ? normalizedConcept
                        : c
                );
            } else {
                updatedOntology = [...prev.ontology, normalizedConcept];
            }

            return {
                ...prev,
                ontology: updatedOntology,
            };
        });
        setEditingConcept(null);
    }, [editingConcept, selectedConceptName, ontologyModel.ontology, isExpandedView, nodePositions]);

    // Relationship Handlers
    const handleOpenAddRelationship = useCallback((conceptName: string) => {
        setActiveConceptForRel(conceptName);
        setEditingRelationship(null);
        setRelationshipDialogOpen(true);
    }, []);

    const handleDeleteRelationship = useCallback(
        (sourceConcept: string, relName: string) => {
            setOntologyModel((prev) => ({
                ...prev,
                ontology: prev.ontology.map((c) => {
                    if (c.concept !== sourceConcept) return c;
                    return {
                        ...c,
                        relationships: (c.relationships || []).filter((r) => r.name !== relName),
                    };
                }),
            }));

            if (
                selectedRelationship &&
                selectedRelationship.sourceConcept === sourceConcept &&
                selectedRelationship.relationshipName === relName
            ) {
                setSelectedRelationship(null);
                setSelectedConceptName(sourceConcept);
            }
            setSnackbarMsg(`Deleted relationship "${relName}"`);
        },
        [selectedRelationship]
    );

    const handleSaveRelationship = useCallback(
        (sourceConcept: string, relationship: OssieRelationship, oldRelationshipName?: string) => {
            setOntologyModel((prev) => ({
                ...prev,
                ontology: prev.ontology.map((c) => {
                    if (c.concept !== sourceConcept) return c;
                    const existingRels = c.relationships || [];
                    const searchName = oldRelationshipName || relationship.name;
                    const idx = existingRels.findIndex((r) => r.name === searchName);
                    let updatedRels: OssieRelationship[];
                    if (idx >= 0) {
                        updatedRels = existingRels.map((r, i) => (i === idx ? relationship : r));
                    } else {
                        updatedRels = [...existingRels, relationship];
                    }
                    return {
                        ...c,
                        relationships: updatedRels,
                    };
                }),
            }));

            if (selectedRelationship && selectedRelationship.sourceConcept === sourceConcept) {
                setSelectedRelationship({
                    sourceConcept,
                    relationshipName: relationship.name,
                });
            }
            setSnackbarMsg(`Updated relationship "${relationship.name}"`);
        },
        [selectedRelationship]
    );

    // Build React Flow Nodes & Edges from Ossie Ontology Model
    const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

    const handleCustomNodesChange = useCallback(
        (changes: NodeChange<Node>[]) => {
            onNodesChange(changes);
            for (const change of changes) {
                if (change.type === 'position' && change.position && change.dragging === false) {
                    setNodePositions((prev) => ({
                        ...prev,
                        [change.id]: change.position!,
                    }));
                }
            }
        },
        [onNodesChange]
    );

    useEffect(() => {
        setNodes((currentNodes) => {
            const nodeMap = new Map(currentNodes.map((n) => [n.id, n]));

            return entityConcepts.map((conceptObj, idx) => {
                const existing = nodeMap.get(conceptObj.concept);
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                const defaultX = nodePositions[conceptObj.concept]?.x ?? (conceptObj.id ? nodePositions[conceptObj.id]?.x : undefined) ?? (80 + col * 340);
                const defaultY = nodePositions[conceptObj.concept]?.y ?? (conceptObj.id ? nodePositions[conceptObj.id]?.y : undefined) ?? (100 + row * 260);

                const nodeData: ConceptNodeData = {
                    conceptObj,
                    isExpandedView,
                    entityNames: entityNamesSet,
                    onEditConcept: handleEditConcept,
                    onDeleteConcept: handleDeleteConcept,
                    onAddRelationship: handleOpenAddRelationship,
                    onDeleteRelationship: handleDeleteRelationship,
                    onSelectConcept: handleSelectConcept,
                    isSelected: selectedConceptName === conceptObj.concept || (conceptObj.id && selectedConceptName === conceptObj.id),
                };

                return {
                    id: conceptObj.concept,
                    type: 'conceptNode',
                    position: existing ? existing.position : { x: defaultX, y: defaultY },
                    data: nodeData,
                };
            });
        });
    }, [
        entityConcepts,
        entityNamesSet,
        isExpandedView,
        handleEditConcept,
        handleDeleteConcept,
        handleOpenAddRelationship,
        handleDeleteRelationship,
        handleSelectConcept,
        selectedConceptName,
        nodePositions,
        setNodes,
    ]);

    useEffect(() => {
        const newEdges: Edge[] = [];

        for (const conceptObj of entityConcepts) {
            const relationships = conceptObj.relationships || [];
            for (const rel of relationships) {
                const targetConcept = rel.roles?.[0]?.concept || conceptObj.concept;
                if (!entityNamesSet.has(targetConcept)) {
                    continue;
                }

                const isSelected = Boolean(
                    selectedRelationship &&
                    selectedRelationship.sourceConcept === conceptObj.concept &&
                    selectedRelationship.relationshipName === rel.name
                );

                const card = getMultiplicityCardinality(rel.multiplicity);

                newEdges.push({
                    id: `edge-${conceptObj.concept}-${targetConcept}-${rel.name}`,
                    source: conceptObj.concept,
                    target: targetConcept,
                    type: 'ontologyEdge',
                    label: rel.name,
                    animated: false,
                    data: {
                        isExpandedView,
                        verbalizes: rel.verbalizes,
                        multiplicity: rel.multiplicity,
                        requires: rel.requires,
                        sourceCardinality: card.source,
                        targetCardinality: card.target,
                        cardinalityNotation: card.notation,
                        isSelected,
                        onSelectRelationship: handleSelectRelationship,
                    },
                    markerEnd: {
                        type: MarkerType.ArrowClosed,
                        color: isSelected ? '#3b82f6' : (isDark ? '#94a3b8' : '#8da4be'),
                        width: isSelected ? 16 : 14,
                        height: isSelected ? 16 : 14,
                    },
                    style: {
                        stroke: isSelected ? '#3b82f6' : (isDark ? '#94a3b8' : '#8da4be'),
                        strokeWidth: isSelected ? 2.5 : 1.6,
                    },
                });
            }

            // Render inheritance (extends) edges between EntityType concepts
            for (const parentConcept of conceptObj.extends || []) {
                if (!entityNamesSet.has(parentConcept)) continue;
                newEdges.push({
                    id: `extends-${conceptObj.concept}-${parentConcept}`,
                    source: conceptObj.concept,
                    target: parentConcept,
                    type: 'ontologyEdge',
                    label: 'extends',
                    animated: false,
                    data: {
                        isExpandedView,
                        verbalizes: [`{${conceptObj.concept}} extends {${parentConcept}}`],
                        isSelected: false,
                        onSelectRelationship: handleSelectRelationship,
                    },
                    markerEnd: {
                        type: MarkerType.ArrowClosed,
                        color: isDark ? '#94a3b8' : '#8da4be',
                        width: 14,
                        height: 14,
                    },
                    style: {
                        stroke: isDark ? '#94a3b8' : '#8da4be',
                        strokeWidth: 1.6,
                        strokeDasharray: '6 4',
                    },
                });
            }
        }

        setEdges(newEdges);
    }, [
        entityConcepts,
        entityNamesSet,
        isExpandedView,
        isDark,
        setEdges,
        selectedRelationship,
        handleSelectRelationship,
    ]);

    // Track the originating node when the user initiates a connection drag
    const connectStartRef = useRef<{ nodeId: string | null; handleId: string | null } | null>(null);

    const onConnectStart: OnConnectStart = useCallback((_event, params) => {
        connectStartRef.current = {
            nodeId: params.nodeId,
            handleId: params.handleId,
        };
    }, []);

    const onConnectEnd: OnConnectEnd = useCallback(() => {
        setTimeout(() => {
            connectStartRef.current = null;
        }, 120);
    }, []);

    // Handle user drawing a connection between two concepts
    const onConnect = useCallback(
        (connection: Connection) => {
            if (!connection.source || !connection.target) {
                return;
            }

            // Always ensure the concept where the drag started is the source,
            // and the concept where the connector was dropped is the target,
            // so the arrow ALWAYS points to the target concept.
            const startNodeId = connectStartRef.current?.nodeId;
            let fromConcept: string;
            let toConcept: string;

            if (startNodeId && (connection.source === startNodeId || connection.target === startNodeId)) {
                fromConcept = startNodeId;
                toConcept = connection.source === startNodeId ? connection.target : connection.source;
            } else {
                fromConcept = connection.source;
                toConcept = connection.target;
            }

            setOntologyModel((prev) => {
                const sourceComp = prev.ontology.find((c) => c.concept === fromConcept);
                if (!sourceComp) return prev;

                const baseRelName = fromConcept === toConcept
                    ? 'self_related'
                    : `relates_to_${toSnakeCase(toConcept)}`;

                let relName = baseRelName;
                let counter = 1;
                while (sourceComp.relationships?.some((r) => r.name === relName)) {
                    relName = `${baseRelName}_${counter++}`;
                }

                const newRel: OssieRelationship = {
                    name: relName,
                    roles: [{ concept: toConcept }],
                    multiplicity: 'ManyToOne',
                    verbalizes: [`{${fromConcept}} relates to {${toConcept}}`],
                    description: `Relationship connecting ${fromConcept} to ${toConcept}`,
                };

                return {
                    ...prev,
                    ontology: prev.ontology.map((c) => {
                        if (c.concept !== fromConcept) return c;
                        return {
                            ...c,
                            relationships: [...(c.relationships || []), newRel],
                        };
                    }),
                };
            });

            setSnackbarMsg(`Connected ${fromConcept} → ${toConcept}`);
        },
        []
    );

    const handleReverseRelationshipDirection = useCallback(
        (currentSource: string, relName: string) => {
            let targetConceptName: string | null = null;
            setOntologyModel((prev) => {
                const src = prev.ontology.find((c) => c.concept === currentSource);
                const rel = src?.relationships?.find((r) => r.name === relName);
                if (!src || !rel) return prev;
                const newSource = rel.roles?.[0]?.concept;
                if (!newSource || newSource === currentSource) return prev;

                targetConceptName = newSource;
                const swappedRel: OssieRelationship = {
                    ...rel,
                    roles: [{ concept: currentSource }],
                    verbalizes: [`{${newSource}} relates to {${currentSource}}`],
                    description: rel.description
                        ? `Relationship connecting ${newSource} to ${currentSource}`
                        : undefined,
                };

                return {
                    ...prev,
                    ontology: prev.ontology.map((c) => {
                        if (c.concept === currentSource) {
                            return {
                                ...c,
                                relationships: (c.relationships || []).filter((r) => r.name !== relName),
                            };
                        }
                        if (c.concept === newSource) {
                            return {
                                ...c,
                                relationships: [...(c.relationships || []), swappedRel],
                            };
                        }
                        return c;
                    }),
                };
            });

            if (targetConceptName) {
                setSelectedRelationship({
                    sourceConcept: targetConceptName,
                    relationshipName: relName,
                });
                setSnackbarMsg(`Reversed direction: now pointing from ${targetConceptName} → ${currentSource}`);
            }
        },
        []
    );

    // Edge deletion handler
    const onEdgesDelete = useCallback((deletedEdges: Edge[]) => {
        setOntologyModel((prev) => {
            const toDelete = new Set(deletedEdges.map((e) => e.id));
            return {
                ...prev,
                ontology: prev.ontology.map((c) => {
                    if (!c.relationships) return c;
                    return {
                        ...c,
                        relationships: c.relationships.filter((rel) => {
                            const target = rel.roles?.[0]?.concept || c.concept;
                            const edgeId = `edge-${c.concept}-${target}-${rel.name}`;
                            return !toDelete.has(edgeId);
                        }),
                    };
                }),
            };
        });
    }, []);

    // Apply a loaded or new model directly to state, React Flow nodes and edges
    const applyModel = useCallback(
        (targetName: string, targetModel: OssieOntology, targetPositions: Record<string, { x: number; y: number }>) => {
            setCurrentModelName(targetName);
            setSelectedConceptName(null);
            setSelectedRelationship(null);
            setOntologyModel(targetModel);
            setNodePositions(targetPositions);

            const entities = (targetModel.ontology || []).filter((c) => c.type !== 'ValueType');
            const entityNames = new Set(entities.map((c) => c.concept));
            const initialNodes: Node[] = entities.map((conceptObj, idx) => {
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                const defaultX = targetPositions[conceptObj.concept]?.x ?? (80 + col * 340);
                const defaultY = targetPositions[conceptObj.concept]?.y ?? (100 + row * 260);

                return {
                    id: conceptObj.concept,
                    type: 'conceptNode',
                    position: { x: defaultX, y: defaultY },
                    data: {
                        conceptObj,
                        isExpandedView,
                        entityNames,
                        onEditConcept: handleEditConcept,
                        onDeleteConcept: handleDeleteConcept,
                        onAddRelationship: handleOpenAddRelationship,
                        onDeleteRelationship: handleDeleteRelationship,
                        onSelectConcept: handleSelectConcept,
                        isSelected: false,
                    },
                };
            });
            setNodes(initialNodes);

            const targetEdges: Edge[] = [];
            for (const conceptObj of entities) {
                for (const rel of conceptObj.relationships || []) {
                    const targetConcept = rel.roles?.[0]?.concept || conceptObj.concept;
                    if (!entityNames.has(targetConcept)) continue;
                    const card = getMultiplicityCardinality(rel.multiplicity);
                    targetEdges.push({
                        id: `edge-${conceptObj.concept}-${targetConcept}-${rel.name}`,
                        source: conceptObj.concept,
                        target: targetConcept,
                        type: 'ontologyEdge',
                        label: rel.name,
                        animated: false,
                        data: {
                            isExpandedView,
                            verbalizes: rel.verbalizes,
                            multiplicity: rel.multiplicity,
                            sourceCardinality: card.source,
                            targetCardinality: card.target,
                            cardinalityNotation: card.notation,
                            isSelected: false,
                            onSelectRelationship: handleSelectRelationship,
                        },
                        markerEnd: {
                            type: MarkerType.ArrowClosed,
                            color: isDark ? '#94a3b8' : '#8da4be',
                            width: 14,
                            height: 14,
                        },
                        style: {
                            stroke: isDark ? '#94a3b8' : '#8da4be',
                            strokeWidth: 1.6,
                        },
                    });
                }
            }
            setEdges(targetEdges);

            setTimeout(() => {
                if (rfInstanceRef.current) {
                    rfInstanceRef.current.fitView({ padding: 0.2, duration: 600 });
                }
            }, 100);
        },
        [
            isExpandedView,
            handleEditConcept,
            handleDeleteConcept,
            handleOpenAddRelationship,
            handleDeleteRelationship,
            isDark,
            setNodes,
            setEdges,
        ]
    );

    // Switch to another saved model
    const handleSwitchModel = useCallback(
        (targetName: string) => {
            setModelMenuAnchor(null);
            if (targetName === currentModelName) return;
            const { model: loadedModel, positions: loadedPositions } = loadSemanticModel(targetName);
            applyModel(targetName, loadedModel, loadedPositions);
            setSnackbarMsg(`Switched to "${targetName}"`);
        },
        [currentModelName, applyModel]
    );

    // Save current model in place
    const handleSaveModel = useCallback(() => {
        saveSemanticModel(currentModelName, ontologyModel, nodePositions);
        setSavedModelNames(getSavedModelNames());
        setSnackbarMsg(`Model "${currentModelName}" saved successfully`);
    }, [currentModelName, ontologyModel, nodePositions]);

    // Keyboard shortcut for saving (Ctrl+S / Cmd+S)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 's') {
                e.preventDefault();
                handleSaveModel();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleSaveModel]);

    // Save current model under a new name ("Save As...")
    const handleSaveModelAs = useCallback(
        (newName: string, description?: string) => {
            const updatedModel: OssieOntology = {
                ...ontologyModel,
                name: newName,
                ...(description ? { description } : {}),
            };
            saveSemanticModel(newName, updatedModel, nodePositions);
            setSavedModelNames(getSavedModelNames());
            setCurrentModelName(newName);
            setOntologyModel(updatedModel);
            setSnackbarMsg(`Model saved as "${newName}"`);
        },
        [ontologyModel, nodePositions]
    );

    // Create a new empty model
    const handleCreateNewModel = useCallback(
        (newName: string, description?: string) => {
            const emptyModel = createEmptyOssieOntology(newName);
            if (description) {
                emptyModel.description = description;
            }
            const emptyPositions = {};
            saveSemanticModel(newName, emptyModel, emptyPositions);
            setSavedModelNames(getSavedModelNames());
            applyModel(newName, emptyModel, emptyPositions);
            setSnackbarMsg(`Created new model "${newName}"`);
        },
        [applyModel]
    );

    // Delete a model
    const handleDeleteModel = useCallback(
        (modelNameToDelete: string, e: React.MouseEvent) => {
            e.stopPropagation();
            const updatedNames = deleteSemanticModel(modelNameToDelete);
            setSavedModelNames(updatedNames);

            if (modelNameToDelete === currentModelName) {
                const nextModelName = updatedNames[0] || 'EcommerceOntology';
                const { model: loadedModel, positions: loadedPositions } = loadSemanticModel(nextModelName);
                applyModel(nextModelName, loadedModel, loadedPositions);
                setSnackbarMsg(`Deleted "${modelNameToDelete}". Switched to "${nextModelName}"`);
            } else {
                setSnackbarMsg(`Deleted model "${modelNameToDelete}"`);
            }
        },
        [currentModelName, applyModel]
    );

    // Load / Reset Sample Model
    const handleLoadSample = useCallback(() => {
        setIsExpandedView(false);
        const sampleModel = SAMPLE_OSSIE_ONTOLOGY;
        const samplePositions = SAMPLE_CONCEPT_POSITIONS;
        saveSemanticModel('EcommerceOntology', sampleModel, samplePositions);
        setSavedModelNames(getSavedModelNames());
        applyModel('EcommerceOntology', sampleModel, samplePositions);
        setSnackbarMsg('Loaded sample E-Commerce ontology');
    }, [applyModel]);

    // Clear Model
    const handleClear = useCallback(() => {
        const empty = createEmptyOssieOntology(currentModelName);
        setSelectedConceptName(null);
        setSelectedRelationship(null);
        setOntologyModel(empty);
        setNodes([]);
        setEdges([]);
        setSnackbarMsg(`Cleared all concepts from "${currentModelName}"`);
    }, [currentModelName, setNodes, setEdges]);

    const existingConceptNames = useMemo(() => {
        return (ontologyModel.ontology || []).map((c) => c.concept);
    }, [ontologyModel.ontology]);

    return (
        <Box
            sx={{
                width: '100%',
                height: '100%',
                position: 'relative',
                display: 'flex',
                bgcolor: isDark ? '#141414' : '#ffffff',
                overflow: 'hidden',
            }}
        >
            {/* React Flow Area */}
            <Box ref={reactFlowWrapperRef} sx={{ flexGrow: 1, height: '100%', position: 'relative' }}>
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={handleCustomNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onConnectStart={onConnectStart}
                    onConnectEnd={onConnectEnd}
                    connectionMode={ConnectionMode.Loose}
                    connectionLineType={ConnectionLineType.Straight}
                    connectionLineStyle={{
                        stroke: isDark ? '#60a5fa' : '#3b82f6',
                        strokeWidth: 2,
                        strokeDasharray: '5,5',
                    }}
                    onEdgesDelete={onEdgesDelete}
                    onNodeClick={(_event, node) => executeWithDirtyCheck(() => handleSelectConcept(node.id))}
                    onEdgeClick={(_event, edge) => {
                        if (edge.source && edge.label) {
                            executeWithDirtyCheck(() => handleSelectRelationship(edge.source, edge.label as string));
                        }
                    }}
                    onPaneClick={() => executeWithDirtyCheck(handleCloseSidePanel)}
                    nodeTypes={nodeTypes}
                    edgeTypes={edgeTypes}
                    colorMode={isDark ? 'dark' : 'light'}
                    onInit={(inst) => {
                        rfInstanceRef.current = inst;
                    }}
                    fitView
                    fitViewOptions={{ padding: 0.2 }}
                >
                    <Background
                        variant={BackgroundVariant.Dots}
                        gap={16}
                        size={1}
                        color={isDark ? '#333333' : '#e0e0e0'}
                    />
                    <Controls position="bottom-left" />

                    {/* Top Control Bar Panel */}
                    <Panel position="top-left">
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.5,
                                p: 1,
                                px: 1.8,
                                borderRadius: 2,
                                bgcolor: isDark ? 'rgba(30, 30, 30, 0.92)' : 'rgba(255, 255, 255, 0.92)',
                                backdropFilter: 'blur(8px)',
                                border: '1px solid',
                                borderColor: isDark ? '#333333' : '#e2e8f0',
                                boxShadow: 'var(--m3-elevation-2, 0 4px 12px rgba(0,0,0,0.1))',
                            }}
                        >
                            {/* Model Selector Dropdown */}
                            <Button
                                size="small"
                                onClick={(e) => setModelMenuAnchor(e.currentTarget)}
                                endIcon={<KeyboardArrowDownIcon sx={{ fontSize: '18px !important', ml: -0.5 }} />}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    py: 0.4,
                                    px: 1.2,
                                    borderRadius: 1.5,
                                    textTransform: 'none',
                                    textAlign: 'left',
                                    color: isDark ? '#ffffff' : '#0f172a',
                                    border: '1px solid',
                                    borderColor: Boolean(modelMenuAnchor)
                                        ? '#3b82f6'
                                        : isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0',
                                    bgcolor: Boolean(modelMenuAnchor)
                                        ? (isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(59, 130, 246, 0.08)')
                                        : (isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)'),
                                    '&:hover': {
                                        bgcolor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.04)',
                                        borderColor: '#3b82f6',
                                    },
                                }}
                            >
                                <SchemaIcon sx={{ color: '#3b82f6', fontSize: 20 }} />
                                <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                    <Typography
                                        variant="subtitle2"
                                        sx={{
                                            fontWeight: 700,
                                            fontSize: '0.85rem',
                                            lineHeight: 1.2,
                                        }}
                                    >
                                        {currentModelName}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{ color: 'text.secondary', fontSize: '0.68rem', lineHeight: 1 }}
                                    >
                                        {entityConcepts.length} concepts • {totalEntityRelationships} relationships
                                    </Typography>
                                </Box>
                            </Button>

                            {/* Saved Models Dropdown Menu */}
                            <Menu
                                anchorEl={modelMenuAnchor}
                                open={Boolean(modelMenuAnchor)}
                                onClose={() => setModelMenuAnchor(null)}
                                slotProps={{
                                    paper: {
                                        sx: {
                                            minWidth: 260,
                                            borderRadius: 2,
                                            border: '1px solid',
                                            borderColor: isDark ? '#333333' : '#e2e8f0',
                                            bgcolor: isDark ? '#1e1e1e' : '#ffffff',
                                            boxShadow: 'var(--m3-elevation-3, 0 8px 24px rgba(0,0,0,0.15))',
                                            py: 0.5,
                                        },
                                    },
                                }}
                            >
                                <Box sx={{ px: 2, py: 1 }}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: 'text.secondary',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: 0.5,
                                        }}
                                    >
                                        Saved Models ({savedModelNames.length})
                                    </Typography>
                                </Box>

                                {savedModelNames.map((name) => {
                                    const isSelected = name === currentModelName;
                                    return (
                                        <MenuItem
                                            key={name}
                                            onClick={() => {
                                                setModelMenuAnchor(null);
                                                executeWithDirtyCheck(() => handleSwitchModel(name));
                                            }}
                                            selected={isSelected}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 1,
                                                py: 0.8,
                                                px: 2,
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, overflow: 'hidden' }}>
                                                {isSelected ? (
                                                    <CheckIcon sx={{ fontSize: 16, color: '#3b82f6' }} />
                                                ) : (
                                                    <Box sx={{ width: 16 }} />
                                                )}
                                                <Typography
                                                    variant="body2"
                                                    noWrap
                                                    sx={{
                                                        fontWeight: isSelected ? 700 : 500,
                                                        color: isSelected ? '#3b82f6' : (isDark ? '#e2e8f0' : '#1e293b'),
                                                    }}
                                                >
                                                    {name}
                                                </Typography>
                                            </Box>
                                            {savedModelNames.length > 1 && (
                                                <IconButton
                                                    size="small"
                                                    onClick={(e) => handleDeleteModel(name, e)}
                                                    title={`Delete "${name}"`}
                                                    sx={{
                                                        p: 0.4,
                                                        color: 'text.secondary',
                                                        '&:hover': { color: '#ef4444' },
                                                    }}
                                                >
                                                    <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                                                </IconButton>
                                            )}
                                        </MenuItem>
                                    );
                                })}

                                <Divider sx={{ my: 1 }} />

                                <MenuItem
                                    onClick={() => {
                                        setModelMenuAnchor(null);
                                        handleSaveModel();
                                    }}
                                    sx={{ gap: 1.5, py: 0.8, px: 2 }}
                                >
                                    <ListItemIcon sx={{ minWidth: 'auto', color: '#3b82f6' }}>
                                        <SaveIcon sx={{ fontSize: 18 }} />
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={
                                            <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>
                                                Save Model
                                            </Typography>
                                        }
                                    />
                                </MenuItem>

                                <MenuItem
                                    onClick={() => {
                                        setModelMenuAnchor(null);
                                        setIsNewModelDialog(false);
                                        setSaveDialogOpen(true);
                                    }}
                                    sx={{ gap: 1.5, py: 0.8, px: 2 }}
                                >
                                    <ListItemIcon sx={{ minWidth: 'auto', color: '#3b82f6' }}>
                                        <SaveAsIcon sx={{ fontSize: 18 }} />
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={
                                            <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>
                                                Save Model As... (Clone)
                                            </Typography>
                                        }
                                    />
                                </MenuItem>

                                <MenuItem
                                    onClick={() => {
                                        setModelMenuAnchor(null);
                                        setIsNewModelDialog(true);
                                        setSaveDialogOpen(true);
                                    }}
                                    sx={{ gap: 1.5, py: 0.8, px: 2 }}
                                >
                                    <ListItemIcon sx={{ minWidth: 'auto', color: '#10b981' }}>
                                        <AddBoxIcon sx={{ fontSize: 18 }} />
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={
                                            <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>
                                                New Model...
                                            </Typography>
                                        }
                                    />
                                </MenuItem>
                            </Menu>

                            <Tooltip title="View Apache Ossie ontology specification">
                                <Chip
                                    component="a"
                                    href="https://github.com/apache/ossie/blob/main/ontology/ontology.md"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    clickable
                                    size="small"
                                    label="LinkML"
                                    icon={<OpenInNewIcon sx={{ fontSize: '12px !important' }} />}
                                    sx={{
                                        height: 22,
                                        fontSize: '0.68rem',
                                        fontWeight: 600,
                                        bgcolor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#eff6ff',
                                        color: isDark ? '#93c5fd' : '#1d4ed8',
                                    }}
                                />
                            </Tooltip>

                            <Box sx={{ width: '1px', height: 24, bgcolor: 'divider', mx: 0.5 }} />

                            {/* Add Concept */}
                            <Button
                                size="small"
                                variant="contained"
                                startIcon={<AddIcon />}
                                onClick={() => {
                                    setEditingConcept(null);
                                    setConceptDialogOpen(true);
                                }}
                                sx={{
                                    bgcolor: '#3b82f6',
                                    color: '#ffffff',
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    fontSize: '0.78rem',
                                    '&:hover': { bgcolor: '#2563eb' },
                                }}
                            >
                                Add Concept
                            </Button>

                            {/* Expand / Contract View Toggle */}
                            <Tooltip title={isExpandedView ? 'Contract view to show only concept names and relationships' : 'Expand view to show properties, types, and identifiers'}>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={isExpandedView ? <UnfoldLessIcon /> : <UnfoldMoreIcon />}
                                    onClick={() => setIsExpandedView((prev) => !prev)}
                                    sx={{
                                        textTransform: 'none',
                                        fontSize: '0.78rem',
                                        borderColor: isDark ? '#444444' : '#cbd5e1',
                                        color: isDark ? '#ffffff' : '#334155',
                                        fontWeight: 600,
                                    }}
                                >
                                    {isExpandedView ? 'Contract' : 'Expand'}
                                </Button>
                            </Tooltip>

                            {/* Save Model Button (In-Place) */}
                            <Tooltip title={`Save changes in place to "${currentModelName}" (⌘S / Ctrl+S)`}>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<SaveIcon sx={{ color: '#3b82f6' }} />}
                                    onClick={handleSaveModel}
                                    sx={{
                                        textTransform: 'none',
                                        fontSize: '0.78rem',
                                        borderColor: isDark ? '#444444' : '#cbd5e1',
                                        color: isDark ? '#ffffff' : '#334155',
                                        fontWeight: 600,
                                    }}
                                >
                                    Save
                                </Button>
                            </Tooltip>

                            {/* Save Model As Button (Clone) */}
                            <Tooltip title="Clone or save current model under a new name">
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<SaveAsIcon sx={{ color: '#3b82f6' }} />}
                                    onClick={() => {
                                        setIsNewModelDialog(false);
                                        setSaveDialogOpen(true);
                                    }}
                                    sx={{
                                        textTransform: 'none',
                                        fontSize: '0.78rem',
                                        borderColor: isDark ? '#444444' : '#cbd5e1',
                                        color: isDark ? '#ffffff' : '#334155',
                                        fontWeight: 600,
                                    }}
                                >
                                    Save As...
                                </Button>
                            </Tooltip>

                            {/* New Model Button */}
                            <Tooltip title="Create a new empty semantic model">
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<AddBoxIcon sx={{ color: '#10b981' }} />}
                                    onClick={() => {
                                        setIsNewModelDialog(true);
                                        setSaveDialogOpen(true);
                                    }}
                                    sx={{
                                        textTransform: 'none',
                                        fontSize: '0.78rem',
                                        borderColor: isDark ? '#444444' : '#cbd5e1',
                                        color: isDark ? '#ffffff' : '#334155',
                                        fontWeight: 600,
                                    }}
                                >
                                    New Model
                                </Button>
                            </Tooltip>

                            {/* Load Sample Ontology */}
                            <Tooltip title="Load sample E-Commerce ontology conforming to Apache Ossie specification">
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<AutoAwesomeIcon sx={{ color: '#8b5cf6' }} />}
                                    onClick={handleLoadSample}
                                    sx={{
                                        textTransform: 'none',
                                        fontSize: '0.78rem',
                                        borderColor: isDark ? '#444444' : '#cbd5e1',
                                        color: isDark ? '#ffffff' : '#334155',
                                    }}
                                >
                                    Load Sample
                                </Button>
                            </Tooltip>

                            {/* Clear Canvas */}
                            {entityConcepts.length > 0 && (
                                <Tooltip title="Clear all concepts and relationships">
                                    <IconButton
                                        size="small"
                                        onClick={handleClear}
                                        sx={{
                                            color: 'text.secondary',
                                            '&:hover': { color: isDark ? '#f87171' : '#dc2626' },
                                        }}
                                    >
                                        <RestartAltIcon sx={{ fontSize: 18 }} />
                                    </IconButton>
                                </Tooltip>
                            )}

                            {/* Load Ontology from File */}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".yaml,.yml,.json,.ttl,.owl,.rdf,.xml"
                                onChange={handleLoadFromFile}
                                style={{ display: 'none' }}
                            />
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<UploadFileIcon />}
                                onClick={() => executeWithDirtyCheck(() => fileInputRef.current?.click())}
                                sx={{
                                    textTransform: 'none',
                                    fontSize: '0.78rem',
                                    color: isDark ? '#ffffff' : '#0f172a',
                                    borderColor: isDark ? '#444444' : '#cbd5e1',
                                }}
                            >
                                Load
                            </Button>

                            {/* View Ossie YAML Side Panel Toggle */}
                            <Button
                                size="small"
                                variant={sidePanelOpen && selectedConceptName === null && selectedRelationship === null ? 'contained' : 'outlined'}
                                startIcon={<CodeIcon />}
                                onClick={() => {
                                    executeWithDirtyCheck(() => {
                                        if (sidePanelOpen && selectedConceptName === null && selectedRelationship === null) {
                                            setSidePanelOpen(false);
                                        } else {
                                            setSelectedConceptName(null);
                                            setSelectedRelationship(null);
                                            setSidePanelViewMode('yaml');
                                            setSidePanelOpen(true);
                                        }
                                    });
                                }}
                                sx={{
                                    textTransform: 'none',
                                    fontSize: '0.78rem',
                                    bgcolor: sidePanelOpen && selectedConceptName === null && selectedRelationship === null ? (isDark ? '#333333' : '#e2e8f0') : 'transparent',
                                    color: isDark ? '#ffffff' : '#0f172a',
                                    borderColor: isDark ? '#444444' : '#cbd5e1',
                                }}
                            >
                                {sidePanelOpen && selectedConceptName === null && selectedRelationship === null ? 'Hide Model YAML' : 'View Model YAML'}
                            </Button>
                        </Box>
                    </Panel>

                </ReactFlow>

                {/* Empty Canvas Placeholder (rendered outside ReactFlow so ReactFlow's pan/zoom pane never blocks button clicks) */}
                {entityConcepts.length === 0 && (
                    <Box
                        onMouseDown={(e) => e.stopPropagation()}
                        sx={{
                            position: 'absolute',
                            top: '50%',
                            left: '50%',
                            transform: 'translate(-50%, -50%)',
                            textAlign: 'center',
                            p: 4,
                            maxWidth: 440,
                            borderRadius: 3,
                            bgcolor: isDark ? 'rgba(26, 26, 26, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                            backdropFilter: 'blur(10px)',
                            border: '1px dashed',
                            borderColor: isDark ? '#333333' : '#cbd5e1',
                            boxShadow: 'var(--m3-elevation-2, 0 4px 16px rgba(0,0,0,0.12))',
                            zIndex: 20,
                            pointerEvents: 'auto',
                        }}
                    >
                        <SchemaIcon sx={{ fontSize: 48, color: '#3b82f6', mb: 1, opacity: 0.85 }} />
                        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                            Build Your Semantic Ontology
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
                            Visually model entity and value type concepts, relationships, and multiplicity. Everything is automatically formatted and validated according to the Apache Ossie ontology specification.
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center' }}>
                            <Button
                                variant="contained"
                                startIcon={<AddIcon />}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingConcept(null);
                                    setConceptDialogOpen(true);
                                }}
                                sx={{ bgcolor: '#3b82f6', textTransform: 'none', fontWeight: 600 }}
                            >
                                Add First Concept
                            </Button>
                            <Button
                                variant="outlined"
                                startIcon={<AutoAwesomeIcon sx={{ color: '#8b5cf6' }} />}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleLoadSample();
                                }}
                                sx={{ textTransform: 'none' }}
                            >
                                Load Sample
                            </Button>
                        </Box>
                    </Box>
                )}
            </Box>

            {/* Ossie Spec / Concept / Relationship Side Panel */}
            <OssieSidePanel
                open={sidePanelOpen}
                model={modelWithPositions}
                selectedConceptName={selectedConceptName}
                selectedRelationship={selectedRelationship}
                viewMode={sidePanelViewMode}
                onViewModeChange={setSidePanelViewMode}
                initialViewMode={sidePanelViewMode}
                availableConcepts={existingConceptNames}
                onClose={() => executeWithDirtyCheck(handleCloseSidePanel)}
                onSelectConcept={(conceptName) => executeWithDirtyCheck(() => handleSelectConcept(conceptName))}
                onSelectRelationship={(rel) => {
                    if (rel) {
                        executeWithDirtyCheck(() => setSelectedRelationship(rel));
                    } else {
                        setSelectedRelationship(null);
                    }
                }}
                onEditConcept={handleEditConcept}
                onSaveConcept={handleSaveConcept}
                onAddRelationship={handleOpenAddRelationship}
                onSaveRelationship={handleSaveRelationship}
                onDeleteRelationship={handleDeleteRelationship}
                onReverseRelationshipDirection={handleReverseRelationshipDirection}
                onDirtyChange={handleConceptDirtyChange}
            />

            {/* Concept Add / Edit Dialog */}
            <ConceptDialog
                open={conceptDialogOpen}
                initialConcept={editingConcept}
                existingNames={existingConceptNames}
                onClose={() => {
                    setConceptDialogOpen(false);
                    setEditingConcept(null);
                }}
                onSave={handleSaveConcept}
            />

            {/* Relationship Add / Edit Dialog */}
            <RelationshipDialog
                open={relationshipDialogOpen}
                sourceConcept={activeConceptForRel}
                initialRelationship={editingRelationship}
                availableConcepts={existingConceptNames}
                onClose={() => {
                    setRelationshipDialogOpen(false);
                    setActiveConceptForRel(null);
                    setEditingRelationship(null);
                }}
                onSave={handleSaveRelationship}
            />

            {/* Model Save / New Dialog */}
            <ModelSaveDialog
                open={saveDialogOpen}
                isNew={isNewModelDialog}
                initialName={isNewModelDialog ? 'NewOntology' : `${currentModelName}_Copy`}
                existingNames={savedModelNames}
                onClose={() => setSaveDialogOpen(false)}
                onSave={(name, desc) => {
                    if (isNewModelDialog) {
                        handleCreateNewModel(name, desc);
                    } else {
                        handleSaveModelAs(name, desc);
                    }
                }}
            />

            {/* Unsaved Concept Changes Modal */}
            <Dialog
                open={unsavedChangesDialogOpen}
                onClose={() => {
                    setUnsavedChangesDialogOpen(false);
                    pendingActionRef.current = null;
                }}
                maxWidth="xs"
                fullWidth
                slotProps={{
                    paper: {
                        sx: {
                            borderRadius: 3,
                            p: 0.5,
                        },
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
                    <WarningAmberIcon sx={{ color: '#f59e0b' }} />
                    <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.05rem' }}>
                        Save Concept Changes?
                    </Typography>
                </DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.6 }}>
                        You have unsaved changes to concept <strong>"{conceptDirtyStateRef.current.conceptName}"</strong>. Do you want to save them before closing?
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 2, pb: 1.5, gap: 1 }}>
                    <Button
                        size="small"
                        onClick={() => {
                            setUnsavedChangesDialogOpen(false);
                            pendingActionRef.current = null;
                        }}
                        sx={{ textTransform: 'none', color: 'text.secondary', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button
                        size="small"
                        color="error"
                        onClick={() => {
                            setUnsavedChangesDialogOpen(false);
                            conceptDirtyStateRef.current.isDirty = false;
                            const action = pendingActionRef.current;
                            pendingActionRef.current = null;
                            action?.();
                        }}
                        sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                        Discard
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        onClick={() => {
                            const success = conceptDirtyStateRef.current.saveFn();
                            if (success) {
                                const savedName = conceptDirtyStateRef.current.conceptName;
                                setUnsavedChangesDialogOpen(false);
                                conceptDirtyStateRef.current.isDirty = false;
                                setSnackbarMsg(`Concept "${savedName}" changes saved`);
                                const action = pendingActionRef.current;
                                pendingActionRef.current = null;
                                action?.();
                            }
                        }}
                        sx={{
                            textTransform: 'none',
                            bgcolor: '#3b82f6',
                            fontWeight: 600,
                            '&:hover': { bgcolor: '#2563eb' },
                        }}
                    >
                        Yes, Save Changes
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Notification Snackbar */}
            <Snackbar
                open={Boolean(snackbarMsg)}
                autoHideDuration={3000}
                onClose={() => setSnackbarMsg(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert
                    onClose={() => setSnackbarMsg(null)}
                    severity="success"
                    sx={{ width: '100%', boxShadow: 3 }}
                >
                    {snackbarMsg}
                </Alert>
            </Snackbar>
        </Box>
    );
});

SemanticsCanvas.displayName = 'SemanticsCanvas';

export const Semantics = memo(({ isExpanded }: SemanticsProps) => {
    return (
        <ReactFlowProvider>
            <SemanticsCanvas isExpanded={isExpanded} />
        </ReactFlowProvider>
    );
});

Semantics.displayName = 'Semantics';

export default Semantics;
