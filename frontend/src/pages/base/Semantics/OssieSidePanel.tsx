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

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
    Drawer,
    Box,
    Typography,
    IconButton,
    Tooltip,
    InputBase,
    Button,
    Chip,
    ToggleButtonGroup,
    ToggleButton,
    Divider,
    Paper,
    TextField,
    Autocomplete,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Alert,
    FormControlLabel,
    Checkbox,
} from '@mui/material';
import {
    Close as CloseIcon,
    ContentCopy as ContentCopyIcon,
    Download as DownloadIcon,
    Check as CheckIcon,
    Search as SearchIcon,
    OpenInNew as OpenInNewIcon,
    Edit as EditIcon,
    Add as AddIcon,
    ArrowForward as ArrowForwardIcon,
    VpnKeyOutlined as KeyIcon,
    AutoAwesome as AutoAwesomeIcon,
    Code as CodeIcon,
    DeleteOutlineOutlined as DeleteOutlineIcon,
    ArrowBack as ArrowBackIcon,
    Layers as LayersIcon,
    AltRoute as RelationshipIcon,
    Save as SaveIcon,
    SwapHoriz as SwapHorizIcon,
    DataObject as DataObjectIcon,
} from '@mui/icons-material';
import YAML from 'yaml';
import { ossieToLinkml } from './linkml';
import { linkmlToTurtle, linkmlToRdfXml } from './owlConverter';
import {
    OssieOntology,
    OssieConcept,
    OssieRelationship,
    Multiplicity,
    toSnakeCase,
    BUILT_IN_CONCEPTS,
    OssieAIContextObject,
    ConceptType,
} from './types';
import InteractiveYaml from '../../../InteractiveYaml';
import { useThemeContext } from '../../../ThemeContext';
import { IsometricCubeIcon } from './ConceptNode';

export interface SelectedRelationshipInfo {
    sourceConcept: string;
    relationshipName: string;
}

export interface OssieSidePanelProps {
    open: boolean;
    model: OssieOntology;
    selectedConceptName: string | null;
    selectedRelationship?: SelectedRelationshipInfo | null;
    initialViewMode?: 'visual' | 'yaml';
    viewMode?: 'visual' | 'yaml';
    onViewModeChange?: (mode: 'visual' | 'yaml') => void;
    availableConcepts?: string[];
    onClose: () => void;
    onSelectConcept: (conceptName: string | null) => void;
    onSelectRelationship?: (info: SelectedRelationshipInfo | null) => void;
    onEditConcept?: (concept: OssieConcept) => void;
    onSaveConcept?: (concept: OssieConcept, oldConceptName?: string) => void;
    onAddRelationship?: (conceptName: string) => void;
    onSaveRelationship?: (
        sourceConcept: string,
        relationship: OssieRelationship,
        oldRelationshipName?: string
    ) => void;
    onDeleteRelationship?: (sourceConcept: string, relName: string) => void;
    onReverseRelationshipDirection?: (sourceConcept: string, relName: string) => void;
    onDirtyChange?: (isDirty: boolean, saveFn: () => boolean, conceptName: string) => void;
}

const getMultiplicityColor = (multiplicity?: string): { bg: string; text: string; border: string } => {
    switch (multiplicity) {
        case 'OneToOne':
            return { bg: 'rgba(16, 185, 129, 0.12)', text: '#10b981', border: 'rgba(16, 185, 129, 0.3)' };
        case 'OneToMany':
            return { bg: 'rgba(139, 92, 246, 0.12)', text: '#8b5cf6', border: 'rgba(139, 92, 246, 0.3)' };
        case 'ManyToOne':
            return { bg: 'rgba(59, 130, 246, 0.12)', text: '#3b82f6', border: 'rgba(59, 130, 246, 0.3)' };
        case 'ManyToMany':
            return { bg: 'rgba(245, 158, 11, 0.12)', text: '#f59e0b', border: 'rgba(245, 158, 11, 0.3)' };
        default:
            return { bg: 'rgba(100, 116, 139, 0.12)', text: '#64748b', border: 'rgba(100, 116, 139, 0.3)' };
    }
};

const getTypeColor = (type?: string): { bg: string; text: string } => {
    const t = (type || '').toLowerCase();
    if (t.includes('string') || t.includes('text')) {
        return { bg: 'rgba(16, 185, 129, 0.1)', text: '#059669' };
    }
    if (t.includes('int') || t.includes('num') || t.includes('float') || t.includes('decimal')) {
        return { bg: 'rgba(217, 119, 6, 0.1)', text: '#d97706' };
    }
    if (t.includes('date') || t.includes('time')) {
        return { bg: 'rgba(59, 130, 246, 0.1)', text: '#2563eb' };
    }
    if (t.includes('bool')) {
        return { bg: 'rgba(147, 51, 234, 0.1)', text: '#9333ea' };
    }
    return { bg: 'rgba(100, 116, 139, 0.1)', text: '#475569' };
};

interface RelationshipEditorViewProps {
    sourceConcept: string;
    relationship: OssieRelationship;
    availableConcepts: string[];
    isDark: boolean;
    onSelectConcept: (conceptName: string | null) => void;
    onSaveRelationship?: (
        sourceConcept: string,
        relationship: OssieRelationship,
        oldRelationshipName?: string
    ) => void;
    onDeleteRelationship?: (sourceConcept: string, relName: string) => void;
    onReverseRelationshipDirection?: (sourceConcept: string, relName: string) => void;
}

const RelationshipEditorView: React.FC<RelationshipEditorViewProps> = ({
    sourceConcept,
    relationship,
    availableConcepts,
    isDark,
    onSelectConcept,
    onSaveRelationship,
    onDeleteRelationship,
    onReverseRelationshipDirection,
}) => {
    const [name, setName] = useState(relationship.name);
    const [targetConcept, setTargetConcept] = useState(relationship.roles?.[0]?.concept || '');
    const [multiplicity, setMultiplicity] = useState<Multiplicity | ''>(relationship.multiplicity || 'ManyToOne');
    const [verbalize, setVerbalize] = useState(relationship.verbalizes?.[0] || '');
    const [description, setDescription] = useState(relationship.description || '');
    const [requiresValues, setRequiresValues] = useState<string[]>(relationship.requires || []);
    const [error, setError] = useState<string | null>(null);
    const [savedSuccess, setSavedSuccess] = useState(false);

    useEffect(() => {
        setName(relationship.name);
        setTargetConcept(relationship.roles?.[0]?.concept || '');
        setMultiplicity(relationship.multiplicity || 'ManyToOne');
        setVerbalize(relationship.verbalizes?.[0] || '');
        setDescription(relationship.description || '');
        setRequiresValues(relationship.requires || []);
        setError(null);
        setSavedSuccess(false);
    }, [relationship]);

    const handleNameChange = (val: string) => {
        setName(val);
        setSavedSuccess(false);
        if (sourceConcept && targetConcept && (!verbalize || verbalize.includes('{'))) {
            setVerbalize(`{${sourceConcept}} ${val.trim() || 'relates to'} {${targetConcept}}`);
        }
    };

    const handleTargetChange = (val: string) => {
        setTargetConcept(val);
        setSavedSuccess(false);
        if (sourceConcept && (!verbalize || verbalize.includes('{'))) {
            setVerbalize(`{${sourceConcept}} ${name.trim() || 'relates to'} {${val}}`);
        }
    };

    const handleSave = () => {
        const trimmedName = name.trim();
        if (!trimmedName) {
            setError('Relationship name is required.');
            return;
        }
        if (!targetConcept) {
            setError('Target concept is required.');
            return;
        }

        const verbalizeStr = verbalize.trim() || `{${sourceConcept}} ${trimmedName} {${targetConcept}}`;
        const updatedRel: OssieRelationship = {
            ...relationship,
            name: trimmedName,
            roles: [{ concept: targetConcept }],
            verbalizes: [verbalizeStr],
            ...(multiplicity ? { multiplicity } : {}),
            ...(description.trim() ? { description: description.trim() } : {}),
            ...(requiresValues.length > 0 ? { requires: requiresValues } : {}),
        };

        onSaveRelationship?.(sourceConcept, updatedRel, relationship.name);
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 2500);
    };

    const multColors = getMultiplicityColor(multiplicity || undefined);

    return (
        <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            {/* Visual Flow Connector Card */}
            <Paper
                elevation={0}
                sx={{
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: isDark ? 'rgba(30, 41, 59, 0.5)' : '#f8fafc',
                    border: '1px solid',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                    <Typography
                        variant="caption"
                        sx={{
                            color: 'text.secondary',
                            fontWeight: 600,
                            display: 'block',
                            textTransform: 'uppercase',
                            letterSpacing: 0.5,
                        }}
                    >
                        Connector Preview
                    </Typography>
                    {onReverseRelationshipDirection && targetConcept && (
                        <Tooltip title={`Reverse direction: point arrow from ${targetConcept} → ${sourceConcept}`}>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<SwapHorizIcon sx={{ fontSize: '15px !important' }} />}
                                onClick={() => onReverseRelationshipDirection(sourceConcept, relationship.name)}
                                sx={{
                                    py: 0.2,
                                    px: 1,
                                    fontSize: '0.68rem',
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    borderRadius: 1.5,
                                    borderColor: isDark ? 'rgba(59, 130, 246, 0.4)' : '#bfdbfe',
                                    color: isDark ? '#93c5fd' : '#2563eb',
                                    '&:hover': {
                                        borderColor: '#3b82f6',
                                        bgcolor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#eff6ff',
                                    },
                                }}
                            >
                                Reverse Direction
                            </Button>
                        </Tooltip>
                    )}
                </Box>
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        flexWrap: 'wrap',
                    }}
                >
                    <Tooltip title={`Source Concept: ${sourceConcept}`}>
                        <Chip
                            icon={<IsometricCubeIcon size={16} />}
                            label={sourceConcept}
                            onClick={() => onSelectConcept(sourceConcept)}
                            clickable
                            sx={{
                                fontWeight: 700,
                                fontSize: '0.82rem',
                                bgcolor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe',
                                color: isDark ? '#93c5fd' : '#1d4ed8',
                                border: '1px solid',
                                borderColor: isDark ? 'rgba(59, 130, 246, 0.3)' : '#bfdbfe',
                            }}
                        />
                    </Tooltip>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                        <Typography
                            variant="caption"
                            sx={{
                                fontFamily: "'JetBrains Mono', monospace",
                                fontWeight: 600,
                                fontSize: '0.74rem',
                                color: isDark ? '#94a3b8' : '#64748b',
                            }}
                        >
                            ({multiplicity === 'OneToOne' ? '1' : 'N'})
                        </Typography>
                        <Box sx={{ height: '2px', width: 16, bgcolor: '#3b82f6' }} />
                        <Chip
                            size="small"
                            label={`${multiplicity || 'ManyToOne'} (${multiplicity === 'OneToOne' ? '1:1' : 'N:1'})`}
                            sx={{
                                height: 22,
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                bgcolor: multColors.bg,
                                color: multColors.text,
                                border: `1px solid ${multColors.border}`,
                            }}
                        />
                        <Box sx={{ height: '2px', width: 16, bgcolor: '#3b82f6' }} />
                        <Typography
                            variant="caption"
                            sx={{
                                fontFamily: "'JetBrains Mono', monospace",
                                fontWeight: 600,
                                fontSize: '0.74rem',
                                color: isDark ? '#94a3b8' : '#64748b',
                            }}
                        >
                            (1)
                        </Typography>
                        <ArrowForwardIcon sx={{ fontSize: 16, color: '#3b82f6' }} />
                    </Box>

                    <Tooltip title={`Target Concept: ${targetConcept || 'None'}`}>
                        <Chip
                            icon={<IsometricCubeIcon size={16} />}
                            label={targetConcept || 'None'}
                            onClick={() => targetConcept && onSelectConcept(targetConcept)}
                            clickable={Boolean(targetConcept)}
                            sx={{
                                fontWeight: 700,
                                fontSize: '0.82rem',
                                bgcolor: isDark ? 'rgba(139, 92, 246, 0.2)' : '#ede9fe',
                                color: isDark ? '#c4b5fd' : '#7c3aed',
                                border: '1px solid',
                                borderColor: isDark ? 'rgba(139, 92, 246, 0.3)' : '#ddd6fe',
                            }}
                        />
                    </Tooltip>
                </Box>
            </Paper>

            {error && <Alert severity="error">{error}</Alert>}
            {savedSuccess && <Alert severity="success">Relationship changes saved successfully!</Alert>}

            {/* Edit Form */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField
                    label="Relationship Name"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    required
                    fullWidth
                    size="small"
                    helperText={`Identifies the relationship on ${sourceConcept}.${name.trim() || 'name'}`}
                />

                <FormControl fullWidth size="small" required>
                    <InputLabel>Target Concept</InputLabel>
                    <Select
                        value={targetConcept}
                        label="Target Concept"
                        onChange={(e) => handleTargetChange(e.target.value)}
                    >
                        {availableConcepts.map((c) => (
                            <MenuItem key={c} value={c}>
                                {c}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>

                <FormControl fullWidth size="small">
                    <InputLabel>Multiplicity</InputLabel>
                    <Select
                        value={multiplicity}
                        label="Multiplicity"
                        onChange={(e) => {
                            setMultiplicity(e.target.value as Multiplicity);
                            setSavedSuccess(false);
                        }}
                    >
                        <MenuItem value="ManyToOne">
                            ManyToOne (Many {sourceConcept} relate to one {targetConcept || 'Target'})
                        </MenuItem>
                        <MenuItem value="OneToOne">
                            OneToOne (One {sourceConcept} relates to one {targetConcept || 'Target'})
                        </MenuItem>
                    </Select>
                </FormControl>

                <TextField
                    label="Verbalization Pattern"
                    value={verbalize}
                    onChange={(e) => {
                        setVerbalize(e.target.value);
                        setSavedSuccess(false);
                    }}
                    fullWidth
                    size="small"
                    helperText="Human readable sentence, e.g. {Order} placed by {Customer}"
                />

                <TextField
                    label="Description"
                    value={description}
                    onChange={(e) => {
                        setDescription(e.target.value);
                        setSavedSuccess(false);
                    }}
                    multiline
                    rows={2}
                    fullWidth
                    size="small"
                    placeholder="Documentation or notes for this relationship"
                />

                <Autocomplete
                    multiple
                    freeSolo
                    options={[]}
                    value={requiresValues}
                    onChange={(_e, newValue) => {
                        setRequiresValues(newValue);
                        setSavedSuccess(false);
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label="Requires (Constraints)"
                            placeholder="e.g. Delivery Stage != 'Sustainable'"
                            size="small"
                            fullWidth
                        />
                    )}
                />
            </Box>

            {/* Action Buttons */}
            <Divider sx={{ my: 0.5 }} />
            <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button
                    fullWidth
                    variant="contained"
                    startIcon={<SaveIcon sx={{ fontSize: 16 }} />}
                    onClick={handleSave}
                    sx={{
                        bgcolor: '#3b82f6',
                        fontWeight: 600,
                        textTransform: 'none',
                        fontSize: '0.82rem',
                        '&:hover': { bgcolor: '#2563eb' },
                    }}
                >
                    Save Changes
                </Button>

                {onDeleteRelationship && (
                    <Button
                        variant="outlined"
                        color="error"
                        startIcon={<DeleteOutlineIcon sx={{ fontSize: 16 }} />}
                        onClick={() => onDeleteRelationship(sourceConcept, relationship.name)}
                        sx={{
                            fontWeight: 600,
                            textTransform: 'none',
                            fontSize: '0.82rem',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        Delete
                    </Button>
                )}
            </Box>
        </Box>
    );
};

interface ConceptEditorViewProps {
    concept: OssieConcept;
    model: OssieOntology;
    availableConcepts?: string[];
    isDark: boolean;
    onSelectConcept: (conceptName: string | null) => void;
    onSelectRelationship?: (info: SelectedRelationshipInfo | null) => void;
    onSaveConcept?: (concept: OssieConcept, oldConceptName?: string) => void;
    onAddRelationship?: (conceptName: string) => void;
    onDeleteRelationship?: (sourceConcept: string, relName: string) => void;
    onDirtyChange?: (isDirty: boolean, saveFn: () => boolean, conceptName: string) => void;
}

interface LocalPropertyItem {
    id: string;
    name: string;
    type: string;
    isIdentifier: boolean;
    description: string;
}

const ConceptEditorView: React.FC<ConceptEditorViewProps> = ({
    concept,
    model,
    isDark,
    onSelectConcept,
    onSelectRelationship,
    onSaveConcept,
    onAddRelationship,
    onDeleteRelationship,
    onDirtyChange,
}) => {
    const [name, setName] = useState(concept.concept);
    const [id, setId] = useState(concept.id || toSnakeCase(concept.concept));
    const [description, setDescription] = useState(concept.description || '');
    const [extendsValues, setExtendsValues] = useState<string[]>(concept.extends || []);
    const [conceptType] = useState<ConceptType>(concept.type || 'EntityType');

    const [properties, setProperties] = useState<LocalPropertyItem[]>([]);
    const [instructions, setInstructions] = useState('');
    const [synonyms, setSynonyms] = useState<string[]>([]);
    const [newSynonym, setNewSynonym] = useState('');

    const [isAddingProp, setIsAddingProp] = useState(false);
    const [newProp, setNewProp] = useState<{ name: string; type: string; isIdentifier: boolean; description: string }>({
        name: '',
        type: 'String',
        isIdentifier: false,
        description: '',
    });

    const [editingPropId, setEditingPropId] = useState<string | null>(null);
    const [editPropDraft, setEditPropDraft] = useState<{ name: string; type: string; isIdentifier: boolean; description: string }>({
        name: '',
        type: 'String',
        isIdentifier: false,
        description: '',
    });

    const [error, setError] = useState<string | null>(null);
    const [savedSuccess, setSavedSuccess] = useState(false);

    // Compute entity names set (nodes that are actual entities on the canvas)
    const entityNamesSet = useMemo(() => {
        return new Set(
            (model.ontology || [])
                .filter((c) => c.type !== 'ValueType')
                .map((c) => c.concept)
        );
    }, [model.ontology]);

    // Available ValueTypes for properties dropdown
    const valueTypeOptions = useMemo(() => {
        const builtin: string[] = [...BUILT_IN_CONCEPTS];
        const customVT = (model.ontology || [])
            .filter((c) => c.type === 'ValueType')
            .map((c) => c.concept);
        return Array.from(new Set([...builtin, ...customVT]));
    }, [model.ontology]);

    // Reset local state when selected concept changes
    useEffect(() => {
        setName(concept.concept);
        setId(concept.id || toSnakeCase(concept.concept));
        setDescription(concept.description || '');
        setExtendsValues(concept.extends || []);

        const entityNames = new Set(
            (model.ontology || [])
                .filter((c) => c.type !== 'ValueType')
                .map((c) => c.concept)
        );

        const loadedProps: LocalPropertyItem[] = (concept.relationships || [])
            .filter((r) => {
                const target = r.roles?.[0]?.concept;
                return !target || !entityNames.has(target);
            })
            .map((r, idx) => ({
                id: `prop_${idx}_${r.name}`,
                name: r.name,
                type: r.roles?.[0]?.concept || 'String',
                isIdentifier: Boolean(concept.identify_by?.includes(r.name)),
                description: r.description || '',
            }));
        setProperties(loadedProps);

        if (typeof concept.ai_context === 'string') {
            setInstructions(concept.ai_context);
            setSynonyms([]);
        } else if (concept.ai_context && typeof concept.ai_context === 'object') {
            const ai = concept.ai_context as OssieAIContextObject;
            setInstructions(ai.instructions || '');
            setSynonyms(Array.isArray(ai.synonyms) ? [...ai.synonyms] : []);
        } else {
            setInstructions('');
            setSynonyms([]);
        }

        setNewSynonym('');
        setIsAddingProp(false);
        setEditingPropId(null);
        setError(null);
        setSavedSuccess(false);
    }, [concept, model.ontology]);

    // Incoming relationships where target concept is concept.concept
    const incomingRelationships = useMemo(() => {
        const results: Array<{ sourceConcept: string; relationship: OssieRelationship }> = [];
        for (const c of model.ontology || []) {
            if (c.concept === concept.concept) continue;
            for (const rel of c.relationships || []) {
                if (
                    rel.roles?.some(
                        (role) => role.concept === concept.concept || (concept.id && role.concept === concept.id)
                    )
                ) {
                    results.push({
                        sourceConcept: c.concept,
                        relationship: rel,
                    });
                }
            }
        }
        return results;
    }, [model.ontology, concept]);

    // Outgoing relationships where target is another Entity
    const outgoingRelationships = useMemo(() => {
        return (concept.relationships || []).filter((r) => {
            const target = r.roles?.[0]?.concept;
            return target && entityNamesSet.has(target);
        });
    }, [concept.relationships, entityNamesSet]);

    const handleNameChange = (val: string) => {
        setName(val);
        setSavedSuccess(false);
        if (!id || id === toSnakeCase(name)) {
            setId(toSnakeCase(val));
        }
    };

    // Property handlers
    const handleAddProperty = () => {
        const trimmedName = newProp.name.trim();
        if (!trimmedName) {
            setError('Property name is required.');
            return;
        }
        if (properties.some((p) => p.name.toLowerCase() === trimmedName.toLowerCase())) {
            setError(`Property "${trimmedName}" already exists on this concept.`);
            return;
        }
        setError(null);
        setProperties((prev) => [
            ...prev,
            {
                id: `prop_${Date.now()}_${trimmedName}`,
                name: trimmedName,
                type: newProp.type.trim() || 'String',
                isIdentifier: newProp.isIdentifier,
                description: newProp.description.trim(),
            },
        ]);
        setNewProp({ name: '', type: 'String', isIdentifier: false, description: '' });
        setIsAddingProp(false);
        setSavedSuccess(false);
    };

    const handleStartEditProp = (p: LocalPropertyItem) => {
        setEditingPropId(p.id);
        setEditPropDraft({
            name: p.name,
            type: p.type,
            isIdentifier: p.isIdentifier,
            description: p.description,
        });
        setError(null);
    };

    const handleSaveEditProp = (propId: string) => {
        const trimmedName = editPropDraft.name.trim();
        if (!trimmedName) {
            setError('Property name cannot be empty.');
            return;
        }
        if (properties.some((p) => p.id !== propId && p.name.toLowerCase() === trimmedName.toLowerCase())) {
            setError(`Another property with name "${trimmedName}" already exists.`);
            return;
        }
        setError(null);
        setProperties((prev) =>
            prev.map((p) =>
                p.id === propId
                    ? {
                          ...p,
                          name: trimmedName,
                          type: editPropDraft.type.trim() || 'String',
                          isIdentifier: editPropDraft.isIdentifier,
                          description: editPropDraft.description.trim(),
                      }
                    : p
            )
        );
        setEditingPropId(null);
        setSavedSuccess(false);
    };

    const handleDeleteProp = (propId: string) => {
        setProperties((prev) => prev.filter((p) => p.id !== propId));
        if (editingPropId === propId) {
            setEditingPropId(null);
        }
        setSavedSuccess(false);
    };

    // AI Context synonym handlers
    const handleAddSynonym = () => {
        const trimmed = newSynonym.trim();
        if (!trimmed) return;
        if (synonyms.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
            setNewSynonym('');
            return;
        }
        setSynonyms((prev) => [...prev, trimmed]);
        setNewSynonym('');
        setSavedSuccess(false);
    };

    const handleDeleteSynonym = (synToRemove: string) => {
        setSynonyms((prev) => prev.filter((s) => s !== synToRemove));
        setSavedSuccess(false);
    };

    // Check if user made unsaved changes to this concept
    const checkIsDirty = useCallback(() => {
        if (name.trim() !== concept.concept.trim()) return true;
        const initialDesc = (concept.description || '').trim();
        if (description.trim() !== initialDesc) return true;

        const initialInstructions = (
            typeof concept.ai_context === 'string'
                ? concept.ai_context
                : (concept.ai_context as OssieAIContextObject)?.instructions || ''
        ).trim();
        if (instructions.trim() !== initialInstructions) return true;

        const initialSynonyms = (
            typeof concept.ai_context === 'object' &&
            concept.ai_context &&
            Array.isArray((concept.ai_context as OssieAIContextObject).synonyms)
                ? (concept.ai_context as OssieAIContextObject).synonyms!
                : []
        );
        if (synonyms.length !== initialSynonyms.length || synonyms.some((s, idx) => s !== initialSynonyms[idx])) {
            return true;
        }

        const entityNames = new Set(
            (model.ontology || [])
                .filter((c) => c.type !== 'ValueType')
                .map((c) => c.concept)
        );
        const initialProps = (concept.relationships || [])
            .filter((r) => {
                const target = r.roles?.[0]?.concept;
                return !target || !entityNames.has(target);
            })
            .map((r) => ({
                name: r.name,
                type: r.roles?.[0]?.concept || 'String',
                isIdentifier: Boolean(concept.identify_by?.includes(r.name)),
                description: (r.description || '').trim(),
            }));

        if (properties.length !== initialProps.length) return true;
        for (let i = 0; i < properties.length; i++) {
            const p = properties[i];
            const ip = initialProps[i];
            if (
                p.name.trim() !== ip.name.trim() ||
                p.type !== ip.type ||
                p.isIdentifier !== ip.isIdentifier ||
                p.description.trim() !== ip.description
            ) {
                return true;
            }
        }
        return false;
    }, [name, description, instructions, synonyms, properties, concept, model.ontology]);

    // Save concept
    const handleSave = useCallback((): boolean => {
        const trimmedName = name.trim();
        if (!trimmedName) {
            setError('Concept name is required.');
            return false;
        }
        setError(null);

        // Convert properties into OssieRelationship objects
        const propertyRelationships: OssieRelationship[] = properties.map((p) => {
            const existing = (concept.relationships || []).find((r) => r.name === p.name);
            return {
                name: p.name,
                roles: [{ concept: p.type }],
                verbalizes:
                    existing?.verbalizes && existing.verbalizes.length > 0
                        ? existing.verbalizes
                        : [`{${trimmedName}} has ${p.name.replace(/_/g, ' ')} {${p.type}}`],
                multiplicity: p.isIdentifier ? 'OneToOne' : existing?.multiplicity || 'ManyToOne',
                ...(p.description.trim() ? { description: p.description.trim() } : {}),
            };
        });

        const identifyBy = properties.filter((p) => p.isIdentifier).map((p) => p.name);

        const aiContextObj: OssieAIContextObject = {};
        if (instructions.trim()) {
            aiContextObj.instructions = instructions.trim();
        }
        if (synonyms.length > 0) {
            aiContextObj.synonyms = synonyms;
        }
        const hasAiContext = Object.keys(aiContextObj).length > 0;

        const updatedConcept: OssieConcept = {
            ...concept,
            concept: trimmedName,
            id: id.trim() || toSnakeCase(trimmedName),
            type: conceptType,
            description: description.trim() || undefined,
            extends: extendsValues.length > 0 ? extendsValues : undefined,
            identify_by: identifyBy.length > 0 ? identifyBy : undefined,
            ai_context: hasAiContext ? aiContextObj : undefined,
            relationships: [...propertyRelationships, ...outgoingRelationships],
        };

        onSaveConcept?.(updatedConcept, concept.concept);
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
        return true;
    }, [name, id, conceptType, description, extendsValues, properties, instructions, synonyms, outgoingRelationships, concept, onSaveConcept]);

    // Broadcast dirty state to parent
    useEffect(() => {
        const dirty = checkIsDirty();
        onDirtyChange?.(dirty, handleSave, concept.concept);
        return () => {
            onDirtyChange?.(false, () => true, '');
        };
    }, [checkIsDirty, handleSave, concept.concept, onDirtyChange]);

    return (
        <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            {/* Heading Section 1: Fundamentals */}
            <Paper
                elevation={0}
                sx={{
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: isDark ? 'rgba(30, 41, 59, 0.5)' : '#f8fafc',
                    border: '1px solid',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LayersIcon sx={{ fontSize: 18, color: '#3b82f6' }} />
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                            Fundamentals
                        </Typography>
                    </Box>
                    <Chip
                        size="small"
                        label={conceptType}
                        sx={{
                            fontWeight: 700,
                            fontSize: '0.72rem',
                            bgcolor:
                                conceptType === 'ValueType'
                                    ? isDark
                                        ? 'rgba(139, 92, 246, 0.2)'
                                        : '#ede9fe'
                                    : isDark
                                    ? 'rgba(59, 130, 246, 0.2)'
                                    : '#dbeafe',
                            color:
                                conceptType === 'ValueType'
                                    ? isDark
                                        ? '#c4b5fd'
                                        : '#7c3aed'
                                    : isDark
                                    ? '#93c5fd'
                                    : '#1d4ed8',
                            border: '1px solid',
                            borderColor:
                                conceptType === 'ValueType'
                                    ? isDark
                                        ? 'rgba(139, 92, 246, 0.3)'
                                        : '#ddd6fe'
                                    : isDark
                                    ? 'rgba(59, 130, 246, 0.3)'
                                    : '#bfdbfe',
                        }}
                    />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.8 }}>
                    <TextField
                        label="Name"
                        size="small"
                        value={name}
                        onChange={(e) => handleNameChange(e.target.value)}
                        fullWidth
                        required
                        helperText={
                            <Typography
                                component="span"
                                variant="caption"
                                sx={{
                                    fontFamily: "'JetBrains Mono', monospace",
                                    color: isDark ? '#94a3b8' : '#64748b',
                                    fontSize: '0.72rem',
                                    display: 'block',
                                    mt: 0.2,
                                }}
                            >
                                id: {id || toSnakeCase(name)}
                            </Typography>
                        }
                        sx={{
                            '& .MuiInputBase-input': {
                                fontSize: '0.9rem',
                                fontWeight: 600,
                            },
                        }}
                    />

                    <TextField
                        label="Description"
                        size="small"
                        value={description}
                        onChange={(e) => {
                            setDescription(e.target.value);
                            setSavedSuccess(false);
                        }}
                        multiline
                        minRows={2}
                        maxRows={4}
                        fullWidth
                        placeholder="Business description and conceptual purpose..."
                        sx={{
                            '& .MuiInputBase-input': {
                                fontSize: '0.84rem',
                                lineHeight: 1.45,
                            },
                        }}
                    />

                    <Autocomplete
                        multiple
                        freeSolo
                        options={(model.ontology || []).map((c) => c.concept).filter((c) => c !== concept.concept)}
                        value={extendsValues}
                        onChange={(_e, newValue) => {
                            setExtendsValues(newValue);
                            setSavedSuccess(false);
                        }}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label="Extends (Supertypes)"
                                placeholder="e.g. Capability, Any, String"
                                size="small"
                                fullWidth
                            />
                        )}
                    />
                </Box>
            </Paper>

            {/* Heading Section 2: Properties */}
            <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <DataObjectIcon sx={{ fontSize: 18, color: '#10b981' }} />
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                            Properties ({properties.length})
                        </Typography>
                    </Box>
                    {!isAddingProp && (
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<AddIcon sx={{ fontSize: 14 }} />}
                            onClick={() => {
                                setIsAddingProp(true);
                                setEditingPropId(null);
                                setError(null);
                            }}
                            sx={{
                                fontSize: '0.72rem',
                                textTransform: 'none',
                                py: 0.3,
                                px: 1,
                                color: '#10b981',
                                borderColor: isDark ? 'rgba(16, 185, 129, 0.4)' : '#a7f3d0',
                                fontWeight: 600,
                                '&:hover': {
                                    borderColor: '#10b981',
                                    bgcolor: isDark ? 'rgba(16, 185, 129, 0.1)' : '#ecfdf5',
                                },
                            }}
                        >
                            Add Property
                        </Button>
                    )}
                </Box>

                {/* Form to Add New Property */}
                {isAddingProp && (
                    <Paper
                        elevation={0}
                        sx={{
                            p: 2,
                            mb: 1.5,
                            borderRadius: 2,
                            border: '1.5px dashed #10b981',
                            bgcolor: isDark ? 'rgba(16, 185, 129, 0.05)' : '#f0fdf4',
                        }}
                    >
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.82rem', mb: 1.5, color: '#10b981' }}>
                            Add New Property
                        </Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                                <TextField
                                    label="Property Name"
                                    size="small"
                                    value={newProp.name}
                                    onChange={(e) => setNewProp((p) => ({ ...p, name: e.target.value }))}
                                    placeholder="e.g. sku, price, nr"
                                    sx={{ flexGrow: 1, minWidth: 160 }}
                                    autoFocus
                                />
                                <FormControl size="small" sx={{ minWidth: 140 }}>
                                    <InputLabel>Type</InputLabel>
                                    <Select
                                        value={newProp.type}
                                        label="Type"
                                        onChange={(e) => setNewProp((p) => ({ ...p, type: e.target.value }))}
                                    >
                                        {valueTypeOptions.map((vt) => (
                                            <MenuItem key={vt} value={vt}>
                                                {vt}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Box>

                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={newProp.isIdentifier}
                                        onChange={(e) => setNewProp((p) => ({ ...p, isIdentifier: e.target.checked }))}
                                        size="small"
                                        sx={{ color: '#f59e0b', '&.Mui-checked': { color: '#f59e0b' } }}
                                    />
                                }
                                label={
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <KeyIcon sx={{ fontSize: 14, color: '#f59e0b' }} />
                                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                            Key Identifier (`identify_by` / Primary Key)
                                        </Typography>
                                    </Box>
                                }
                            />

                            <TextField
                                label="Description (optional)"
                                size="small"
                                value={newProp.description}
                                onChange={(e) => setNewProp((p) => ({ ...p, description: e.target.value }))}
                                fullWidth
                                placeholder="Attribute business definition..."
                            />

                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 0.5 }}>
                                <Button
                                    size="small"
                                    onClick={() => {
                                        setIsAddingProp(false);
                                        setNewProp({ name: '', type: 'String', isIdentifier: false, description: '' });
                                    }}
                                    sx={{ textTransform: 'none', color: 'text.secondary' }}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    size="small"
                                    variant="contained"
                                    onClick={handleAddProperty}
                                    sx={{
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        bgcolor: '#10b981',
                                        '&:hover': { bgcolor: '#059669' },
                                    }}
                                >
                                    Add Property
                                </Button>
                            </Box>
                        </Box>
                    </Paper>
                )}

                {/* Properties List */}
                {properties.length === 0 && !isAddingProp ? (
                    <Box
                        sx={{
                            p: 2,
                            textAlign: 'center',
                            borderRadius: 2,
                            bgcolor: isDark ? 'rgba(30, 41, 59, 0.3)' : '#f8fafc',
                            border: '1px dashed',
                            borderColor: isDark ? '#334155' : '#cbd5e1',
                        }}
                    >
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            No properties or ValueType attributes defined yet. Click "Add Property" to create one.
                        </Typography>
                    </Box>
                ) : (
                    <Paper
                        elevation={0}
                        sx={{
                            borderRadius: 2,
                            border: '1px solid',
                            borderColor: isDark ? '#334155' : '#e2e8f0',
                            overflow: 'hidden',
                            bgcolor: isDark ? '#1e293b' : '#ffffff',
                        }}
                    >
                        {properties.map((prop, idx) => {
                            const isEditingThis = editingPropId === prop.id;
                            const typeColors = getTypeColor(prop.type);

                            if (isEditingThis) {
                                return (
                                    <Box
                                        key={prop.id}
                                        sx={{
                                            p: 2,
                                            bgcolor: isDark ? 'rgba(59, 130, 246, 0.08)' : '#eff6ff',
                                            borderBottom:
                                                idx < properties.length - 1 ? '1px solid' : 'none',
                                            borderColor: isDark ? '#334155' : '#bfdbfe',
                                        }}
                                    >
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#3b82f6', mb: 1, display: 'block' }}>
                                            Editing Property
                                        </Typography>
                                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                                                <TextField
                                                    label="Property Name"
                                                    size="small"
                                                    value={editPropDraft.name}
                                                    onChange={(e) => setEditPropDraft((d) => ({ ...d, name: e.target.value }))}
                                                    sx={{ flexGrow: 1, minWidth: 140 }}
                                                />
                                                <FormControl size="small" sx={{ minWidth: 140 }}>
                                                    <InputLabel>Type</InputLabel>
                                                    <Select
                                                        value={editPropDraft.type}
                                                        label="Type"
                                                        onChange={(e) => setEditPropDraft((d) => ({ ...d, type: e.target.value }))}
                                                    >
                                                        {valueTypeOptions.map((vt) => (
                                                            <MenuItem key={vt} value={vt}>
                                                                {vt}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </Box>
                                            <FormControlLabel
                                                control={
                                                    <Checkbox
                                                        checked={editPropDraft.isIdentifier}
                                                        onChange={(e) => setEditPropDraft((d) => ({ ...d, isIdentifier: e.target.checked }))}
                                                        size="small"
                                                        sx={{ color: '#f59e0b', '&.Mui-checked': { color: '#f59e0b' } }}
                                                    />
                                                }
                                                label={
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                        <KeyIcon sx={{ fontSize: 14, color: '#f59e0b' }} />
                                                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                                            Key Identifier (`identify_by` / Primary Key)
                                                        </Typography>
                                                    </Box>
                                                }
                                            />
                                            <TextField
                                                label="Description (optional)"
                                                size="small"
                                                value={editPropDraft.description}
                                                onChange={(e) => setEditPropDraft((d) => ({ ...d, description: e.target.value }))}
                                                fullWidth
                                            />
                                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                <Button
                                                    size="small"
                                                    onClick={() => setEditingPropId(null)}
                                                    sx={{ textTransform: 'none', color: 'text.secondary' }}
                                                >
                                                    Cancel
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    onClick={() => handleSaveEditProp(prop.id)}
                                                    sx={{ textTransform: 'none', fontWeight: 600, bgcolor: '#3b82f6' }}
                                                >
                                                    Done
                                                </Button>
                                            </Box>
                                        </Box>
                                    </Box>
                                );
                            }

                            return (
                                <Box
                                    key={prop.id}
                                    sx={{
                                        p: 1.25,
                                        px: 1.5,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1,
                                        borderBottom:
                                            idx < properties.length - 1 ? '1px solid' : 'none',
                                        borderColor: isDark ? '#334155' : '#f1f5f9',
                                        '&:hover': {
                                            bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                                        },
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                                        {prop.isIdentifier && (
                                            <Tooltip title="Unique identifier (Primary Key)">
                                                <KeyIcon sx={{ fontSize: 14, color: '#f59e0b', flexShrink: 0 }} />
                                            </Tooltip>
                                        )}
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography
                                                variant="body2"
                                                sx={{
                                                    fontWeight: 600,
                                                    fontSize: '0.82rem',
                                                    fontFamily: "'JetBrains Mono', monospace",
                                                    color: prop.isIdentifier
                                                        ? isDark ? '#fbbf24' : '#b45309'
                                                        : isDark ? '#f1f5f9' : '#1e293b',
                                                }}
                                            >
                                                {prop.name}
                                            </Typography>
                                            {prop.description && (
                                                <Typography
                                                    variant="caption"
                                                    sx={{ color: 'text.secondary', fontSize: '0.72rem', display: 'block' }}
                                                >
                                                    {prop.description}
                                                </Typography>
                                            )}
                                        </Box>
                                    </Box>

                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, flexShrink: 0 }}>
                                        <Chip
                                            size="small"
                                            label={prop.type}
                                            sx={{
                                                height: 20,
                                                fontSize: '0.68rem',
                                                fontFamily: "'JetBrains Mono', monospace",
                                                fontWeight: 600,
                                                bgcolor: typeColors.bg,
                                                color: typeColors.text,
                                            }}
                                        />
                                        <Tooltip title={`Edit property "${prop.name}"`}>
                                            <IconButton
                                                size="small"
                                                onClick={() => handleStartEditProp(prop)}
                                                sx={{ p: 0.3, color: 'text.secondary', '&:hover': { color: '#3b82f6' } }}
                                            >
                                                <EditIcon sx={{ fontSize: 14 }} />
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title={`Delete property "${prop.name}"`}>
                                            <IconButton
                                                size="small"
                                                onClick={() => handleDeleteProp(prop.id)}
                                                sx={{ p: 0.3, color: 'text.secondary', '&:hover': { color: '#ef4444' } }}
                                            >
                                                <DeleteOutlineIcon sx={{ fontSize: 14 }} />
                                            </IconButton>
                                        </Tooltip>
                                    </Box>
                                </Box>
                            );
                        })}
                    </Paper>
                )}
            </Box>

            {/* Heading Section 3: Relationships */}
            <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <RelationshipIcon sx={{ fontSize: 18, color: '#3b82f6' }} />
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                            Relationships ({outgoingRelationships.length})
                        </Typography>
                    </Box>
                    {onAddRelationship && (
                        <Button
                            size="small"
                            startIcon={<AddIcon sx={{ fontSize: 14 }} />}
                            onClick={() => onAddRelationship(concept.concept)}
                            sx={{
                                fontSize: '0.72rem',
                                textTransform: 'none',
                                py: 0.2,
                                px: 0.8,
                                color: '#3b82f6',
                                fontWeight: 600,
                            }}
                        >
                            Add Relationship
                        </Button>
                    )}
                </Box>

                {outgoingRelationships.length === 0 ? (
                    <Box
                        sx={{
                            p: 2,
                            textAlign: 'center',
                            borderRadius: 2,
                            bgcolor: isDark ? 'rgba(30, 41, 59, 0.3)' : '#f8fafc',
                            border: '1px dashed',
                            borderColor: isDark ? '#334155' : '#cbd5e1',
                        }}
                    >
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            No outgoing inter-entity relationships configured.
                        </Typography>
                    </Box>
                ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {outgoingRelationships.map((rel, idx) => {
                            const targetName = rel.roles?.[0]?.concept || concept.concept;
                            const multColors = getMultiplicityColor(rel.multiplicity);

                            return (
                                <Paper
                                    key={rel.name + idx}
                                    elevation={0}
                                    sx={{
                                        p: 1.5,
                                        borderRadius: 2,
                                        border: '1px solid',
                                        borderColor: isDark ? '#334155' : '#e2e8f0',
                                        bgcolor: isDark ? '#1e293b' : '#ffffff',
                                        transition: 'all 0.2s ease',
                                        cursor: 'pointer',
                                        '&:hover': {
                                            borderColor: '#3b82f6',
                                            boxShadow: '0 2px 8px rgba(59, 130, 246, 0.15)',
                                        },
                                    }}
                                    onClick={() => {
                                        onSelectRelationship?.({
                                            sourceConcept: concept.concept,
                                            relationshipName: rel.name,
                                        });
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.8 }}>
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                fontWeight: 700,
                                                fontSize: '0.82rem',
                                                fontFamily: "'JetBrains Mono', monospace",
                                                color: isDark ? '#93c5fd' : '#2563eb',
                                            }}
                                        >
                                            {rel.name}
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                            <Chip
                                                size="small"
                                                label={`${rel.multiplicity || 'ManyToOne'} (${rel.multiplicity === 'OneToOne' ? '1:1' : 'N:1'})`}
                                                sx={{
                                                    height: 20,
                                                    fontSize: '0.66rem',
                                                    fontWeight: 700,
                                                    bgcolor: multColors.bg,
                                                    color: multColors.text,
                                                    border: `1px solid ${multColors.border}`,
                                                }}
                                            />
                                            <Tooltip title={`Edit relationship "${rel.name}"`}>
                                                <IconButton
                                                    size="small"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onSelectRelationship?.({
                                                            sourceConcept: concept.concept,
                                                            relationshipName: rel.name,
                                                        });
                                                    }}
                                                    sx={{
                                                        p: 0.4,
                                                        color: '#3b82f6',
                                                        '&:hover': { bgcolor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe' },
                                                    }}
                                                >
                                                    <EditIcon sx={{ fontSize: 15 }} />
                                                </IconButton>
                                            </Tooltip>
                                            {onDeleteRelationship && (
                                                <Tooltip title={`Delete relationship "${rel.name}"`}>
                                                    <IconButton
                                                        size="small"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onDeleteRelationship(concept.concept, rel.name);
                                                        }}
                                                        sx={{
                                                            p: 0.4,
                                                            color: 'text.secondary',
                                                            '&:hover': { color: '#ef4444' },
                                                        }}
                                                    >
                                                        <DeleteOutlineIcon sx={{ fontSize: 15 }} />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                        </Box>
                                    </Box>

                                    {/* Target Connection Link & Cardinality Flow */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.8, flexWrap: 'wrap' }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    fontFamily: "'JetBrains Mono', monospace",
                                                    fontWeight: 700,
                                                    fontSize: '0.72rem',
                                                    color: isDark ? '#93c5fd' : '#2563eb',
                                                    bgcolor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#eff6ff',
                                                    px: 0.6,
                                                    py: 0.2,
                                                    borderRadius: 1,
                                                    border: '1px solid',
                                                    borderColor: isDark ? 'rgba(59, 130, 246, 0.3)' : '#bfdbfe',
                                                }}
                                            >
                                                {rel.multiplicity === 'OneToOne' ? '1' : 'N'}
                                            </Typography>
                                            <ArrowForwardIcon sx={{ fontSize: 13, color: 'text.secondary' }} />
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    fontFamily: "'JetBrains Mono', monospace",
                                                    fontWeight: 700,
                                                    fontSize: '0.72rem',
                                                    color: isDark ? '#c4b5fd' : '#7c3aed',
                                                    bgcolor: isDark ? 'rgba(139, 92, 246, 0.15)' : '#f5f3ff',
                                                    px: 0.6,
                                                    py: 0.2,
                                                    borderRadius: 1,
                                                    border: '1px solid',
                                                    borderColor: isDark ? 'rgba(139, 92, 246, 0.3)' : '#ddd6fe',
                                                }}
                                            >
                                                1
                                            </Typography>
                                        </Box>
                                        <Tooltip title={`Navigate to concept "${targetName}"`}>
                                            <Chip
                                                icon={<IsometricCubeIcon size={14} />}
                                                label={targetName}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onSelectConcept(targetName);
                                                }}
                                                clickable
                                                size="small"
                                                sx={{
                                                    fontWeight: 600,
                                                    fontSize: '0.75rem',
                                                    bgcolor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#eff6ff',
                                                    color: isDark ? '#93c5fd' : '#1d4ed8',
                                                    border: '1px solid',
                                                    borderColor: isDark ? 'rgba(59, 130, 246, 0.3)' : '#bfdbfe',
                                                    '&:hover': {
                                                        bgcolor: isDark ? 'rgba(59, 130, 246, 0.25)' : '#dbeafe',
                                                    },
                                                }}
                                            />
                                        </Tooltip>
                                    </Box>

                                    {rel.verbalizes && rel.verbalizes.length > 0 && (
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: 'text.secondary',
                                                fontStyle: 'italic',
                                                display: 'block',
                                                bgcolor: isDark ? 'rgba(0, 0, 0, 0.2)' : '#f8fafc',
                                                p: 0.8,
                                                borderRadius: 1,
                                            }}
                                        >
                                            {rel.verbalizes[0]}
                                        </Typography>
                                    )}

                                    <Typography
                                        variant="caption"
                                        sx={{
                                            display: 'block',
                                            mt: 0.5,
                                            fontSize: '0.68rem',
                                            color: '#3b82f6',
                                            fontWeight: 600,
                                        }}
                                    >
                                        Click to edit relationship in side panel →
                                    </Typography>
                                </Paper>
                            );
                        })}
                    </Box>
                )}

                {/* Incoming Relationships */}
                {incomingRelationships.length > 0 && (
                    <Box sx={{ mt: 2 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem', mb: 1 }}>
                            Incoming Relationships ({incomingRelationships.length})
                        </Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            {incomingRelationships.map(({ sourceConcept, relationship }, idx) => {
                                const multColors = getMultiplicityColor(relationship.multiplicity);
                                return (
                                    <Paper
                                        key={sourceConcept + relationship.name + idx}
                                        elevation={0}
                                        sx={{
                                            p: 1.25,
                                            borderRadius: 2,
                                            border: '1px solid',
                                            borderColor: isDark ? '#334155' : '#e2e8f0',
                                            bgcolor: isDark ? '#1e293b' : '#ffffff',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease',
                                            '&:hover': {
                                                borderColor: '#8b5cf6',
                                                boxShadow: '0 2px 8px rgba(139, 92, 246, 0.15)',
                                            },
                                        }}
                                        onClick={() => {
                                            onSelectRelationship?.({
                                                sourceConcept,
                                                relationshipName: relationship.name,
                                            });
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                                                <Tooltip title={`Navigate to source concept "${sourceConcept}"`}>
                                                    <Chip
                                                        icon={<IsometricCubeIcon size={14} />}
                                                        label={sourceConcept}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onSelectConcept(sourceConcept);
                                                        }}
                                                        clickable
                                                        size="small"
                                                        sx={{
                                                            fontWeight: 600,
                                                            fontSize: '0.75rem',
                                                            bgcolor: isDark ? 'rgba(139, 92, 246, 0.15)' : '#f5f3ff',
                                                            color: isDark ? '#c4b5fd' : '#6d28d9',
                                                        }}
                                                    />
                                                </Tooltip>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        fontWeight: 600,
                                                        fontFamily: "'JetBrains Mono', monospace",
                                                        color: isDark ? '#f1f5f9' : '#1e293b',
                                                    }}
                                                >
                                                    {relationship.name}
                                                </Typography>
                                            </Box>
                                            <Chip
                                                size="small"
                                                label={`${relationship.multiplicity || 'ManyToOne'} (${relationship.multiplicity === 'OneToOne' ? '1:1' : 'N:1'})`}
                                                sx={{
                                                    height: 18,
                                                    fontSize: '0.64rem',
                                                    fontWeight: 700,
                                                    bgcolor: multColors.bg,
                                                    color: multColors.text,
                                                    border: `1px solid ${multColors.border}`,
                                                }}
                                            />
                                        </Box>
                                    </Paper>
                                );
                            })}
                        </Box>
                    </Box>
                )}
            </Box>

            {/* Heading Section 4: AI Context */}
            <Paper
                elevation={0}
                sx={{
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: isDark ? 'rgba(30, 41, 59, 0.5)' : '#f8fafc',
                    border: '1px solid',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <AutoAwesomeIcon sx={{ fontSize: 18, color: '#8b5cf6' }} />
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                            AI Context
                        </Typography>
                    </Box>
                    <Chip
                        size="small"
                        label="AIContext Spec"
                        sx={{
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            bgcolor: isDark ? 'rgba(139, 92, 246, 0.15)' : '#f5f3ff',
                            color: isDark ? '#c4b5fd' : '#7c3aed',
                        }}
                    />
                </Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.8 }}>
                    Semantic metadata adhering to Apache Ossie AIContext schema for LLM reasoning and prompt generation.
                </Typography>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {/* Instructions input */}
                    <TextField
                        label="Instructions (instructions)"
                        size="small"
                        value={instructions}
                        onChange={(e) => {
                            setInstructions(e.target.value);
                            setSavedSuccess(false);
                        }}
                        multiline
                        minRows={2}
                        maxRows={4}
                        fullWidth
                        placeholder="Contextual guidance for AI agents interpreting this concept..."
                        sx={{
                            '& .MuiInputBase-input': {
                                fontSize: '0.84rem',
                                lineHeight: 1.45,
                            },
                        }}
                    />

                    {/* Synonyms section */}
                    <Box>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', display: 'block', mb: 0.8 }}>
                            Synonyms (synonyms)
                        </Typography>

                        {/* Synonym Chips */}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.8, mb: 1.2 }}>
                            {synonyms.length === 0 ? (
                                <Typography variant="caption" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>
                                    No synonyms added yet.
                                </Typography>
                            ) : (
                                synonyms.map((syn) => (
                                    <Chip
                                        key={syn}
                                        label={syn}
                                        size="small"
                                        onDelete={() => handleDeleteSynonym(syn)}
                                        sx={{
                                            fontWeight: 600,
                                            fontSize: '0.74rem',
                                            bgcolor: isDark ? 'rgba(139, 92, 246, 0.2)' : '#f3e8ff',
                                            color: isDark ? '#c4b5fd' : '#7e22ce',
                                            border: '1px solid',
                                            borderColor: isDark ? 'rgba(139, 92, 246, 0.3)' : '#e9d5ff',
                                        }}
                                    />
                                ))
                            )}
                        </Box>

                        {/* Add Synonym input */}
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            <TextField
                                size="small"
                                placeholder="Add synonym (e.g. Order Line)..."
                                value={newSynonym}
                                onChange={(e) => setNewSynonym(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddSynonym();
                                    }
                                }}
                                fullWidth
                                sx={{ '& .MuiInputBase-input': { fontSize: '0.82rem' } }}
                            />
                            <Button
                                size="small"
                                variant="outlined"
                                onClick={handleAddSynonym}
                                disabled={!newSynonym.trim()}
                                sx={{
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    fontSize: '0.76rem',
                                    px: 1.5,
                                    whiteSpace: 'nowrap',
                                    color: '#8b5cf6',
                                    borderColor: isDark ? 'rgba(139, 92, 246, 0.4)' : '#ddd6fe',
                                }}
                            >
                                Add
                            </Button>
                        </Box>
                    </Box>
                </Box>
            </Paper>

            {/* Bottom Actions & Save Feedback */}
            <Divider sx={{ my: 0.5 }} />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {error && <Alert severity="error">{error}</Alert>}
                {savedSuccess && <Alert severity="success">Concept "{name}" changes saved successfully!</Alert>}
                <Button
                    fullWidth
                    variant="contained"
                    size="medium"
                    startIcon={<SaveIcon />}
                    onClick={handleSave}
                    sx={{
                        bgcolor: '#3b82f6',
                        textTransform: 'none',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        py: 1,
                        '&:hover': { bgcolor: '#2563eb' },
                    }}
                >
                    Save Concept Changes
                </Button>
            </Box>
        </Box>
    );
};

function renderHighlightedTurtle(text: string, isDark: boolean): React.ReactNode {
    const tokenRegex = /(#[^\n]*)|(@(?:prefix|base)\b)|(<[^>]+>)|("[^"\\]*(?:\\.[^"\\]*)*"(?:\^\^\S+|@[a-zA-Z-]+)?)|(:[\w.-]*|\b[a-zA-Z_][\w-]*:[\w.-]*)|(\s+a\s+)|([;,.[\]()])/g;
    const commentColor = isDark ? '#64748b' : '#94a3b8';
    const kwColor = isDark ? '#c084fc' : '#7c3aed';
    const iriColor = isDark ? '#38bdf8' : '#0284c7';
    const strColor = isDark ? '#86efac' : '#15803d';
    const qnameColor = isDark ? '#fbbf24' : '#b45309';
    const punctColor = isDark ? '#94a3b8' : '#64748b';

    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let key = 0;

    while ((match = tokenRegex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            nodes.push(text.slice(lastIndex, match.index));
        }
        const [full, comment, kw, iri, str, qname, aKw, punct] = match;
        const color = comment ? commentColor : kw || aKw ? kwColor : iri ? iriColor : str ? strColor : qname ? qnameColor : punct ? punctColor : undefined;
        nodes.push(
            <span key={key++} style={color ? { color, fontWeight: kw ? 600 : undefined, fontStyle: comment ? 'italic' : undefined } : undefined}>
                {full}
            </span>
        );
        lastIndex = tokenRegex.lastIndex;
    }
    if (lastIndex < text.length) {
        nodes.push(text.slice(lastIndex));
    }
    return nodes;
}

function renderHighlightedXml(text: string, isDark: boolean): React.ReactNode {
    const tagRegex = /(<\?[\s\S]*?\?>|<\/?[\w:-]+(?:\s+[\s\S]*?)?\/?>)/g;
    const attrRegex = /(\s+)([\w:-]+)(=)("[^"]*")/g;
    const tagColor = isDark ? '#38bdf8' : '#0369a1';
    const attrColor = isDark ? '#fbbf24' : '#b45309';
    const valColor = isDark ? '#86efac' : '#15803d';
    const declColor = isDark ? '#c084fc' : '#7c3aed';

    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let key = 0;

    while ((match = tagRegex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            nodes.push(text.slice(lastIndex, match.index));
        }
        const tag = match[0];
        if (tag.startsWith('<?')) {
            nodes.push(<span key={key++} style={{ color: declColor }}>{tag}</span>);
        } else {
            const parts: React.ReactNode[] = [];
            let aLast = 0;
            let aMatch: RegExpExecArray | null;
            attrRegex.lastIndex = 0;
            while ((aMatch = attrRegex.exec(tag)) !== null) {
                if (aMatch.index > aLast) {
                    parts.push(<span key={`t${key++}`} style={{ color: tagColor }}>{tag.slice(aLast, aMatch.index)}</span>);
                }
                const [, ws, attrName, eq, val] = aMatch;
                parts.push(
                    <React.Fragment key={`a${key++}`}>
                        {ws}
                        <span style={{ color: attrColor }}>{attrName}</span>
                        <span style={{ color: tagColor }}>{eq}</span>
                        <span style={{ color: valColor }}>{val}</span>
                    </React.Fragment>
                );
                aLast = attrRegex.lastIndex;
            }
            if (aLast < tag.length) {
                parts.push(<span key={`e${key++}`} style={{ color: tagColor }}>{tag.slice(aLast)}</span>);
            }
            nodes.push(<React.Fragment key={`g${key++}`}>{parts}</React.Fragment>);
        }
        lastIndex = tagRegex.lastIndex;
    }
    if (lastIndex < text.length) {
        nodes.push(text.slice(lastIndex));
    }
    return nodes;
}

export const OssieSidePanel: React.FC<OssieSidePanelProps> = ({
    open,
    model,
    selectedConceptName,
    selectedRelationship,
    initialViewMode = 'visual',
    viewMode: propViewMode,
    onViewModeChange,
    availableConcepts = [],
    onClose,
    onSelectConcept,
    onSelectRelationship,
    onEditConcept,
    onSaveConcept,
    onAddRelationship,
    onSaveRelationship,
    onDeleteRelationship,
    onReverseRelationshipDirection,
    onDirtyChange,
}) => {
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const [localViewMode, setLocalViewMode] = useState<'visual' | 'yaml'>(initialViewMode);
    const [exportFormat, setExportFormat] = useState<'linkml' | 'ossie' | 'turtle' | 'rdfxml'>('linkml');
    const [panelWidth, setPanelWidth] = useState(620);
    const [isResizing, setIsResizing] = useState(false);

    useEffect(() => {
        if (!isResizing) return;
        const handleMouseMove = (e: MouseEvent) => {
            const nextWidth = window.innerWidth - e.clientX;
            const maxWidth = Math.min(1400, window.innerWidth - 80);
            if (nextWidth >= 360 && nextWidth <= maxWidth) {
                setPanelWidth(nextWidth);
            }
        };
        const handleMouseUp = () => setIsResizing(false);
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizing]);
    const viewMode = propViewMode ?? localViewMode;

    const setViewMode = (mode: 'visual' | 'yaml') => {
        setLocalViewMode(mode);
        onViewModeChange?.(mode);
    };
    const [filterText, setFilterText] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (selectedRelationship || selectedConceptName) {
            setViewMode(initialViewMode);
        } else {
            setViewMode('yaml');
        }
    }, [selectedRelationship, selectedConceptName, initialViewMode]);

    const selectedConcept: OssieConcept | null = useMemo(() => {
        if (!selectedConceptName) return null;
        return (model.ontology || []).find((c) => c.concept === selectedConceptName || (c.id && c.id === selectedConceptName)) || null;
    }, [model.ontology, selectedConceptName]);

    const activeRelationship: { sourceConcept: string; relationship: OssieRelationship } | null = useMemo(() => {
        if (!selectedRelationship) return null;
        const src = (model.ontology || []).find((c) => c.concept === selectedRelationship.sourceConcept || (c.id && c.id === selectedRelationship.sourceConcept));
        if (!src) return null;
        const rel = (src.relationships || []).find((r) => r.name === selectedRelationship.relationshipName);
        if (!rel) return null;
        return { sourceConcept: src.concept, relationship: rel };
    }, [model.ontology, selectedRelationship]);


    const linkmlSchema = useMemo(() => {
        try {
            return ossieToLinkml(model);
        } catch (e) {
            console.error('Failed to convert model to LinkML', e);
            return null;
        }
    }, [model]);

    const yamlString = useMemo(() => {
        try {
            if (activeRelationship) {
                return YAML.stringify(activeRelationship.relationship);
            }
            if (selectedConcept) {
                return YAML.stringify(selectedConcept);
            }
            if (exportFormat === 'ossie') {
                return YAML.stringify(model);
            }
            if (!linkmlSchema) return '';
            if (exportFormat === 'turtle') {
                return linkmlToTurtle(linkmlSchema);
            }
            if (exportFormat === 'rdfxml') {
                return linkmlToRdfXml(linkmlSchema);
            }
            return YAML.stringify(linkmlSchema);
        } catch (e) {
            console.error('Failed to serialize ontology', e);
            return '';
        }
    }, [model, linkmlSchema, selectedConcept, activeRelationship, exportFormat]);

    const handleCopy = () => {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(yamlString);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const mimeType =
            exportFormat === 'turtle'
                ? 'text/turtle;charset=utf-8;'
                : exportFormat === 'rdfxml'
                    ? 'application/rdf+xml;charset=utf-8;'
                    : 'text/yaml;charset=utf-8;';
        const ext =
            exportFormat === 'turtle'
                ? 'ttl'
                : exportFormat === 'rdfxml'
                    ? 'owl'
                    : 'yaml';
        const blob = new Blob([yamlString], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        let filename = `${model.name || 'ontology'}.${ext}`;
        if (activeRelationship) {
            filename = `${activeRelationship.sourceConcept}_${activeRelationship.relationship.name}.yaml`;
        } else if (selectedConcept) {
            filename = `${selectedConcept.id || toSnakeCase(selectedConcept.concept)}.yaml`;
        }
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const totalModelRels = useMemo(() => {
        return (model.ontology || []).reduce((acc, c) => acc + (c.relationships?.length || 0), 0);
    }, [model.ontology]);


    return (
        <Drawer
            anchor="right"
            open={open}
            onClose={onClose}
            variant="persistent"
            slotProps={{
                paper: {
                    sx: {
                        width: { xs: '100%', sm: panelWidth },
                        maxWidth: 'calc(100vw - 48px)',
                        bgcolor: isDark ? '#121212' : '#ffffff',
                        color: isDark ? '#ffffff' : '#000000',
                        borderLeft: '1px solid',
                        borderColor: isDark ? '#333333' : '#e2e8f0',
                        display: 'flex',
                        flexDirection: 'column',
                        boxShadow: 'var(--m3-elevation-3, -4px 0 24px rgba(0,0,0,0.15))',
                    },
                },
            }}
        >
            {/* Left-edge resize handle */}
            <Box
                onMouseDown={(e) => {
                    e.preventDefault();
                    setIsResizing(true);
                }}
                sx={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 6,
                    cursor: 'col-resize',
                    zIndex: 10,
                    '&:hover': {
                        bgcolor: isDark ? 'rgba(59, 130, 246, 0.35)' : 'rgba(59, 130, 246, 0.25)',
                    },
                }}
            />
            {/* Header */}
            <Box
                sx={{
                    p: 1.8,
                    px: 2.2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid',
                    borderColor: isDark ? '#262626' : '#e2e8f0',
                    bgcolor: isDark ? '#1a1a1a' : '#f8fafc',
                    gap: 1.5,
                }}
            >
                {/* Left: Relationship, Concept or Model Header */}
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                    {activeRelationship ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Tooltip title={`Back to concept "${activeRelationship.sourceConcept}"`}>
                                <IconButton
                                    size="small"
                                    onClick={() => {
                                        onSelectRelationship?.(null);
                                        onSelectConcept(activeRelationship.sourceConcept);
                                    }}
                                    sx={{ p: 0.5, color: 'text.secondary' }}
                                >
                                    <ArrowBackIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                            </Tooltip>
                            <RelationshipIcon sx={{ color: '#3b82f6', fontSize: 20 }} />
                            <Box sx={{ minWidth: 0 }}>
                                <Typography
                                    variant="subtitle1"
                                    noWrap
                                    sx={{ fontWeight: 700, fontSize: '0.98rem', lineHeight: 1.2 }}
                                >
                                    {activeRelationship.relationship.name}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{ color: 'text.secondary', fontSize: '0.7rem', display: 'block' }}
                                >
                                    Connector: {activeRelationship.sourceConcept} → {activeRelationship.relationship.roles?.[0]?.concept || ''}
                                </Typography>
                            </Box>
                        </Box>
                    ) : selectedConcept ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Tooltip title="View full ontology model">
                                <IconButton
                                    size="small"
                                    onClick={() => onSelectConcept(null)}
                                    sx={{ p: 0.5, color: 'text.secondary' }}
                                >
                                    <ArrowBackIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                            </Tooltip>
                            <IsometricCubeIcon size={20} />
                            <Box sx={{ minWidth: 0 }}>
                                <Typography
                                    variant="subtitle1"
                                    noWrap
                                    sx={{ fontWeight: 700, fontSize: '0.98rem', lineHeight: 1.2 }}
                                >
                                    {selectedConcept.concept}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{ color: 'text.secondary', fontSize: '0.7rem', display: 'block' }}
                                >
                                    Concept in {model.name}
                                </Typography>
                            </Box>
                        </Box>
                    ) : (
                        <Box sx={{ minWidth: 0 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                                    LinkML Ontology Spec
                                </Typography>
                                <Tooltip title="View LinkML specification">
                                    <Chip
                                        component="a"
                                        href="https://linkml.io/linkml/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        clickable
                                        size="small"
                                        icon={<OpenInNewIcon sx={{ fontSize: '13px !important' }} />}
                                        label="LinkML"
                                        sx={{
                                            height: 22,
                                            fontSize: '0.7rem',
                                            fontWeight: 600,
                                            bgcolor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe',
                                            color: isDark ? '#93c5fd' : '#1d4ed8',
                                            cursor: 'pointer',
                                        }}
                                    />
                                </Tooltip>
                            </Box>
                            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                                {model.name} • {(model.ontology || []).length} concepts • {totalModelRels} relationships
                            </Typography>
                        </Box>
                    )}
                </Box>

                {/* Right: View Mode Toggle & Action Buttons */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                    {/* Visual / YAML Form Toggle */}
                    {(activeRelationship || selectedConcept) && (
                        <ToggleButtonGroup
                            value={viewMode}
                            exclusive
                            onChange={(_, val) => {
                                if (val) setViewMode(val);
                            }}
                            size="small"
                            sx={{
                                height: 28,
                                bgcolor: isDark ? '#262626' : '#e2e8f0',
                                borderRadius: 1.5,
                                '& .MuiToggleButton-root': {
                                    px: 1.2,
                                    py: 0.2,
                                    fontSize: '0.74rem',
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    border: 'none',
                                    color: isDark ? '#94a3b8' : '#64748b',
                                    '&.Mui-selected': {
                                        bgcolor: '#3b82f6',
                                        color: '#ffffff',
                                        '&:hover': { bgcolor: '#2563eb' },
                                    },
                                },
                            }}
                        >
                            <ToggleButton value="visual">
                                <AutoAwesomeIcon sx={{ fontSize: 13, mr: 0.5 }} />
                                Visual
                            </ToggleButton>
                            <ToggleButton value="yaml">
                                <CodeIcon sx={{ fontSize: 13, mr: 0.5 }} />
                                YAML
                            </ToggleButton>
                        </ToggleButtonGroup>
                    )}

                    <Tooltip title={copied ? 'Copied to clipboard!' : 'Copy YAML'}>
                        <Button
                            size="small"
                            variant="outlined"
                            onClick={handleCopy}
                            startIcon={copied ? <CheckIcon sx={{ color: '#10b981', fontSize: 14 }} /> : <ContentCopyIcon sx={{ fontSize: 14 }} />}
                            sx={{
                                minWidth: 70,
                                textTransform: 'none',
                                fontSize: '0.74rem',
                                py: 0.3,
                                borderColor: isDark ? '#333333' : '#cbd5e1',
                                color: isDark ? '#ffffff' : '#334155',
                            }}
                        >
                            {copied ? 'Copied' : 'Copy'}
                        </Button>
                    </Tooltip>

                    <Tooltip title="Download .yaml file">
                        <IconButton
                            size="small"
                            onClick={handleDownload}
                            sx={{
                                color: 'text.secondary',
                                border: '1px solid',
                                borderColor: isDark ? '#333333' : '#cbd5e1',
                                p: 0.5,
                            }}
                        >
                            <DownloadIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                    </Tooltip>

                    <IconButton
                        size="small"
                        onClick={() => {
                            onSelectRelationship?.(null);
                            onClose();
                        }}
                        sx={{ color: 'text.secondary' }}
                    >
                        <CloseIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Box>
            </Box>

            {/* Quick Concept Bar (when viewing full model) */}
            {!activeRelationship && !selectedConcept && (
                <Box
                    sx={{
                        px: 2,
                        py: 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        overflowX: 'auto',
                        borderBottom: '1px solid',
                        borderColor: isDark ? '#262626' : '#e2e8f0',
                        bgcolor: isDark ? '#161616' : '#f1f5f9',
                    }}
                >
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, flexShrink: 0 }}>
                        <LayersIcon sx={{ fontSize: 13, mr: 0.5, verticalAlign: 'middle' }} />
                        Concepts:
                    </Typography>
                    {(model.ontology || []).map((c) => (
                        <Chip
                            key={c.concept}
                            icon={<IsometricCubeIcon size={12} />}
                            label={c.concept}
                            size="small"
                            onClick={() => onSelectConcept(c.concept)}
                            clickable
                            sx={{
                                height: 22,
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                flexShrink: 0,
                                bgcolor: isDark ? '#262626' : '#ffffff',
                                border: '1px solid',
                                borderColor: isDark ? '#333333' : '#cbd5e1',
                            }}
                        />
                    ))}
                </Box>
            )}

            {/* Content Body: Relationship Editor, Concept Visual or YAML */}
            {activeRelationship ? (
                viewMode === 'visual' ? (
                    <Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
                        <RelationshipEditorView
                            sourceConcept={activeRelationship.sourceConcept}
                            relationship={activeRelationship.relationship}
                            availableConcepts={availableConcepts}
                            isDark={isDark}
                            onSelectConcept={onSelectConcept}
                            onSaveRelationship={onSaveRelationship}
                            onDeleteRelationship={onDeleteRelationship}
                            onReverseRelationshipDirection={onReverseRelationshipDirection}
                        />
                    </Box>
                ) : (
                    <>
                        <Box
                            sx={{
                                px: 2,
                                py: 1,
                                borderBottom: '1px solid',
                                borderColor: isDark ? '#262626' : '#e2e8f0',
                                bgcolor: isDark ? '#141414' : '#ffffff',
                            }}
                        >
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    bgcolor: isDark ? '#202020' : '#f1f5f9',
                                    borderRadius: 1,
                                    px: 1.5,
                                    py: 0.4,
                                }}
                            >
                                <SearchIcon sx={{ fontSize: 15, color: 'text.secondary', mr: 1 }} />
                                <InputBase
                                    placeholder={`Filter ${activeRelationship.relationship.name} YAML...`}
                                    value={filterText}
                                    onChange={(e) => setFilterText(e.target.value)}
                                    fullWidth
                                    sx={{
                                        fontSize: '0.8rem',
                                        fontFamily: "'JetBrains Mono', monospace",
                                        color: isDark ? '#ffffff' : '#0f172a',
                                    }}
                                />
                                {filterText && (
                                    <IconButton size="small" onClick={() => setFilterText('')} sx={{ p: 0.2 }}>
                                        <CloseIcon sx={{ fontSize: 13 }} />
                                    </IconButton>
                                )}
                            </Box>
                        </Box>
                        <Box sx={{ flexGrow: 1, overflow: 'auto', p: 0, bgcolor: isDark ? '#141414' : '#ffffff' }}>
                            <InteractiveYaml data={activeRelationship.relationship} filterText={filterText} />
                        </Box>
                    </>
                )
            ) : selectedConcept && viewMode === 'visual' ? (
                <Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
                    <ConceptEditorView
                        concept={selectedConcept}
                        model={model}
                        availableConcepts={availableConcepts}
                        isDark={isDark}
                        onSelectConcept={onSelectConcept}
                        onSelectRelationship={onSelectRelationship}
                        onSaveConcept={onSaveConcept}
                        onAddRelationship={onAddRelationship}
                        onDeleteRelationship={onDeleteRelationship}
                        onDirtyChange={onDirtyChange}
                    />
                </Box>
            ) : (
                <>
                    {/* Format Switcher for Full Model View */}
                    {!activeRelationship && !selectedConcept && (
                        <Box
                            sx={{
                                px: 2,
                                py: 1,
                                borderBottom: '1px solid',
                                borderColor: isDark ? '#262626' : '#e2e8f0',
                                bgcolor: isDark ? '#181818' : '#f8fafc',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 1,
                            }}
                        >
                            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                                Format
                            </Typography>
                            <ToggleButtonGroup
                                value={exportFormat}
                                exclusive
                                onChange={(_, val) => {
                                    if (val) setExportFormat(val);
                                }}
                                size="small"
                                sx={{
                                    height: 26,
                                    '& .MuiToggleButton-root': {
                                        px: 1.2,
                                        py: 0.2,
                                        fontSize: '0.72rem',
                                        fontWeight: 600,
                                        textTransform: 'none',
                                        '&.Mui-selected': {
                                            bgcolor: '#3b82f6',
                                            color: '#ffffff',
                                            '&:hover': { bgcolor: '#2563eb' },
                                        },
                                    },
                                }}
                            >
                                <ToggleButton value="linkml">LinkML</ToggleButton>
                                <ToggleButton value="ossie">Ossie</ToggleButton>
                                <ToggleButton value="turtle">OWL (TTL)</ToggleButton>
                                <ToggleButton value="rdfxml">RDF/XML</ToggleButton>
                            </ToggleButtonGroup>
                        </Box>
                    )}

                    {/* Search filter for YAML */}
                    <Box
                        sx={{
                            px: 2,
                            py: 1,
                            borderBottom: '1px solid',
                            borderColor: isDark ? '#262626' : '#e2e8f0',
                            bgcolor: isDark ? '#141414' : '#ffffff',
                        }}
                    >
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                bgcolor: isDark ? '#202020' : '#f1f5f9',
                                borderRadius: 1,
                                px: 1.5,
                                py: 0.4,
                            }}
                        >
                            <SearchIcon sx={{ fontSize: 15, color: 'text.secondary', mr: 1 }} />
                            <InputBase
                                placeholder={
                                    selectedConcept
                                        ? `Filter ${selectedConcept.concept} YAML...`
                                        : 'Filter ontology YAML keys or values...'
                                }
                                value={filterText}
                                onChange={(e) => setFilterText(e.target.value)}
                                fullWidth
                                sx={{
                                    fontSize: '0.8rem',
                                    fontFamily: "'JetBrains Mono', monospace",
                                    color: isDark ? '#ffffff' : '#0f172a',
                                }}
                            />
                            {filterText && (
                                <IconButton size="small" onClick={() => setFilterText('')} sx={{ p: 0.2 }}>
                                    <CloseIcon sx={{ fontSize: 13 }} />
                                </IconButton>
                            )}
                        </Box>
                    </Box>

                    {/* Interactive YAML / Serialized View */}
                    <Box
                        sx={{
                            flexGrow: 1,
                            overflow: 'auto',
                            p: 0,
                            bgcolor: isDark ? '#141414' : '#ffffff',
                        }}
                    >
                        {!activeRelationship && !selectedConcept && (exportFormat === 'turtle' || exportFormat === 'rdfxml') ? (
                            <Box
                                component="pre"
                                sx={{
                                    m: 0,
                                    p: 2,
                                    fontFamily: "'JetBrains Mono', monospace",
                                    fontSize: '0.78rem',
                                    lineHeight: 1.55,
                                    color: isDark ? '#e2e8f0' : '#0f172a',
                                    whiteSpace: 'pre',
                                    overflowX: 'auto',
                                }}
                            >
                                {(() => {
                                    const displayText = filterText
                                        ? yamlString
                                            .split('\n')
                                            .filter((line) => line.toLowerCase().includes(filterText.toLowerCase()))
                                            .join('\n')
                                        : yamlString;
                                    return exportFormat === 'turtle'
                                        ? renderHighlightedTurtle(displayText, isDark)
                                        : renderHighlightedXml(displayText, isDark);
                                })()}
                            </Box>
                        ) : (
                            <InteractiveYaml
                                data={
                                    activeRelationship
                                        ? activeRelationship.relationship
                                        : selectedConcept
                                            ? selectedConcept
                                            : exportFormat === 'ossie'
                                                ? model
                                                : (linkmlSchema || model)
                                }
                                filterText={filterText}
                            />
                        )}
                    </Box>
                </>
            )}
        </Drawer>
    );
};

export default OssieSidePanel;
