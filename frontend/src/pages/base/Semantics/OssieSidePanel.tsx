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

import React, { useState } from 'react';
import {
    Drawer,
    Box,
    Typography,
    IconButton,
    Tooltip,
    InputBase,
    Button,
    Chip,
} from '@mui/material';
import {
    Close as CloseIcon,
    ContentCopy as ContentCopyIcon,
    Download as DownloadIcon,
    Check as CheckIcon,
    Search as SearchIcon,
    OpenInNew as OpenInNewIcon,
} from '@mui/icons-material';
import YAML from 'yaml';
import { OssieOntology } from './types';
import InteractiveYaml from '../../../InteractiveYaml';
import { useThemeContext } from '../../../ThemeContext';

interface OssieSidePanelProps {
    open: boolean;
    model: OssieOntology;
    onClose: () => void;
}

export const OssieSidePanel: React.FC<OssieSidePanelProps> = ({ open, model, onClose }) => {
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';
    const [filterText, setFilterText] = useState('');
    const [copied, setCopied] = useState(false);

    const totalRels = React.useMemo(() => {
        return (model.ontology || []).reduce((acc, c) => acc + (c.relationships?.length || 0), 0);
    }, [model.ontology]);

    const yamlString = React.useMemo(() => {
        try {
            return YAML.stringify(model);
        } catch (e) {
            console.error('Failed to stringify Ossie ontology', e);
            return '';
        }
    }, [model]);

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
        link.setAttribute('download', `${model.name || 'ossie-ontology'}.yaml`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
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
                        width: { xs: '100%', sm: 520, md: 600 },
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
                    p: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid',
                    borderColor: isDark ? '#262626' : '#e2e8f0',
                    bgcolor: isDark ? '#1a1a1a' : '#f8fafc',
                }}
            >
                <Box sx={{ minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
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
                        {model.name} • {(model.ontology || []).length} concepts • {totalRels} relationships
                    </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Tooltip title={copied ? 'Copied to clipboard!' : 'Copy YAML'}>
                        <Button
                            size="small"
                            variant="outlined"
                            onClick={handleCopy}
                            startIcon={copied ? <CheckIcon sx={{ color: '#10b981' }} /> : <ContentCopyIcon />}
                            sx={{
                                minWidth: 80,
                                textTransform: 'none',
                                fontSize: '0.75rem',
                                borderColor: isDark ? '#333333' : '#cbd5e1',
                                color: isDark ? '#ffffff' : '#334155',
                            }}
                        >
                            {copied ? 'Copied' : 'Copy'}
                        </Button>
                    </Tooltip>

                    <Tooltip title="Download spec.yaml file">
                        <Button
                            size="small"
                            variant="outlined"
                            onClick={handleDownload}
                            startIcon={<DownloadIcon />}
                            sx={{
                                minWidth: 95,
                                textTransform: 'none',
                                fontSize: '0.75rem',
                                borderColor: isDark ? '#333333' : '#cbd5e1',
                                color: isDark ? '#ffffff' : '#334155',
                            }}
                        >
                            Download
                        </Button>
                    </Tooltip>

                    <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary' }}>
                        <CloseIcon />
                    </IconButton>
                </Box>
            </Box>

            {/* Filter Search Bar */}
            <Box
                sx={{
                    px: 2,
                    py: 1.2,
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
                        py: 0.5,
                    }}
                >
                    <SearchIcon sx={{ fontSize: 16, color: 'text.secondary', mr: 1 }} />
                    <InputBase
                        placeholder="Filter YAML keys or values..."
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
                            <CloseIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                    )}
                </Box>
            </Box>

            {/* Interactive YAML Content */}
            <Box
                sx={{
                    flexGrow: 1,
                    overflow: 'auto',
                    p: 0,
                    bgcolor: isDark ? '#141414' : '#ffffff',
                }}
            >
                <InteractiveYaml data={model} filterText={filterText} />
            </Box>
        </Drawer>
    );
};

export default OssieSidePanel;
