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
} from '@mui/material';
import { Schema as SchemaIcon } from '@mui/icons-material';
import { OssieDataset } from './types';

interface ConceptDialogProps {
    open: boolean;
    initialDataset?: OssieDataset | null;
    existingNames: string[];
    onClose: () => void;
    onSave: (dataset: OssieDataset) => void;
}

export const ConceptDialog: React.FC<ConceptDialogProps> = ({
    open,
    initialDataset,
    existingNames,
    onClose,
    onSave,
}) => {
    const isEdit = Boolean(initialDataset);

    const [name, setName] = useState('');
    const [source, setSource] = useState('');
    const [description, setDescription] = useState('');
    const [primaryKey, setPrimaryKey] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (open) {
            if (initialDataset) {
                setName(initialDataset.name);
                setSource(initialDataset.source || '');
                setDescription(initialDataset.description || '');
                setPrimaryKey((initialDataset.primary_key || []).join(', '));
            } else {
                setName('');
                setSource('');
                setDescription('');
                setPrimaryKey('');
            }
            setError(null);
        }
    }, [open, initialDataset]);

    const handleSave = () => {
        const trimmedName = name.trim().replace(/\s+/g, '_');
        if (!trimmedName) {
            setError('Concept name is required.');
            return;
        }

        // Check duplicate name if not editing same item
        if (!isEdit && existingNames.includes(trimmedName)) {
            setError(`A concept named '${trimmedName}' already exists.`);
            return;
        }
        if (isEdit && initialDataset && initialDataset.name !== trimmedName && existingNames.includes(trimmedName)) {
            setError(`A concept named '${trimmedName}' already exists.`);
            return;
        }

        const pkList = primaryKey
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);

        const newDataset: OssieDataset = {
            ...(initialDataset || {}),
            name: trimmedName,
            source: source.trim() || `${trimmedName}_table`,
            description: description.trim(),
            primary_key: pkList,
            fields: initialDataset?.fields || (pkList.length > 0 ? pkList.map(pk => ({
                name: pk,
                datatype: 'String',
                description: 'Primary identifier',
                expression: { sql: pk }
            })) : []),
            metrics: initialDataset?.metrics || [],
        };

        onSave(newDataset);
        onClose();
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SchemaIcon sx={{ color: '#3b82f6' }} />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {isEdit ? 'Edit Concept (Logical Dataset)' : 'Add New Concept (Logical Dataset)'}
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
                        label="Concept Name"
                        placeholder="e.g. customer, order, product"
                        value={name}
                        onChange={(e) => {
                            setName(e.target.value);
                            setError(null);
                        }}
                        required
                        fullWidth
                        size="small"
                        helperText="Unique identifier for the logical dataset in the Ossie ontology"
                    />

                    <TextField
                        label="Physical Source Table/Query"
                        placeholder="e.g. analytics.crm.customers"
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        fullWidth
                        size="small"
                        helperText="Reference to underlying physical storage, view, or database source"
                    />

                    <TextField
                        label="Primary Key Field(s)"
                        placeholder="e.g. customer_id (comma-separated if composite)"
                        value={primaryKey}
                        onChange={(e) => setPrimaryKey(e.target.value)}
                        fullWidth
                        size="small"
                        helperText="Unique identifier fields for rows in this dataset"
                    />

                    <TextField
                        label="Description"
                        placeholder="Describe the business concept, purpose, or role in the ontology..."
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
                <Button onClick={handleSave} variant="contained" sx={{ bgcolor: '#3b82f6', '&:hover': { bgcolor: '#2563eb' } }}>
                    {isEdit ? 'Save Changes' : 'Create Concept'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ConceptDialog;
