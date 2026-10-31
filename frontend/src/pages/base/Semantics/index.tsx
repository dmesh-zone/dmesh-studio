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
    addEdge,
    Connection,
    Edge,
    Node,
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
import FieldDialog from './FieldDialog';
import OssieSidePanel from './OssieSidePanel';
import OntologyEdge from './OntologyEdge';
import {
    OssieModel,
    OssieDataset,
    OssieField,
    OssieMetric,
    OssieRelationship,
    createEmptyOssieModel,
    SAMPLE_OSSIE_MODEL,
    SAMPLE_CONCEPT_POSITIONS,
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

const STORAGE_KEY = 'dmesh-semantics-ossie-model';

const SemanticsCanvas = memo(({ isExpanded: _isExpanded }: SemanticsProps) => {
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const rfInstanceRef = useRef<ReactFlowInstance | null>(null);

    // Initial Model State
    const [ossieModel, setOssieModel] = useState<OssieModel>(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && Array.isArray(parsed.datasets)) {
                    return parsed;
                }
            }
        } catch (e) {
            console.warn('Could not load saved Ossie model from storage', e);
        }
        return createEmptyOssieModel('enterprise_ontology');
    });

    const [sidePanelOpen, setSidePanelOpen] = useState(false);
    const [isExpandedView, setIsExpandedView] = useState(false);
    const [conceptDialogOpen, setConceptDialogOpen] = useState(false);
    const [editingDataset, setEditingDataset] = useState<OssieDataset | null>(null);
    const [fieldDialogOpen, setFieldDialogOpen] = useState(false);
    const [activeDatasetForField, setActiveDatasetForField] = useState<string | null>(null);

    // Persist model changes to localStorage
    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(ossieModel));
        } catch (e) {
            console.warn('Could not persist Ossie model to storage', e);
        }
    }, [ossieModel]);

    // Concept Node Handlers
    const handleEditConcept = useCallback((dataset: OssieDataset) => {
        setEditingDataset(dataset);
        setConceptDialogOpen(true);
    }, []);

    const handleDeleteConcept = useCallback((datasetName: string) => {
        setOssieModel((prev) => ({
            ...prev,
            datasets: prev.datasets.filter((d) => d.name !== datasetName),
            relationships: prev.relationships.filter(
                (r) => r.from !== datasetName && r.to !== datasetName
            ),
        }));
    }, []);

    const handleOpenAddField = useCallback((datasetName: string) => {
        setActiveDatasetForField(datasetName);
        setFieldDialogOpen(true);
    }, []);

    const handleDeleteField = useCallback((datasetName: string, fieldName: string) => {
        setOssieModel((prev) => ({
            ...prev,
            datasets: prev.datasets.map((d) => {
                if (d.name !== datasetName) return d;
                return {
                    ...d,
                    fields: (d.fields || []).filter((f) => f.name !== fieldName),
                    primary_key: (d.primary_key || []).filter((pk) => pk !== fieldName),
                };
            }),
        }));
    }, []);

    const handleDeleteMetric = useCallback((datasetName: string, metricName: string) => {
        setOssieModel((prev) => ({
            ...prev,
            datasets: prev.datasets.map((d) => {
                if (d.name !== datasetName) return d;
                return {
                    ...d,
                    metrics: (d.metrics || []).filter((m) => m.name !== metricName),
                };
            }),
        }));
    }, []);

    // Save Concept (Add or Edit)
    const handleSaveConcept = useCallback((dataset: OssieDataset) => {
        setOssieModel((prev) => {
            const exists = prev.datasets.some((d) => d.name === dataset.name);
            const isRenaming = editingDataset && editingDataset.name !== dataset.name;

            let updatedDatasets: OssieDataset[];
            if (isRenaming) {
                updatedDatasets = prev.datasets.map((d) =>
                    d.name === editingDataset.name ? dataset : d
                );
            } else if (exists) {
                updatedDatasets = prev.datasets.map((d) =>
                    d.name === dataset.name ? dataset : d
                );
            } else {
                updatedDatasets = [...prev.datasets, dataset];
            }

            // If renamed, update relationships too
            let updatedRelationships = prev.relationships;
            if (isRenaming) {
                updatedRelationships = prev.relationships.map((r) => ({
                    ...r,
                    from: r.from === editingDataset.name ? dataset.name : r.from,
                    to: r.to === editingDataset.name ? dataset.name : r.to,
                    name: r.name.replace(editingDataset.name, dataset.name),
                }));
            }

            return {
                ...prev,
                datasets: updatedDatasets,
                relationships: updatedRelationships,
            };
        });
    }, [editingDataset]);

    // Save Field
    const handleSaveField = useCallback((datasetName: string, field: OssieField) => {
        setOssieModel((prev) => ({
            ...prev,
            datasets: prev.datasets.map((d) => {
                if (d.name !== datasetName) return d;
                return {
                    ...d,
                    fields: [...(d.fields || []), field],
                };
            }),
        }));
    }, []);

    // Save Metric
    const handleSaveMetric = useCallback((datasetName: string, metric: OssieMetric) => {
        setOssieModel((prev) => ({
            ...prev,
            datasets: prev.datasets.map((d) => {
                if (d.name !== datasetName) return d;
                return {
                    ...d,
                    metrics: [...(d.metrics || []), metric],
                };
            }),
        }));
    }, []);

    // Build React Flow Nodes & Edges from Ossie Model
    const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

    useEffect(() => {
        setNodes((currentNodes) => {
            const nodeMap = new Map(currentNodes.map((n) => [n.id, n]));

            return ossieModel.datasets.map((dataset, idx) => {
                const existing = nodeMap.get(dataset.name);
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                const defaultX = SAMPLE_CONCEPT_POSITIONS[dataset.name]?.x ?? (80 + col * 380);
                const defaultY = SAMPLE_CONCEPT_POSITIONS[dataset.name]?.y ?? (100 + row * 380);

                const nodeData: ConceptNodeData = {
                    dataset,
                    isExpandedView,
                    onEditConcept: handleEditConcept,
                    onDeleteConcept: handleDeleteConcept,
                    onAddField: handleOpenAddField,
                    onDeleteField: handleDeleteField,
                    onDeleteMetric: handleDeleteMetric,
                };

                return {
                    id: dataset.name,
                    type: 'conceptNode',
                    position: existing ? existing.position : { x: defaultX, y: defaultY },
                    data: nodeData,
                };
            });
        });
    }, [
        ossieModel.datasets,
        isExpandedView,
        handleEditConcept,
        handleDeleteConcept,
        handleOpenAddField,
        handleDeleteField,
        handleDeleteMetric,
        setNodes,
    ]);

    useEffect(() => {
        const newEdges: Edge[] = ossieModel.relationships.map((rel) => {
            const displayLabel = rel.label || rel.description || (rel.from_columns?.length ? `${rel.from_columns.join(', ')} ➔ ${rel.to_columns.join(', ')}` : rel.name);
            return {
                id: `edge-${rel.from}-${rel.to}-${rel.name}`,
                source: rel.from,
                target: rel.to,
                sourceHandle: rel.sourceHandle,
                targetHandle: rel.targetHandle,
                type: 'ontologyEdge',
                label: displayLabel,
                animated: false,
                data: {
                    sourceCardinality: rel.sourceCardinality,
                    targetCardinality: rel.targetCardinality,
                    isExpandedView,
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
            };
        });

        setEdges(newEdges);
    }, [ossieModel.relationships, isExpandedView, isDark, setEdges]);

    // Handle user drawing a connection between two concepts
    const onConnect = useCallback(
        (connection: Connection) => {
            if (!connection.source || !connection.target) {
                return;
            }

            const fromName = connection.source;
            const toName = connection.target;

            setOssieModel((prev) => {
                const alreadyExists = prev.relationships.some(
                    (r) => r.from === fromName && r.to === toName && r.sourceHandle === connection.sourceHandle && r.targetHandle === connection.targetHandle
                );
                if (alreadyExists) return prev;

                const targetDataset = prev.datasets.find((d) => d.name === toName);
                const targetPk = targetDataset?.primary_key?.[0] || `${toName}_id`;

                const newRel: OssieRelationship = {
                    name: `${fromName}_to_${toName}_${Date.now()}`,
                    from: fromName,
                    to: toName,
                    from_columns: [targetPk],
                    to_columns: [targetPk],
                    sourceHandle: connection.sourceHandle || undefined,
                    targetHandle: connection.targetHandle || undefined,
                    label: fromName === toName ? 'is related to' : 'relates to',
                    description: `Relationship connecting ${fromName} to ${toName}`,
                };

                return {
                    ...prev,
                    relationships: [...prev.relationships, newRel],
                };
            });
        },
        []
    );

    // Edge deletion handler
    const onEdgesDelete = useCallback((deletedEdges: Edge[]) => {
        setOssieModel((prev) => {
            const edgeIds = new Set(deletedEdges.map((e) => e.id));
            return {
                ...prev,
                relationships: prev.relationships.filter(
                    (rel) => !edgeIds.has(`edge-${rel.from}-${rel.to}-${rel.name}`)
                ),
            };
        });
    }, []);

    // Load Sample Model
    const handleLoadSample = useCallback(() => {
        setIsExpandedView(false);
        setOssieModel(SAMPLE_OSSIE_MODEL);
        setNodes((_current) => {
            return SAMPLE_OSSIE_MODEL.datasets.map((dataset) => ({
                id: dataset.name,
                type: 'conceptNode',
                position: SAMPLE_CONCEPT_POSITIONS[dataset.name] || { x: 100, y: 100 },
                data: {
                    dataset,
                    isExpandedView: false,
                    onEditConcept: handleEditConcept,
                    onDeleteConcept: handleDeleteConcept,
                    onAddField: handleOpenAddField,
                    onDeleteField: handleDeleteField,
                    onDeleteMetric: handleDeleteMetric,
                },
            }));
        });
        setTimeout(() => {
            if (rfInstanceRef.current) {
                rfInstanceRef.current.fitView({ padding: 0.2, duration: 600 });
            }
        }, 100);
    }, [
        handleEditConcept,
        handleDeleteConcept,
        handleOpenAddField,
        handleDeleteField,
        handleDeleteMetric,
        setNodes,
    ]);

    // Clear Model
    const handleClear = useCallback(() => {
        setOssieModel(createEmptyOssieModel('enterprise_ontology'));
    }, []);

    // Active Dataset fields for the field dialog
    const activeDatasetObj = useMemo(() => {
        return ossieModel.datasets.find((d) => d.name === activeDatasetForField) || null;
    }, [ossieModel.datasets, activeDatasetForField]);

    const activeDatasetFieldNames = useMemo(() => {
        if (!activeDatasetObj) return [];
        const fNames = (activeDatasetObj.fields || []).map((f) => f.name);
        const mNames = (activeDatasetObj.metrics || []).map((m) => m.name);
        return [...fNames, ...mNames];
    }, [activeDatasetObj]);

    const existingConceptNames = useMemo(() => {
        return ossieModel.datasets.map((d) => d.name);
    }, [ossieModel.datasets]);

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
                    onNodesChange={onNodesChange}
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
                                        {ossieModel.name}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{ color: 'text.secondary', fontSize: '0.68rem' }}
                                    >
                                        {ossieModel.datasets.length} concepts • {ossieModel.relationships.length} relationships
                                    </Typography>
                                </Box>
                            </Box>

                            <Tooltip title="View Apache Ossie core metadata specification">
                                <Chip
                                    component="a"
                                    href="https://github.com/apache/ossie/blob/main/core-spec/spec.md"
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
                                    setEditingDataset(null);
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
                            <Tooltip title={isExpandedView ? "Contract view to show only concept names and relationships" : "Expand view to show fields, types, and metrics"}>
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
                            <Tooltip title="Load a sample E-Commerce ontology with datasets and relationships">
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
                            {ossieModel.datasets.length > 0 && (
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

                    {/* Empty Canvas Placeholder */}
                    {nodes.length === 0 && (
                        <Box
                            sx={{
                                position: 'absolute',
                                top: '50%',
                                left: '50%',
                                transform: 'translate(-50%, -50%)',
                                textAlign: 'center',
                                p: 4,
                                maxWidth: 440,
                                borderRadius: 3,
                                bgcolor: isDark ? 'rgba(26, 26, 26, 0.85)' : 'rgba(255, 255, 255, 0.85)',
                                backdropFilter: 'blur(10px)',
                                border: '1px dashed',
                                borderColor: isDark ? '#333333' : '#cbd5e1',
                                boxShadow: 'var(--m3-elevation-1, 0 2px 8px rgba(0,0,0,0.06))',
                            }}
                        >
                            <SchemaIcon sx={{ fontSize: 48, color: '#3b82f6', mb: 1, opacity: 0.85 }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                                Build Your Semantic Ontology
                            </Typography>
                            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
                                Visually add concepts (logical datasets), attributes, and foreign-key relationships. Everything is automatically formatted and validated according to the Apache Ossie specification.
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center' }}>
                                <Button
                                    variant="contained"
                                    startIcon={<AddIcon />}
                                    onClick={() => {
                                        setEditingDataset(null);
                                        setConceptDialogOpen(true);
                                    }}
                                    sx={{ bgcolor: '#3b82f6', textTransform: 'none', fontWeight: 600 }}
                                >
                                    Add First Concept
                                </Button>
                                <Button
                                    variant="outlined"
                                    startIcon={<AutoAwesomeIcon sx={{ color: '#8b5cf6' }} />}
                                    onClick={handleLoadSample}
                                    sx={{ textTransform: 'none' }}
                                >
                                    Load Sample
                                </Button>
                            </Box>
                        </Box>
                    )}
                </ReactFlow>
            </Box>

            {/* Ossie Spec YAML Side Panel */}
            <OssieSidePanel
                open={sidePanelOpen}
                model={ossieModel}
                onClose={() => setSidePanelOpen(false)}
            />

            {/* Concept Add / Edit Dialog */}
            <ConceptDialog
                open={conceptDialogOpen}
                initialDataset={editingDataset}
                existingNames={existingConceptNames}
                onClose={() => {
                    setConceptDialogOpen(false);
                    setEditingDataset(null);
                }}
                onSave={handleSaveConcept}
            />

            {/* Field / Metric Add Dialog */}
            <FieldDialog
                open={fieldDialogOpen}
                datasetName={activeDatasetForField}
                existingFieldNames={activeDatasetFieldNames}
                onClose={() => {
                    setFieldDialogOpen(false);
                    setActiveDatasetForField(null);
                }}
                onSaveField={handleSaveField}
                onSaveMetric={handleSaveMetric}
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
