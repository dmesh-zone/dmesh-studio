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

import React, { useState, useEffect } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Box,
    Typography,
    Alert,
    FormControl,
    FormLabel,
    RadioGroup,
    FormControlLabel,
    Radio,
    Autocomplete,
    Chip,
} from '@mui/material';
import { Schema as SchemaIcon } from '@mui/icons-material';
import { OssieConcept, ConceptType, BUILT_IN_CONCEPTS, toSnakeCase } from './types';

interface ConceptDialogProps {
    open: boolean;
    initialConcept?: OssieConcept | null;
    existingNames: string[];
    onClose: () => void;
    onSave: (concept: OssieConcept) => void;
}

export const ConceptDialog: React.FC<ConceptDialogProps> = ({
    open,
    initialConcept,
    existingNames,
    onClose,
    onSave,
}) => {
    const isEdit = Boolean(initialConcept);

    const [concept, setConcept] = useState('');
    const [type, setType] = useState<ConceptType>('EntityType');
    const [description, setDescription] = useState('');
    const [extendsValues, setExtendsValues] = useState<string[]>([]);
    const [identifyBy, setIdentifyBy] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (open) {
            if (initialConcept) {
                setConcept(initialConcept.concept);
                setType(initialConcept.type);
                setDescription(initialConcept.description || '');
                setExtendsValues(initialConcept.extends || []);
                setIdentifyBy((initialConcept.identify_by || []).join(', '));
            } else {
                setConcept('');
                setType('EntityType');
                setDescription('');
                setExtendsValues([]);
                setIdentifyBy('');
            }
            setError(null);
        }
    }, [open, initialConcept]);

    const handleSave = () => {
        const trimmedConcept = concept.trim();
        if (!trimmedConcept) {
            setError('Concept name is required.');
            return;
        }

        const conceptId = toSnakeCase(trimmedConcept);

        // Check duplicate name or ID if not editing same item
        const duplicate = existingNames.some(
            (n) => n.toLowerCase() === trimmedConcept.toLowerCase() || n.toLowerCase() === conceptId.toLowerCase()
        );

        if (!isEdit && duplicate) {
            setError(`A concept named '${trimmedConcept}' (id: '${conceptId}') already exists in this ontology.`);
            return;
        }
        if (
            isEdit &&
            initialConcept &&
            initialConcept.concept !== trimmedConcept &&
            initialConcept.id !== conceptId &&
            duplicate
        ) {
            setError(`A concept named '${trimmedConcept}' (id: '${conceptId}') already exists in this ontology.`);
            return;
        }

        const identifyList = identifyBy
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

        const newConcept: OssieConcept = {
            ...(initialConcept || {}),
            id: conceptId,
            concept: trimmedConcept,
            type,
            ...(description.trim() ? { description: description.trim() } : {}),
            ...(extendsValues.length > 0 ? { extends: extendsValues } : {}),
            ...(identifyList.length > 0 ? { identify_by: identifyList } : {}),
            relationships: initialConcept?.relationships || [],
        };

        onSave(newConcept);
        onClose();
    };

    const extendsOptions = Array.from(
        new Set([
            ...BUILT_IN_CONCEPTS,
            ...existingNames.filter((n) => n !== concept.trim()),
        ])
    );

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SchemaIcon sx={{ color: '#3b82f6' }} />
                <Typography variant="h6" component="span" sx={{ fontWeight: 700 }}>
                    {isEdit ? 'Edit Ontology Concept' : 'Add New Ontology Concept'}
                </Typography>
            </DialogTitle>

            <DialogContent dividers>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 1 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
                        <TextField
                            label="Concept Business Name"
                            placeholder="e.g. Order Item, Customer, Category"
                            value={concept}
                            onChange={(e) => {
                                setConcept(e.target.value);
                                setError(null);
                            }}
                            required
                            fullWidth
                            size="small"
                            helperText="Business name for this concept (e.g. Order Item)"
                        />
                        {concept.trim() && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, pl: 0.5 }}>
                                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                                    Generated ID:
                                </Typography>
                                <Chip
                                    size="small"
                                    label={`id: "${toSnakeCase(concept.trim())}"`}
                                    sx={{
                                        height: 20,
                                        fontSize: '0.72rem',
                                        fontFamily: "'JetBrains Mono', monospace",
                                        fontWeight: 600,
                                        bgcolor: 'rgba(59, 130, 246, 0.12)',
                                        color: '#2563eb',
                                        border: '1px solid rgba(59, 130, 246, 0.25)',
                                    }}
                                />
                            </Box>
                        )}
                    </Box>

                    {/* Concept Type Selector */}
                    <FormControl component="fieldset">
                        <FormLabel sx={{ fontSize: '0.82rem', fontWeight: 600, color: 'text.primary', mb: 0.5 }}>
                            Concept Type (Ossie ConceptType)
                        </FormLabel>
                        <RadioGroup
                            row
                            value={type}
                            onChange={(e) => setType(e.target.value as ConceptType)}
                        >
                            <FormControlLabel
                                value="EntityType"
                                control={<Radio size="small" sx={{ color: '#3b82f6', '&.Mui-checked': { color: '#3b82f6' } }} />}
                                label={
                                    <Box>
                                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.84rem' }}>
                                            EntityType
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.72rem' }}>
                                            Real-world entity referenced by relations
                                        </Typography>
                                    </Box>
                                }
                                sx={{ mr: 3 }}
                            />
                            <FormControlLabel
                                value="ValueType"
                                control={<Radio size="small" sx={{ color: '#8b5cf6', '&.Mui-checked': { color: '#8b5cf6' } }} />}
                                label={
                                    <Box>
                                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.84rem' }}>
                                            ValueType
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.72rem' }}>
                                            Data type with semantic meaning
                                        </Typography>
                                    </Box>
                                }
                            />
                        </RadioGroup>
                    </FormControl>

                    {/* Extends (Supertypes) */}
                    <Autocomplete
                        multiple
                        freeSolo
                        options={extendsOptions}
                        value={extendsValues}
                        onChange={(_e, newValue) => setExtendsValues(newValue)}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label="Extends (Supertypes)"
                                placeholder="e.g. Any, String, Integer, Person"
                                size="small"
                                fullWidth
                                helperText="Names of supertypes this concept extends (e.g., Any, Integer, String)"
                            />
                        )}
                    />

                    {/* Identify By (Preferred Identifiers) */}
                    <TextField
                        label="Identify By"
                        placeholder="e.g. order_id, nr (comma-separated)"
                        value={identifyBy}
                        onChange={(e) => setIdentifyBy(e.target.value)}
                        fullWidth
                        size="small"
                        helperText="Names of relationships that uniquely reference objects of this concept"
                    />

                    {/* Description */}
                    <TextField
                        label="Description"
                        placeholder="Describe the conceptual role, business domain, or purpose in the ontology..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        multiline
                        rows={3}
                        fullWidth
                        size="small"
                    />
                </Box>
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={onClose} color="inherit">
                    Cancel
                </Button>
                <Button
                    onClick={handleSave}
                    variant="contained"
                    sx={{ bgcolor: '#3b82f6', '&:hover': { bgcolor: '#2563eb' } }}
                >
                    {isEdit ? 'Save Changes' : 'Create Concept'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ConceptDialog;
