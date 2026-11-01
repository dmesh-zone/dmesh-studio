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

import React, { useState, useMemo, useEffect } from 'react';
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
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Alert,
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
} from '@mui/icons-material';
import YAML from 'yaml';
import { OssieOntology, OssieConcept, OssieRelationship, Multiplicity, toSnakeCase } from './types';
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
    availableConcepts?: string[];
    onClose: () => void;
    onSelectConcept: (conceptName: string | null) => void;
    onSelectRelationship?: (info: SelectedRelationshipInfo | null) => void;
    onEditConcept?: (concept: OssieConcept) => void;
    onAddRelationship?: (conceptName: string) => void;
    onSaveRelationship?: (
        sourceConcept: string,
        relationship: OssieRelationship,
        oldRelationshipName?: string
    ) => void;
    onDeleteRelationship?: (sourceConcept: string, relName: string) => void;
    onReverseRelationshipDirection?: (sourceConcept: string, relName: string) => void;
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
    const [error, setError] = useState<string | null>(null);
    const [savedSuccess, setSavedSuccess] = useState(false);

    useEffect(() => {
        setName(relationship.name);
        setTargetConcept(relationship.roles?.[0]?.concept || '');
        setMultiplicity(relationship.multiplicity || 'ManyToOne');
        setVerbalize(relationship.verbalizes?.[0] || '');
        setDescription(relationship.description || '');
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

export const OssieSidePanel: React.FC<OssieSidePanelProps> = ({
    open,
    model,
    selectedConceptName,
    selectedRelationship,
    initialViewMode = 'visual',
    availableConcepts = [],
    onClose,
    onSelectConcept,
    onSelectRelationship,
    onEditConcept,
    onAddRelationship,
    onSaveRelationship,
    onDeleteRelationship,
    onReverseRelationshipDirection,
}) => {
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const [viewMode, setViewMode] = useState<'visual' | 'yaml'>(initialViewMode);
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

    // Incoming relationships where target concept is selectedConcept
    const incomingRelationships = useMemo(() => {
        if (!selectedConcept) return [];
        const results: Array<{ sourceConcept: string; relationship: OssieRelationship }> = [];
        for (const c of model.ontology || []) {
            if (c.concept === selectedConcept.concept) continue;
            for (const rel of c.relationships || []) {
                if (rel.roles?.some((role) => role.concept === selectedConcept.concept || (selectedConcept.id && role.concept === selectedConcept.id))) {
                    results.push({
                        sourceConcept: c.concept,
                        relationship: rel,
                    });
                }
            }
        }
        return results;
    }, [model.ontology, selectedConcept]);

    const yamlString = useMemo(() => {
        try {
            if (activeRelationship) {
                return YAML.stringify(activeRelationship.relationship);
            }
            if (selectedConcept) {
                return YAML.stringify(selectedConcept);
            }
            return YAML.stringify(model);
        } catch (e) {
            console.error('Failed to stringify YAML', e);
            return '';
        }
    }, [model, selectedConcept, activeRelationship]);

    const handleCopy = () => {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(yamlString);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const blob = new Blob([yamlString], { type: 'text/yaml;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        let filename = `${model.name || 'ossie-ontology'}.yaml`;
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

    const isIdentifiedBy = (propName: string): boolean => {
        return selectedConcept?.identify_by?.includes(propName) ?? false;
    };

    // Render Concept in Visual Form
    const renderConceptVisual = () => {
        if (!selectedConcept) return null;

        const isValueType = selectedConcept.type === 'ValueType';
        const entityNamesSet = new Set(
            (model.ontology || [])
                .filter((c) => c.type !== 'ValueType')
                .map((c) => c.concept)
        );

        const allRels = selectedConcept.relationships || [];
        const properties = allRels.filter((r) => {
            const target = r.roles?.[0]?.concept;
            return !target || !entityNamesSet.has(target);
        });
        const outgoing = allRels.filter((r) => {
            const target = r.roles?.[0]?.concept;
            return target && entityNamesSet.has(target);
        });
        const identifyByList = selectedConcept.identify_by || [];

        return (
            <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                {/* Concept Overview Card */}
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
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                            <IsometricCubeIcon size={24} />
                            <Box>
                                <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.2rem', lineHeight: 1.2 }}>
                                    {selectedConcept.concept}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontFamily: "'JetBrains Mono', monospace",
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                        color: isDark ? '#94a3b8' : '#64748b',
                                        display: 'block',
                                        mt: 0.2,
                                    }}
                                >
                                    id: {selectedConcept.id || toSnakeCase(selectedConcept.concept)}
                                </Typography>
                            </Box>
                        </Box>
                        <Chip
                            size="small"
                            label={selectedConcept.type || 'EntityType'}
                            sx={{
                                fontWeight: 700,
                                fontSize: '0.72rem',
                                bgcolor: isValueType
                                    ? isDark ? 'rgba(139, 92, 246, 0.2)' : '#ede9fe'
                                    : isDark ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe',
                                color: isValueType
                                    ? isDark ? '#c4b5fd' : '#7c3aed'
                                    : isDark ? '#93c5fd' : '#1d4ed8',
                                border: '1px solid',
                                borderColor: isValueType
                                    ? isDark ? 'rgba(139, 92, 246, 0.3)' : '#ddd6fe'
                                    : isDark ? 'rgba(59, 130, 246, 0.3)' : '#bfdbfe',
                            }}
                        />
                    </Box>

                    {selectedConcept.description ? (
                        <Typography
                            variant="body2"
                            sx={{
                                color: 'text.secondary',
                                fontSize: '0.82rem',
                                fontStyle: 'italic',
                                borderLeft: '3px solid #3b82f6',
                                pl: 1.5,
                                my: 1.5,
                            }}
                        >
                            {selectedConcept.description}
                        </Typography>
                    ) : (
                        <Typography
                            variant="caption"
                            sx={{ color: 'text.disabled', fontStyle: 'italic', display: 'block', my: 1 }}
                        >
                            No description provided.
                        </Typography>
                    )}

                    {/* Stats Summary Pills */}
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.8, mt: 1.5 }}>
                        <Chip
                            size="small"
                            label={`${properties.length} Properties`}
                            sx={{ fontSize: '0.72rem', height: 22, fontWeight: 600 }}
                        />
                        {identifyByList.length > 0 && (
                            <Chip
                                size="small"
                                icon={<KeyIcon sx={{ fontSize: '12px !important', color: '#f59e0b !important' }} />}
                                label={`${identifyByList.length} Key Identifier${identifyByList.length > 1 ? 's' : ''}`}
                                sx={{
                                    fontSize: '0.72rem',
                                    height: 22,
                                    fontWeight: 600,
                                    bgcolor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#fef3c7',
                                    color: isDark ? '#fbbf24' : '#b45309',
                                }}
                            />
                        )}
                        <Chip
                            size="small"
                            label={`${outgoing.length} Outgoing Relationships`}
                            sx={{ fontSize: '0.72rem', height: 22, fontWeight: 600 }}
                        />
                        <Chip
                            size="small"
                            label={`${incomingRelationships.length} Incoming References`}
                            sx={{ fontSize: '0.72rem', height: 22, fontWeight: 600 }}
                        />
                    </Box>
                </Paper>

                {/* Identifiers Section */}
                {identifyByList.length > 0 && (
                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                            <KeyIcon sx={{ fontSize: 16, color: '#f59e0b' }} />
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                                Unique Identifiers (`identify_by`)
                            </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                            {identifyByList.map((idKey) => (
                                <Chip
                                    key={idKey}
                                    icon={<KeyIcon sx={{ fontSize: '12px !important', color: '#f59e0b !important' }} />}
                                    label={idKey}
                                    sx={{
                                        fontWeight: 700,
                                        fontFamily: "'JetBrains Mono', monospace",
                                        fontSize: '0.78rem',
                                        bgcolor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#fef3c7',
                                        color: isDark ? '#fbbf24' : '#92400e',
                                        border: '1px solid',
                                        borderColor: isDark ? 'rgba(245, 158, 11, 0.3)' : '#fde68a',
                                    }}
                                />
                            ))}
                        </Box>
                    </Box>
                )}

                {/* Properties Section */}
                <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                            Properties ({properties.length})
                        </Typography>
                    </Box>

                    {properties.length === 0 ? (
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
                                No properties or ValueType relationships defined on this concept.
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
                            {properties.map((propRel, idx) => {
                                const propName = propRel.name;
                                const propType = propRel.roles?.[0]?.concept || 'ValueType';
                                const isKey = isIdentifiedBy(propName);
                                const typeColors = getTypeColor(propType);
                                return (
                                    <Box
                                        key={propName + idx}
                                        sx={{
                                            p: 1.25,
                                            px: 1.5,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 1,
                                            borderBottom:
                                                idx < properties.length - 1
                                                    ? '1px solid'
                                                    : 'none',
                                            borderColor: isDark ? '#334155' : '#f1f5f9',
                                            '&:hover': {
                                                bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                                            },
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                                            {isKey && (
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
                                                        color: isKey
                                                            ? isDark ? '#fbbf24' : '#b45309'
                                                            : isDark ? '#f1f5f9' : '#1e293b',
                                                    }}
                                                >
                                                    {propName}
                                                </Typography>
                                                {propRel.verbalizes && propRel.verbalizes.length > 0 && (
                                                    <Typography
                                                        variant="caption"
                                                        sx={{ color: 'text.secondary', fontSize: '0.72rem', display: 'block' }}
                                                    >
                                                        {propRel.verbalizes[0]}
                                                    </Typography>
                                                )}
                                                {propRel.description && (
                                                    <Typography
                                                        variant="caption"
                                                        sx={{ color: 'text.secondary', fontSize: '0.72rem', display: 'block' }}
                                                    >
                                                        {propRel.description}
                                                    </Typography>
                                                )}
                                            </Box>
                                        </Box>

                                        <Chip
                                            size="small"
                                            label={propType}
                                            sx={{
                                                height: 20,
                                                fontSize: '0.68rem',
                                                fontFamily: "'JetBrains Mono', monospace",
                                                fontWeight: 600,
                                                bgcolor: typeColors.bg,
                                                color: typeColors.text,
                                            }}
                                        />
                                    </Box>
                                );
                            })}
                        </Paper>
                    )}
                </Box>

                {/* Outgoing Relationships Section */}
                <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                            Outgoing Relationships ({outgoing.length})
                        </Typography>
                        {onAddRelationship && (
                            <Button
                                size="small"
                                startIcon={<AddIcon sx={{ fontSize: 14 }} />}
                                onClick={() => onAddRelationship(selectedConcept.concept)}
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

                    {outgoing.length === 0 ? (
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
                                No outgoing relationships configured.
                            </Typography>
                        </Box>
                    ) : (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            {outgoing.map((rel, idx) => {
                                const targetName = rel.roles?.[0]?.concept || selectedConcept.concept;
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
                                                sourceConcept: selectedConcept.concept,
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
                                                {onDeleteRelationship && (
                                                    <Tooltip title={`Delete relationship "${rel.name}"`}>
                                                        <IconButton
                                                            size="small"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onDeleteRelationship(selectedConcept.concept, rel.name);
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
                                    </Paper>
                                );
                            })}
                        </Box>
                    )}
                </Box>

                {/* Incoming Relationships (Referenced By) Section */}
                <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem', mb: 1 }}>
                        Incoming Relationships ({incomingRelationships.length})
                    </Typography>

                    {incomingRelationships.length === 0 ? (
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
                                No other concepts reference this concept.
                            </Typography>
                        </Box>
                    ) : (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            {incomingRelationships.map(({ sourceConcept, relationship }, idx) => {
                                const multColors = getMultiplicityColor(relationship.multiplicity);
                                return (
                                    <Paper
                                        key={sourceConcept + relationship.name + idx}
                                        elevation={0}
                                        sx={{
                                            p: 1.5,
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
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.8 }}>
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
                                                        fontFamily: "'JetBrains Mono', monospace",
                                                        fontWeight: 600,
                                                        fontSize: '0.72rem',
                                                        color: isDark ? '#94a3b8' : '#64748b',
                                                    }}
                                                >
                                                    ({relationship.multiplicity === 'OneToOne' ? '1' : 'N'})
                                                </Typography>
                                                <ArrowForwardIcon sx={{ fontSize: 13, color: 'text.secondary' }} />
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        fontFamily: "'JetBrains Mono', monospace",
                                                        fontWeight: 600,
                                                        fontSize: '0.72rem',
                                                        color: isDark ? '#94a3b8' : '#64748b',
                                                    }}
                                                >
                                                    (1)
                                                </Typography>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        fontWeight: 600,
                                                        fontFamily: "'JetBrains Mono', monospace",
                                                        color: isDark ? '#94a3b8' : '#475569',
                                                    }}
                                                >
                                                    {relationship.name}
                                                </Typography>
                                            </Box>
                                            <Chip
                                                size="small"
                                                label={`${relationship.multiplicity || 'ManyToOne'} (${relationship.multiplicity === 'OneToOne' ? '1:1' : 'N:1'})`}
                                                sx={{
                                                    height: 20,
                                                    fontSize: '0.66rem',
                                                    fontWeight: 700,
                                                    bgcolor: multColors.bg,
                                                    color: multColors.text,
                                                    border: `1px solid ${multColors.border}`,
                                                }}
                                            />
                                        </Box>

                                        {relationship.verbalizes && relationship.verbalizes.length > 0 && (
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    color: 'text.secondary',
                                                    fontStyle: 'italic',
                                                    display: 'block',
                                                }}
                                            >
                                                {relationship.verbalizes[0]}
                                            </Typography>
                                        )}
                                    </Paper>
                                );
                            })}
                        </Box>
                    )}
                </Box>

                {/* Bottom Actions */}
                <Divider sx={{ my: 1 }} />
                <Box sx={{ display: 'flex', gap: 1.5 }}>
                    {onEditConcept && (
                        <Button
                            fullWidth
                            variant="contained"
                            startIcon={<EditIcon sx={{ fontSize: 16 }} />}
                            onClick={() => onEditConcept(selectedConcept)}
                            sx={{
                                bgcolor: '#3b82f6',
                                textTransform: 'none',
                                fontWeight: 600,
                                fontSize: '0.82rem',
                                '&:hover': { bgcolor: '#2563eb' },
                            }}
                        >
                            Edit Concept
                        </Button>
                    )}
                    {onAddRelationship && (
                        <Button
                            fullWidth
                            variant="outlined"
                            startIcon={<AddIcon sx={{ fontSize: 16 }} />}
                            onClick={() => onAddRelationship(selectedConcept.concept)}
                            sx={{
                                textTransform: 'none',
                                fontWeight: 600,
                                fontSize: '0.82rem',
                                borderColor: isDark ? '#444444' : '#cbd5e1',
                                color: isDark ? '#ffffff' : '#334155',
                            }}
                        >
                            Add Relationship
                        </Button>
                    )}
                </Box>
            </Box>
        );
    };

    return (
        <Drawer
            anchor="right"
            open={open}
            onClose={onClose}
            variant="persistent"
            slotProps={{
                paper: {
                    sx: {
                        width: { xs: '100%', sm: 540, md: 620 },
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
                                    Ossie Ontology Spec YAML
                                </Typography>
                                <Tooltip title="View Apache Ossie Ontology specification">
                                    <Chip
                                        component="a"
                                        href="https://github.com/apache/ossie/blob/main/ontology/ontology.md"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        clickable
                                        size="small"
                                        icon={<OpenInNewIcon sx={{ fontSize: '13px !important' }} />}
                                        label="v0.2.0.dev0"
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
                    {renderConceptVisual()}
                </Box>
            ) : (
                <>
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

                    {/* Interactive YAML View */}
                    <Box
                        sx={{
                            flexGrow: 1,
                            overflow: 'auto',
                            p: 0,
                            bgcolor: isDark ? '#141414' : '#ffffff',
                        }}
                    >
                        <InteractiveYaml
                            data={selectedConcept || model}
                            filterText={filterText}
                        />
                    </Box>
                </>
            )}
        </Drawer>
    );
};

export default OssieSidePanel;
