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
    InputLabel,
    Select,
    MenuItem,
} from '@mui/material';
import { AltRoute as RelationshipIcon } from '@mui/icons-material';
import { OssieRelationship, Multiplicity } from './types';

interface RelationshipDialogProps {
    open: boolean;
    sourceConcept: string | null;
    initialRelationship?: OssieRelationship | null;
    availableConcepts: string[];
    onClose: () => void;
    onSave: (sourceConcept: string, relationship: OssieRelationship) => void;
}

export const RelationshipDialog: React.FC<RelationshipDialogProps> = ({
    open,
    sourceConcept,
    initialRelationship,
    availableConcepts,
    onClose,
    onSave,
}) => {
    const isEdit = Boolean(initialRelationship);

    const [name, setName] = useState('');
    const [targetConcept, setTargetConcept] = useState('');
    const [multiplicity, setMultiplicity] = useState<Multiplicity | ''>('ManyToOne');
    const [verbalize, setVerbalize] = useState('');
    const [description, setDescription] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (open) {
            if (initialRelationship) {
                setName(initialRelationship.name);
                setTargetConcept(initialRelationship.roles?.[0]?.concept || '');
                setMultiplicity(initialRelationship.multiplicity || 'ManyToOne');
                setVerbalize(initialRelationship.verbalizes?.[0] || '');
                setDescription(initialRelationship.description || '');
            } else {
                setName('');
                setTargetConcept(availableConcepts.find((c) => c !== sourceConcept) || '');
                setMultiplicity('ManyToOne');
                setVerbalize('');
                setDescription('');
            }
            setError(null);
        }
    }, [open, initialRelationship, availableConcepts, sourceConcept]);

    // Auto-generate verbalization pattern when name or target changes if user hasn't typed custom
    const handleNameChange = (val: string) => {
        setName(val);
        if (sourceConcept && targetConcept && (!verbalize || verbalize.includes('{'))) {
            setVerbalize(`{${sourceConcept}} ${val.trim() || 'relates to'} {${targetConcept}}`);
        }
    };

    const handleTargetChange = (val: string) => {
        setTargetConcept(val);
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
        if (!sourceConcept) {
            setError('Source concept is missing.');
            return;
        }

        const verbalizeStr = verbalize.trim() || `{${sourceConcept}} ${trimmedName} {${targetConcept}}`;

        const newRel: OssieRelationship = {
            name: trimmedName,
            roles: [{ concept: targetConcept }],
            verbalizes: [verbalizeStr],
            ...(multiplicity ? { multiplicity } : {}),
            ...(description.trim() ? { description: description.trim() } : {}),
        };

        onSave(sourceConcept, newRel);
        onClose();
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <RelationshipIcon sx={{ color: '#3b82f6' }} />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {isEdit ? 'Edit Ontology Relationship' : `Add Relationship from ${sourceConcept || 'Concept'}`}
                </Typography>
            </DialogTitle>

            <DialogContent dividers>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                    <TextField
                        label="Relationship Name"
                        placeholder="e.g. references, contains, ships_to, bills_to, places"
                        value={name}
                        onChange={(e) => handleNameChange(e.target.value)}
                        required
                        fullWidth
                        size="small"
                        helperText={`Forming the identifier ${sourceConcept || 'Concept'}.${name.trim() || 'name'}`}
                    />

                    <FormControl fullWidth size="small" required>
                        <InputLabel>Target Concept (Role)</InputLabel>
                        <Select
                            value={targetConcept}
                            label="Target Concept (Role)"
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
                            onChange={(e) => setMultiplicity(e.target.value as Multiplicity)}
                        >
                            <MenuItem value="">None (Unconstrained)</MenuItem>
                            <MenuItem value="ManyToOne">ManyToOne (N:1 - Functional on target)</MenuItem>
                            <MenuItem value="OneToOne">OneToOne (1:1 - Bi-directional functional)</MenuItem>
                        </Select>
                    </FormControl>

                    <TextField
                        label="Verbalization Pattern"
                        placeholder={`e.g. {${sourceConcept || 'Source'}} ${name.trim() || 'relates to'} {${targetConcept || 'Target'}}`}
                        value={verbalize}
                        onChange={(e) => setVerbalize(e.target.value)}
                        fullWidth
                        size="small"
                        helperText="Natural language expression verbalizing this relationship link"
                    />

                    <TextField
                        label="Description"
                        placeholder="Describe the semantics, business rule, or nature of this relationship..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        multiline
                        rows={2}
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
                    {isEdit ? 'Save Changes' : 'Create Relationship'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default RelationshipDialog;
