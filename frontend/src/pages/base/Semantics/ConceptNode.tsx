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

import React, { memo, useState, useRef, useCallback, useEffect } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Box, Typography, IconButton, Tooltip, Chip } from '@mui/material';
import {
    Edit as EditIcon,
    DeleteOutlineOutlined as DeleteOutlineIcon,
    AddCircleOutlineOutlined as AddCircleOutlineIcon,
    VpnKey as VpnKeyIcon,
    Schema as SchemaIcon,
    Storage as StorageIcon,
    Functions as FunctionsIcon,
    Close as CloseIcon,
} from '@mui/icons-material';
import { OssieDataset } from './types';
import { useThemeContext } from '../../../ThemeContext';

export const IsometricCubeIcon = memo(({ size = 20 }: { size?: number }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0, display: 'block' }}
    >
        {/* Top facet */}
        <polygon
            points="12,3.5 20,8 12,12.5 4,8"
            fill="#60a5fa"
            stroke="#60a5fa"
            strokeWidth="0.5"
            strokeLinejoin="round"
        />
        {/* Left facet */}
        <polygon
            points="4,8 12,12.5 12,21 4,16.5"
            fill="#3b82f6"
            stroke="#3b82f6"
            strokeWidth="0.5"
            strokeLinejoin="round"
        />
        {/* Right facet */}
        <polygon
            points="12,12.5 20,8 20,16.5 12,21"
            fill="#2563eb"
            stroke="#2563eb"
            strokeWidth="0.5"
            strokeLinejoin="round"
        />
    </svg>
));

IsometricCubeIcon.displayName = 'IsometricCubeIcon';

export interface ConceptNodeData {
    [key: string]: unknown;
    dataset: OssieDataset;
    isExpandedView?: boolean;
    onEditConcept: (dataset: OssieDataset) => void;
    onDeleteConcept: (datasetName: string) => void;
    onAddField: (datasetName: string) => void;
    onDeleteField: (datasetName: string, fieldName: string) => void;
    onDeleteMetric: (datasetName: string, metricName: string) => void;
}

const ConceptNode = memo(({ data, selected }: NodeProps<any>) => {
    const {
        dataset,
        isExpandedView,
        onEditConcept,
        onDeleteConcept,
        onAddField,
        onDeleteField,
        onDeleteMetric,
    } = data as ConceptNodeData;
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const [isHovered, setIsHovered] = useState(false);
    const [showAllFields, setShowAllFields] = useState(false);
    const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const handleMouseEnter = useCallback(() => {
        if (hoverTimeoutRef.current) {
            clearTimeout(hoverTimeoutRef.current);
            hoverTimeoutRef.current = null;
        }
        setIsHovered(true);
    }, []);

    const handleMouseLeave = useCallback(() => {
        if (hoverTimeoutRef.current) {
            clearTimeout(hoverTimeoutRef.current);
        }
        // Keep showing concept menu for 800ms so the user can easily reach buttons without rushing
        hoverTimeoutRef.current = setTimeout(() => {
            setIsHovered(false);
        }, 800);
    }, []);

    useEffect(() => {
        return () => {
            if (hoverTimeoutRef.current) {
                clearTimeout(hoverTimeoutRef.current);
            }
        };
    }, []);

    const primaryKeys = dataset.primary_key || [];
    const fields = dataset.fields || [];
    const metrics = dataset.metrics || [];

    const getDatatypeColor = (datatype?: string) => {
        switch (datatype?.toLowerCase()) {
            case 'string':
                return { bg: isDark ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe', text: isDark ? '#93c5fd' : '#1d4ed8' };
            case 'integer':
            case 'decimal':
            case 'float':
                return { bg: isDark ? 'rgba(234, 88, 12, 0.2)' : '#ffedd5', text: isDark ? '#fdba74' : '#c2410c' };
            case 'boolean':
                return { bg: isDark ? 'rgba(147, 51, 234, 0.2)' : '#f3e8ff', text: isDark ? '#d8b4fe' : '#7e22ce' };
            case 'date':
            case 'time':
            case 'datetime':
            case 'datetimetz':
                return { bg: isDark ? 'rgba(16, 185, 129, 0.2)' : '#d1fae5', text: isDark ? '#6ee7b7' : '#047857' };
            default:
                return { bg: isDark ? 'rgba(100, 116, 139, 0.2)' : '#f1f5f9', text: isDark ? '#94a3b8' : '#475569' };
        }
    };

    const handleStyle: React.CSSProperties = {
        opacity: isHovered ? 0.75 : 0,
        width: 8,
        height: 8,
        border: 'none',
        background: '#3b82f6',
        pointerEvents: 'all',
        transition: 'opacity 0.2s ease',
    };

    // Contracted view: matches screenshot with 3D isometric cube and pill capsule shape
    if (!isExpandedView) {
        return (
            <Box
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                sx={{
                    position: 'relative',
                    borderRadius: '24px',
                    bgcolor: isDark ? '#1e293b' : '#ffffff',
                    border: '2px solid',
                    borderColor: isHovered ? '#2563eb' : '#3b82f6',
                    boxShadow: selected
                        ? '0 0 0 3px rgba(59, 130, 246, 0.35), 0 4px 12px rgba(59, 130, 246, 0.25)'
                        : isHovered
                        ? '0 4px 12px rgba(59, 130, 246, 0.2)'
                        : '0 1px 3px rgba(0, 0, 0, 0.06)',
                    px: 2.2,
                    py: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1.25,
                    cursor: 'grab',
                    transition: 'all 0.2s ease',
                    minWidth: 120,
                    userSelect: 'none',
                    '&:hover': {
                        borderColor: '#2563eb',
                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.2)',
                    },
                }}
            >
                {/* Connection Handles */}
                {/* Top handles */}
                <Handle type="target" position={Position.Top} id="top" style={{ ...handleStyle, left: '50%' }} />
                <Handle type="source" position={Position.Top} id="top" style={{ ...handleStyle, left: '50%' }} />
                <Handle type="target" position={Position.Top} id="top-left" style={{ ...handleStyle, left: '30%' }} />
                <Handle type="source" position={Position.Top} id="top-left" style={{ ...handleStyle, left: '30%' }} />
                <Handle type="target" position={Position.Top} id="top-right" style={{ ...handleStyle, left: '70%' }} />
                <Handle type="source" position={Position.Top} id="top-right" style={{ ...handleStyle, left: '70%' }} />

                {/* Bottom handles */}
                <Handle type="source" position={Position.Bottom} id="bottom" style={{ ...handleStyle, left: '50%' }} />
                <Handle type="target" position={Position.Bottom} id="bottom" style={{ ...handleStyle, left: '50%' }} />
                <Handle type="source" position={Position.Bottom} id="bottom-left" style={{ ...handleStyle, left: '30%' }} />
                <Handle type="target" position={Position.Bottom} id="bottom-left" style={{ ...handleStyle, left: '30%' }} />
                <Handle type="source" position={Position.Bottom} id="bottom-right" style={{ ...handleStyle, left: '70%' }} />
                <Handle type="target" position={Position.Bottom} id="bottom-right" style={{ ...handleStyle, left: '70%' }} />

                {/* Left handles */}
                <Handle type="target" position={Position.Left} id="left" style={handleStyle} />
                <Handle type="source" position={Position.Left} id="left" style={handleStyle} />

                {/* Right handles */}
                <Handle type="source" position={Position.Right} id="right" style={handleStyle} />
                <Handle type="target" position={Position.Right} id="right" style={handleStyle} />

                {/* 3D Isometric Blue Cube Icon */}
                <IsometricCubeIcon size={20} />

                {/* Concept Name */}
                <Typography
                    variant="subtitle1"
                    sx={{
                        fontWeight: 600,
                        fontSize: '0.98rem',
                        fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
                        color: isDark ? '#f8fafc' : '#0f172a',
                        whiteSpace: 'nowrap',
                        letterSpacing: '-0.01em',
                    }}
                >
                    {dataset.name}
                </Typography>

                {/* Hover Action Menu */}
                <Box
                    className="node-hover-actions"
                    onMouseEnter={handleMouseEnter}
                    onMouseLeave={handleMouseLeave}
                    sx={{
                        position: 'absolute',
                        top: -38,
                        left: '50%',
                        transform: isHovered
                            ? 'translateX(-50%) translateY(0)'
                            : 'translateX(-50%) translateY(4px)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        px: 0.8,
                        py: 0.3,
                        borderRadius: '16px',
                        bgcolor: isDark ? 'rgba(30, 41, 59, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                        border: '1px solid',
                        borderColor: isDark ? '#334155' : '#cbd5e1',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)',
                        opacity: isHovered ? 1 : 0,
                        pointerEvents: isHovered ? 'auto' : 'none',
                        transition: 'opacity 0.25s ease, transform 0.25s ease',
                        zIndex: 20,
                        backdropFilter: 'blur(4px)',
                        // Invisible hit-area bridge connecting the menu to the concept pill
                        '&::after': {
                            content: '""',
                            position: 'absolute',
                            top: '100%',
                            left: -12,
                            right: -12,
                            height: '18px',
                            bgcolor: 'transparent',
                        },
                    }}
                >
                    <Tooltip title="Add field or metric">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onAddField?.(dataset.name);
                            }}
                            sx={{
                                p: 0.4,
                                color: isDark ? '#93c5fd' : '#2563eb',
                                '&:hover': { bgcolor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' },
                            }}
                        >
                            <AddCircleOutlineIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit concept">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEditConcept?.(dataset);
                            }}
                            sx={{
                                p: 0.4,
                                color: isDark ? '#94a3b8' : '#64748b',
                                '&:hover': { bgcolor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' },
                            }}
                        >
                            <EditIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete concept">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConcept?.(dataset.name);
                            }}
                            sx={{
                                p: 0.4,
                                color: isDark ? '#f87171' : '#dc2626',
                                '&:hover': { bgcolor: isDark ? 'rgba(239,68,68,0.15)' : 'rgba(239,68,68,0.1)' },
                            }}
                        >
                            <DeleteOutlineIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>
        );
    }

    const maxFieldsToShow = 7;
    const hasMoreFields = fields.length > maxFieldsToShow;
    const displayedFields = hasMoreFields && !showAllFields
        ? fields.slice(0, maxFieldsToShow)
        : fields;

    const formatDatatype = (datatype?: string) => {
        if (!datatype) return 'string';
        const lower = datatype.toLowerCase();
        if (lower === 'decimal' || lower === 'float') return 'number';
        if (lower === 'datetime' || lower === 'datetimetz') return 'timestamp';
        return lower;
    };

    return (
        <Box
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            sx={{
                width: 215,
                borderRadius: '6px',
                bgcolor: isDark ? '#1e293b' : '#ffffff',
                border: '1px solid',
                borderColor: selected
                    ? '#3b82f6'
                    : isHovered
                    ? '#3b82f6'
                    : isDark
                    ? '#334155'
                    : '#e2e8f0',
                borderTop: '3.5px solid #3b82f6',
                boxShadow: selected
                    ? '0 0 0 3px rgba(59, 130, 246, 0.3), 0 4px 12px rgba(59, 130, 246, 0.2)'
                    : isHovered
                    ? '0 4px 12px rgba(59, 130, 246, 0.15)'
                    : '0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.03)',
                overflow: 'hidden',
                transition: 'all 0.2s ease',
                '&:hover': {
                    borderColor: '#3b82f6',
                    boxShadow: '0 4px 12px rgba(59, 130, 246, 0.15)',
                    '& .header-actions': { opacity: 1 },
                    '& .react-flow__handle': { opacity: 0.75 },
                },
                '& .header-actions': {
                    opacity: isHovered ? 1 : 0,
                },
            }}
        >
            {/* Top connection handles */}
            <Handle type="target" position={Position.Top} id="top" style={{ ...handleStyle, left: '50%' }} />
            <Handle type="source" position={Position.Top} id="top" style={{ ...handleStyle, left: '50%' }} />
            <Handle type="target" position={Position.Top} id="top-left" style={{ ...handleStyle, left: '30%' }} />
            <Handle type="source" position={Position.Top} id="top-left" style={{ ...handleStyle, left: '30%' }} />
            <Handle type="target" position={Position.Top} id="top-right" style={{ ...handleStyle, left: '70%' }} />
            <Handle type="source" position={Position.Top} id="top-right" style={{ ...handleStyle, left: '70%' }} />

            {/* Left connection handles */}
            <Handle type="target" position={Position.Left} id="left" style={handleStyle} />
            <Handle type="source" position={Position.Left} id="left" style={handleStyle} />

            {/* Header Banner */}
            <Box
                sx={{
                    px: 1.5,
                    py: 0.85,
                    bgcolor: isDark ? 'rgba(30, 41, 59, 0.9)' : '#f8fafc',
                    borderBottom: '1px solid',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flexGrow: 1 }}>
                    <IsometricCubeIcon size={16} />
                    <Typography
                        variant="subtitle2"
                        sx={{
                            fontWeight: 700,
                            fontSize: '0.86rem',
                            fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                            color: isDark ? '#f8fafc' : '#0f172a',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            lineHeight: 1.2,
                        }}
                    >
                        {dataset.name}
                    </Typography>
                </Box>

                <Box
                    className="header-actions"
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.2,
                        opacity: 0,
                        transition: 'opacity 0.15s ease',
                    }}
                >
                    <Tooltip title="Add field">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onAddField?.(dataset.name);
                            }}
                            sx={{
                                p: 0.3,
                                color: isDark ? '#93c5fd' : '#2563eb',
                                '&:hover': { bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
                            }}
                        >
                            <AddCircleOutlineIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit concept">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEditConcept?.(dataset);
                            }}
                            sx={{
                                p: 0.3,
                                color: isDark ? '#94a3b8' : '#64748b',
                                '&:hover': { bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
                            }}
                        >
                            <EditIcon sx={{ fontSize: 13 }} />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete concept">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConcept?.(dataset.name);
                            }}
                            sx={{
                                p: 0.3,
                                color: isDark ? '#f87171' : '#dc2626',
                                '&:hover': { bgcolor: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.1)' },
                            }}
                        >
                            <DeleteOutlineIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>

            {/* Field Rows */}
            <Box sx={{ px: 1.5, py: 0.6 }}>
                {fields.length === 0 ? (
                    <Typography
                        variant="caption"
                        sx={{ fontStyle: 'italic', color: 'text.disabled', fontSize: '0.72rem', py: 0.5, display: 'block' }}
                    >
                        No fields defined
                    </Typography>
                ) : (
                    displayedFields.map((field) => (
                        <Box
                            key={field.name}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                py: 0.35,
                                gap: 1,
                                '&:hover': {
                                    '& .field-delete-btn': { opacity: 1 },
                                },
                            }}
                        >
                            <Typography
                                variant="body2"
                                sx={{
                                    fontSize: '0.78rem',
                                    fontWeight: 500,
                                    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                                    color: isDark ? '#e2e8f0' : '#1e293b',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    lineHeight: 1.3,
                                }}
                            >
                                {field.name}
                            </Typography>

                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontSize: '0.72rem',
                                        color: '#94a3b8',
                                        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                                        fontWeight: 400,
                                    }}
                                >
                                    {formatDatatype(field.datatype)}
                                </Typography>
                                <IconButton
                                    className="field-delete-btn"
                                    size="small"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteField?.(dataset.name, field.name);
                                    }}
                                    sx={{
                                        p: 0.2,
                                        opacity: 0,
                                        transition: 'opacity 0.15s ease',
                                        color: isDark ? '#f87171' : '#ef4444',
                                        width: 16,
                                        height: 16,
                                    }}
                                >
                                    <CloseIcon sx={{ fontSize: 11 }} />
                                </IconButton>
                            </Box>
                        </Box>
                    ))
                )}

                {/* Metrics if any */}
                {metrics.length > 0 && (
                    <Box sx={{ mt: 0.5, pt: 0.5, borderTop: '1px solid', borderColor: isDark ? '#334155' : '#f1f5f9' }}>
                        {metrics.map((metric) => (
                            <Box
                                key={metric.name}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    py: 0.3,
                                    gap: 1,
                                    '&:hover': {
                                        '& .metric-delete-btn': { opacity: 1 },
                                    },
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                                    <FunctionsIcon sx={{ fontSize: 12, color: '#3b82f6', flexShrink: 0 }} />
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            fontSize: '0.76rem',
                                            fontWeight: 500,
                                            fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                                            color: isDark ? '#93c5fd' : '#2563eb',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {metric.name}
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontSize: '0.7rem',
                                            color: '#94a3b8',
                                            fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                                        }}
                                    >
                                        {formatDatatype(metric.datatype)}
                                    </Typography>
                                    <IconButton
                                        className="metric-delete-btn"
                                        size="small"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDeleteMetric?.(dataset.name, metric.name);
                                        }}
                                        sx={{
                                            p: 0.2,
                                            opacity: 0,
                                            transition: 'opacity 0.15s ease',
                                            color: isDark ? '#f87171' : '#ef4444',
                                            width: 16,
                                            height: 16,
                                        }}
                                    >
                                        <CloseIcon sx={{ fontSize: 11 }} />
                                    </IconButton>
                                </Box>
                            </Box>
                        ))}
                    </Box>
                )}
            </Box>

            {/* "+N more" expander toggle */}
            {hasMoreFields && (
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'center',
                        py: 0.5,
                        borderTop: '1px solid',
                        borderColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                    }}
                >
                    <Typography
                        variant="caption"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowAllFields((prev) => !prev);
                        }}
                        sx={{
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            color: '#3b82f6',
                            cursor: 'pointer',
                            userSelect: 'none',
                            '&:hover': { textDecoration: 'underline' },
                        }}
                    >
                        {showAllFields ? 'Show less' : `+${fields.length - maxFieldsToShow} more`}
                    </Typography>
                </Box>
            )}

            {/* Right connection handles */}
            <Handle type="source" position={Position.Right} id="right" style={handleStyle} />
            <Handle type="target" position={Position.Right} id="right" style={handleStyle} />

            {/* Bottom connection handles */}
            <Handle type="source" position={Position.Bottom} id="bottom" style={{ ...handleStyle, left: '50%' }} />
            <Handle type="target" position={Position.Bottom} id="bottom" style={{ ...handleStyle, left: '50%' }} />
            <Handle type="source" position={Position.Bottom} id="bottom-left" style={{ ...handleStyle, left: '30%' }} />
            <Handle type="target" position={Position.Bottom} id="bottom-left" style={{ ...handleStyle, left: '30%' }} />
            <Handle type="source" position={Position.Bottom} id="bottom-right" style={{ ...handleStyle, left: '70%' }} />
            <Handle type="target" position={Position.Bottom} id="bottom-right" style={{ ...handleStyle, left: '70%' }} />
        </Box>
    );
});

ConceptNode.displayName = 'ConceptNode';

export default ConceptNode;
