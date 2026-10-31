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
} from '@mui/material';
import {
    Add as AddIcon,
    Code as CodeIcon,
    RestartAlt as RestartAltIcon,
    AutoAwesome as AutoAwesomeIcon,
    Schema as SchemaIcon,
    OpenInNew as OpenInNewIcon,
    UnfoldMore as UnfoldMoreIcon,
    UnfoldLess as UnfoldLessIcon,
} from '@mui/icons-material';

import { useThemeContext } from '../../../ThemeContext';
import ConceptNode, { ConceptNodeData } from './ConceptNode';
import ConceptDialog from './ConceptDialog';
import { RelationshipDialog } from './RelationshipDialog';
import { OssieSidePanel } from './OssieSidePanel';
import OntologyEdge from './OntologyEdge';
import {
    OssieOntology,
    OssieConcept,
    OssieRelationship,
    createEmptyOssieOntology,
    SAMPLE_OSSIE_ONTOLOGY,
    SAMPLE_CONCEPT_POSITIONS,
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

const STORAGE_KEY = 'dmesh-semantics-ossie-ontology';
const POSITIONS_STORAGE_KEY = 'dmesh-semantics-concept-positions';

const SemanticsCanvas = memo(({ isExpanded: _isExpanded }: SemanticsProps) => {
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const rfInstanceRef = useRef<ReactFlowInstance | null>(null);

    // Initial Ontology Model State conforming to Apache Ossie ontology.json
    const [ontologyModel, setOntologyModel] = useState<OssieOntology>(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && Array.isArray(parsed.ontology)) {
                    const hasOldConcepts = parsed.ontology.some(
                        (c: { concept?: string }) =>
                            c.concept === 'B2C Customer' ||
                            c.concept === 'Article' ||
                            c.concept === 'Shipping Address'
                    );
                    if (!hasOldConcepts) {
                        return sanitizeOssieOntology(parsed);
                    }
                }
            }
        } catch (e) {
            console.warn('Could not load saved Ossie ontology from storage', e);
        }
        return SAMPLE_OSSIE_ONTOLOGY;
    });

    // Node Positions State (kept separate so saved ontology conforms strictly to ontology.json schema)
    const [nodePositions, setNodePositions] = useState<Record<string, { x: number; y: number }>>(() => {
        try {
            const saved = localStorage.getItem(POSITIONS_STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && parsed.Category && parsed.LineItem) {
                    return parsed;
                }
            }
        } catch (e) {
            console.warn('Could not load saved concept positions from storage', e);
        }
        return SAMPLE_CONCEPT_POSITIONS;
    });

    const [sidePanelOpen, setSidePanelOpen] = useState(false);
    const [isExpandedView, setIsExpandedView] = useState(false);
    const [conceptDialogOpen, setConceptDialogOpen] = useState(false);
    const [editingConcept, setEditingConcept] = useState<OssieConcept | null>(null);

    const [relationshipDialogOpen, setRelationshipDialogOpen] = useState(false);
    const [activeConceptForRel, setActiveConceptForRel] = useState<string | null>(null);
    const [editingRelationship, setEditingRelationship] = useState<OssieRelationship | null>(null);

    // Persist model changes to localStorage strictly sanitized to ossie ontology schema
    useEffect(() => {
        try {
            const sanitized = sanitizeOssieOntology(ontologyModel);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
        } catch (e) {
            console.warn('Could not persist Ossie ontology to storage', e);
        }
    }, [ontologyModel]);

    // Persist position changes to localStorage
    useEffect(() => {
        try {
            localStorage.setItem(POSITIONS_STORAGE_KEY, JSON.stringify(nodePositions));
        } catch (e) {
            console.warn('Could not persist concept positions to storage', e);
        }
    }, [nodePositions]);

    // Entity concepts are rendered as canvas nodes
    const entityConcepts = useMemo(() => {
        return (ontologyModel.ontology || []).filter((c) => c.type !== 'ValueType');
    }, [ontologyModel.ontology]);

    const entityNamesSet = useMemo(() => {
        return new Set(entityConcepts.map((c) => c.concept));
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
        setEditingConcept(concept);
        setConceptDialogOpen(true);
    }, []);

    const handleDeleteConcept = useCallback((conceptName: string) => {
        setOntologyModel((prev) => ({
            ...prev,
            ontology: prev.ontology
                .filter((c) => c.concept !== conceptName)
                .map((c) => ({
                    ...c,
                    relationships: (c.relationships || []).filter(
                        (r) => !r.roles?.some((role) => role.concept === conceptName)
                    ),
                })),
        }));
    }, []);

    // Save Concept (Add or Edit)
    const handleSaveConcept = useCallback((savedConcept: OssieConcept) => {
        setOntologyModel((prev) => {
            const exists = prev.ontology.some((c) => c.concept === savedConcept.concept);
            const isRenaming = editingConcept && editingConcept.concept !== savedConcept.concept;

            let updatedOntology: OssieConcept[];
            if (isRenaming) {
                const oldName = editingConcept.concept;
                const newName = savedConcept.concept;
                updatedOntology = prev.ontology.map((c) => {
                    if (c.concept === oldName) {
                        return savedConcept;
                    }
                    if (c.relationships) {
                        return {
                            ...c,
                            relationships: c.relationships.map((r) => ({
                                ...r,
                                roles: r.roles?.map((role) =>
                                    role.concept === oldName ? { ...role, concept: newName } : role
                                ),
                            })),
                        };
                    }
                    return c;
                });
                // Rename in position map
                setNodePositions((pos) => {
                    if (!pos[oldName]) return pos;
                    const next = { ...pos, [newName]: pos[oldName] };
                    delete next[oldName];
                    return next;
                });
            } else if (exists) {
                updatedOntology = prev.ontology.map((c) =>
                    c.concept === savedConcept.concept ? savedConcept : c
                );
            } else {
                updatedOntology = [...prev.ontology, savedConcept];
            }

            return {
                ...prev,
                ontology: updatedOntology,
            };
        });
        setEditingConcept(null);
    }, [editingConcept]);

    // Relationship Handlers
    const handleOpenAddRelationship = useCallback((conceptName: string) => {
        setActiveConceptForRel(conceptName);
        setEditingRelationship(null);
        setRelationshipDialogOpen(true);
    }, []);

    const handleDeleteRelationship = useCallback((sourceConcept: string, relName: string) => {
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
    }, []);

    const handleSaveRelationship = useCallback((sourceConcept: string, relationship: OssieRelationship) => {
        setOntologyModel((prev) => ({
            ...prev,
            ontology: prev.ontology.map((c) => {
                if (c.concept !== sourceConcept) return c;
                const existingRels = c.relationships || [];
                const idx = existingRels.findIndex((r) => r.name === relationship.name);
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
    }, []);

    // Build React Flow Nodes & Edges from Ossie Ontology Model
    const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

    const handleCustomNodesChange = useCallback(
        (changes: NodeChange<Node>[]) => {
            onNodesChange(changes);
            for (const change of changes) {
                if (change.type === 'position' && change.position) {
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
                const defaultX = nodePositions[conceptObj.concept]?.x ?? (80 + col * 340);
                const defaultY = nodePositions[conceptObj.concept]?.y ?? (100 + row * 260);

                const nodeData: ConceptNodeData = {
                    conceptObj,
                    isExpandedView,
                    entityNames: entityNamesSet,
                    onEditConcept: handleEditConcept,
                    onDeleteConcept: handleDeleteConcept,
                    onAddRelationship: handleOpenAddRelationship,
                    onDeleteRelationship: handleDeleteRelationship,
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

        setEdges(newEdges);
    }, [entityConcepts, entityNamesSet, isExpandedView, isDark, setEdges]);

    // Handle user drawing a connection between two concepts
    const onConnect = useCallback(
        (connection: Connection) => {
            if (!connection.source || !connection.target) {
                return;
            }

            const fromConcept = connection.source;
            const toConcept = connection.target;

            setOntologyModel((prev) => {
                const sourceComp = prev.ontology.find((c) => c.concept === fromConcept);
                if (!sourceComp) return prev;

                const baseRelName = fromConcept === toConcept
                    ? 'self_related'
                    : `relates_to_${toConcept.toLowerCase().replace(/\s+/g, '_')}`;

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

    // Load Sample Model
    const handleLoadSample = useCallback(() => {
        setIsExpandedView(false);
        setOntologyModel(SAMPLE_OSSIE_ONTOLOGY);
        setNodePositions(SAMPLE_CONCEPT_POSITIONS);

        const sampleEntities = SAMPLE_OSSIE_ONTOLOGY.ontology.filter((c) => c.type !== 'ValueType');
        const entityNames = new Set(sampleEntities.map((c) => c.concept));
        const initialNodes: Node[] = sampleEntities.map((conceptObj) => ({
            id: conceptObj.concept,
            type: 'conceptNode',
            position: SAMPLE_CONCEPT_POSITIONS[conceptObj.concept] || { x: 100, y: 100 },
            data: {
                conceptObj,
                isExpandedView: false,
                entityNames,
                onEditConcept: handleEditConcept,
                onDeleteConcept: handleDeleteConcept,
                onAddRelationship: handleOpenAddRelationship,
                onDeleteRelationship: handleDeleteRelationship,
            },
        }));
        setNodes(initialNodes);

        const sampleEdges: Edge[] = [];
        for (const conceptObj of sampleEntities) {
            for (const rel of conceptObj.relationships || []) {
                const targetConcept = rel.roles?.[0]?.concept || conceptObj.concept;
                if (!entityNames.has(targetConcept)) continue;
                sampleEdges.push({
                    id: `edge-${conceptObj.concept}-${targetConcept}-${rel.name}`,
                    source: conceptObj.concept,
                    target: targetConcept,
                    type: 'ontologyEdge',
                    label: rel.name,
                    animated: false,
                    data: {
                        isExpandedView: false,
                        verbalizes: rel.verbalizes,
                        multiplicity: rel.multiplicity,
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
        setEdges(sampleEdges);

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_OSSIE_ONTOLOGY));
            localStorage.setItem(POSITIONS_STORAGE_KEY, JSON.stringify(SAMPLE_CONCEPT_POSITIONS));
        } catch {
            // ignore
        }
        setTimeout(() => {
            if (rfInstanceRef.current) {
                rfInstanceRef.current.fitView({ padding: 0.2, duration: 600 });
            }
        }, 100);
    }, [
        handleEditConcept,
        handleDeleteConcept,
        handleOpenAddRelationship,
        handleDeleteRelationship,
        isDark,
        setNodes,
        setEdges,
    ]);

    // Clear Model
    const handleClear = useCallback(() => {
        setOntologyModel(createEmptyOssieOntology('enterprise_ontology'));
        setNodes([]);
        setEdges([]);
    }, [setNodes, setEdges]);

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
            <Box sx={{ flexGrow: 1, height: '100%', position: 'relative' }}>
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={handleCustomNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onEdgesDelete={onEdgesDelete}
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
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <SchemaIcon sx={{ color: '#3b82f6', fontSize: 22 }} />
                                <Box>
                                    <Typography
                                        variant="subtitle2"
                                        sx={{
                                            fontWeight: 700,
                                            fontSize: '0.85rem',
                                            color: isDark ? '#ffffff' : '#0f172a',
                                            lineHeight: 1.2,
                                        }}
                                    >
                                        {ontologyModel.name}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{ color: 'text.secondary', fontSize: '0.68rem' }}
                                    >
                                        {entityConcepts.length} concepts • {totalEntityRelationships} relationships
                                    </Typography>
                                </Box>
                            </Box>

                            <Tooltip title="View Apache Ossie ontology specification">
                                <Chip
                                    component="a"
                                    href="https://github.com/apache/ossie/blob/main/ontology/ontology.md"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    clickable
                                    size="small"
                                    label="Ossie v0.2.0.dev0"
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

                            {/* View Ossie YAML Side Panel Toggle */}
                            <Button
                                size="small"
                                variant={sidePanelOpen ? 'contained' : 'outlined'}
                                startIcon={<CodeIcon />}
                                onClick={() => setSidePanelOpen((prev) => !prev)}
                                sx={{
                                    textTransform: 'none',
                                    fontSize: '0.78rem',
                                    bgcolor: sidePanelOpen ? (isDark ? '#333333' : '#e2e8f0') : 'transparent',
                                    color: isDark ? '#ffffff' : '#0f172a',
                                    borderColor: isDark ? '#444444' : '#cbd5e1',
                                }}
                            >
                                {sidePanelOpen ? 'Hide Ossie YAML' : 'View Ossie YAML'}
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

            {/* Ossie Spec YAML Side Panel */}
            <OssieSidePanel
                open={sidePanelOpen}
                model={ontologyModel}
                onClose={() => setSidePanelOpen(false)}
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
