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
    MenuItem,
    Tabs,
    Tab,
} from '@mui/material';
import { AddCircleOutlineOutlined as AddCircleOutlineIcon } from '@mui/icons-material';
import { OssieField, OssieMetric, OSSIE_DATATYPES } from './types';

interface FieldDialogProps {
    open: boolean;
    datasetName: string | null;
    existingFieldNames: string[];
    onClose: () => void;
    onSaveField: (datasetName: string, field: OssieField) => void;
    onSaveMetric: (datasetName: string, metric: OssieMetric) => void;
}

export const FieldDialog: React.FC<FieldDialogProps> = ({
    open,
    datasetName,
    existingFieldNames,
    onClose,
    onSaveField,
    onSaveMetric,
}) => {
    const [tab, setTab] = useState<'field' | 'metric'>('field');
    const [name, setName] = useState('');
    const [datatype, setDatatype] = useState<string>('String');
    const [description, setDescription] = useState('');
    const [sqlExpression, setSqlExpression] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (open) {
            setName('');
            setDatatype(tab === 'field' ? 'String' : 'Decimal');
            setDescription('');
            setSqlExpression('');
            setError(null);
        }
    }, [open, tab]);

    const handleSave = () => {
        const trimmedName = name.trim().toLowerCase().replace(/\s+/g, '_');
        if (!trimmedName) {
            setError(`${tab === 'field' ? 'Field' : 'Metric'} name is required.`);
            return;
        }

        if (existingFieldNames.includes(trimmedName)) {
            setError(`'${trimmedName}' already exists in concept '${datasetName}'.`);
            return;
        }

        if (!datasetName) return;

        if (tab === 'field') {
            const newField: OssieField = {
                name: trimmedName,
                datatype,
                description: description.trim(),
                expression: {
                    sql: sqlExpression.trim() || trimmedName,
                },
                dimension: ['Date', 'Time', 'DateTime', 'DateTimeTz'].includes(datatype)
                    ? { is_time: true }
                    : undefined,
            };
            onSaveField(datasetName, newField);
        } else {
            const newMetric: OssieMetric = {
                name: trimmedName,
                datatype,
                description: description.trim(),
                expression: {
                    sql: sqlExpression.trim() || `COUNT(${trimmedName})`,
                },
            };
            onSaveMetric(datasetName, newMetric);
        }

        onClose();
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AddCircleOutlineIcon sx={{ color: '#3b82f6' }} />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Add to Concept: {datasetName}
                </Typography>
            </DialogTitle>

            <Tabs
                value={tab}
                onChange={(_, val) => setTab(val)}
                sx={{ px: 3, borderBottom: '1px solid', borderColor: 'divider' }}
            >
                <Tab label="Field (Attribute)" value="field" />
                <Tab label="Metric (Calculation)" value="metric" />
            </Tabs>

            <DialogContent dividers>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                    <TextField
                        label={tab === 'field' ? 'Field Name' : 'Metric Name'}
                        placeholder={tab === 'field' ? 'e.g. email, amount, status' : 'e.g. total_revenue, customer_count'}
                        value={name}
                        onChange={(e) => {
                            setName(e.target.value);
                            setError(null);
                        }}
                        required
                        fullWidth
                        size="small"
                    />

                    <TextField
                        select
                        label="Datatype"
                        value={datatype}
                        onChange={(e) => setDatatype(e.target.value)}
                        fullWidth
                        size="small"
                        helperText="Supported Ossie standard data types"
                    >
                        {OSSIE_DATATYPES.map((type) => (
                            <MenuItem key={type} value={type}>
                                {type}
                            </MenuItem>
                        ))}
                    </TextField>

                    <TextField
                        label="SQL Expression"
                        placeholder={
                            tab === 'field'
                                ? 'e.g. column_name, or UPPER(email)'
                                : 'e.g. SUM(amount), COUNT(order_id)'
                        }
                        value={sqlExpression}
                        onChange={(e) => setSqlExpression(e.target.value)}
                        fullWidth
                        size="small"
                        helperText={
                            tab === 'field'
                                ? 'Defaults to the field name if left empty'
                                : 'Aggregate expression calculated across rows'
                        }
                    />

                    <TextField
                        label="Description"
                        placeholder="Human-readable description for BI and AI context..."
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
                    {tab === 'field' ? 'Add Field' : 'Add Metric'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default FieldDialog;
