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
    Typography,
    Alert,
} from '@mui/material';
import { SaveAs as SaveAsIcon, AddBox as AddBoxIcon } from '@mui/icons-material';

interface ModelSaveDialogProps {
    open: boolean;
    isNew?: boolean;
    initialName?: string;
    existingNames: string[];
    onClose: () => void;
    onSave: (name: string, description?: string) => void;
}

export const ModelSaveDialog: React.FC<ModelSaveDialogProps> = ({
    open,
    isNew = false,
    initialName = '',
    existingNames,
    onClose,
    onSave,
}) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (open) {
            setName(initialName || (isNew ? 'NewOntology' : ''));
            setDescription('');
            setError(null);
        }
    }, [open, initialName, isNew]);

    const handleSave = () => {
        const trimmedName = name.trim().replace(/\s+/g, '_');
        if (!trimmedName) {
            setError('Model name cannot be empty.');
            return;
        }

        if (!/^[a-zA-Z0-9_-]+$/.test(trimmedName)) {
            setError('Model name should only contain letters, numbers, underscores, or hyphens.');
            return;
        }

        onSave(trimmedName, description.trim() || undefined);
        onClose();
    };

    const isOverwrite = Boolean(name.trim() && existingNames.includes(name.trim()) && name.trim() !== initialName);

    return (
        <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {isNew ? (
                    <AddBoxIcon sx={{ color: '#3b82f6' }} />
                ) : (
                    <SaveAsIcon sx={{ color: '#3b82f6' }} />
                )}
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {isNew ? 'Create New Semantic Model' : 'Save Semantic Model As (Clone)'}
                </Typography>
            </DialogTitle>

            <DialogContent dividers>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}

                {isOverwrite && (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                        A model named &apos;{name.trim()}&apos; already exists and will be overwritten.
                    </Alert>
                )}

                <TextField
                    autoFocus
                    fullWidth
                    label="Model Name"
                    value={name}
                    onChange={(e) => {
                        setName(e.target.value);
                        setError(null);
                    }}
                    placeholder="e.g. RetailOntology"
                    helperText={isNew ? 'Stored in localStorage by name' : 'Clone current model under a new name'}
                    sx={{ mb: 2 }}
                />

                <TextField
                    fullWidth
                    label="Description (Optional)"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief description of this ontology"
                    multiline
                    rows={2}
                />
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 1.5 }}>
                <Button onClick={onClose} sx={{ color: 'text.secondary' }}>
                    Cancel
                </Button>
                <Button
                    variant="contained"
                    onClick={handleSave}
                    sx={{
                        bgcolor: '#3b82f6',
                        fontWeight: 600,
                        textTransform: 'none',
                        '&:hover': { bgcolor: '#2563eb' },
                    }}
                >
                    {isNew ? 'Create Model' : 'Save As'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ModelSaveDialog;
