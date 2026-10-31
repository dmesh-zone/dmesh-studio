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
    AltRoute as AltRouteIcon,
    Close as CloseIcon,
} from '@mui/icons-material';
import { OssieConcept, OssieRelationship } from './types';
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
    conceptObj: OssieConcept;
    isExpandedView?: boolean;
    onEditConcept: (concept: OssieConcept) => void;
    onDeleteConcept: (conceptName: string) => void;
    onAddRelationship: (conceptName: string) => void;
    onDeleteRelationship: (sourceConcept: string, relName: string) => void;
}

const ConceptNode = memo(({ data, selected }: NodeProps<any>) => {
    const {
        conceptObj,
        isExpandedView,
        onEditConcept,
        onDeleteConcept,
        onAddRelationship,
        onDeleteRelationship,
    } = data as ConceptNodeData;
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const [isHovered, setIsHovered] = useState(false);
    const [showAllRels, setShowAllRels] = useState(false);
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

    const relationships = conceptObj.relationships || [];
    const maxRelsToShow = 6;
    const hasMoreRels = relationships.length > maxRelsToShow;
    const displayedRels = hasMoreRels && !showAllRels
        ? relationships.slice(0, maxRelsToShow)
        : relationships;

    const handleStyle: React.CSSProperties = {
        opacity: isHovered ? 0.75 : 0,
        width: 8,
        height: 8,
        border: 'none',
        background: '#3b82f6',
        pointerEvents: 'all',
        transition: 'opacity 0.2s ease',
    };

    const isValueType = conceptObj.type === 'ValueType';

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
                    borderColor: isHovered ? '#2563eb' : (isValueType ? '#8b5cf6' : '#3b82f6'),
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
                    {conceptObj.concept}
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
                    <Tooltip title="Add relationship">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onAddRelationship?.(conceptObj.concept);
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
                                onEditConcept?.(conceptObj);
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
                                onDeleteConcept?.(conceptObj.concept);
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

    // Expanded view: displays concept type, extends, and all declared relationships
    return (
        <Box
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            sx={{
                width: 225,
                borderRadius: '8px',
                bgcolor: isDark ? '#1e293b' : '#ffffff',
                border: '1px solid',
                borderColor: selected
                    ? '#3b82f6'
                    : isHovered
                    ? '#3b82f6'
                    : isDark
                    ? '#334155'
                    : '#e2e8f0',
                borderTop: `3.5px solid ${isValueType ? '#8b5cf6' : '#3b82f6'}`,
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
                    py: 1,
                    bgcolor: isDark ? 'rgba(30, 41, 59, 0.9)' : '#f8fafc',
                    borderBottom: '1px solid',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flexGrow: 1 }}>
                    <IsometricCubeIcon size={18} />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography
                            variant="subtitle2"
                            sx={{
                                fontWeight: 700,
                                fontSize: '0.88rem',
                                fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                                color: isDark ? '#f8fafc' : '#0f172a',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                lineHeight: 1.2,
                            }}
                        >
                            {conceptObj.concept}
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{
                                fontSize: '0.66rem',
                                fontWeight: 600,
                                color: isValueType ? '#a855f7' : '#3b82f6',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                            }}
                        >
                            {conceptObj.type}
                        </Typography>
                    </Box>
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
                    <Tooltip title="Add relationship">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onAddRelationship?.(conceptObj.concept);
                            }}
                            sx={{
                                p: 0.3,
                                color: isDark ? '#93c5fd' : '#2563eb',
                                '&:hover': { bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
                            }}
                        >
                            <AddCircleOutlineIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit concept">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEditConcept?.(conceptObj);
                            }}
                            sx={{
                                p: 0.3,
                                color: isDark ? '#94a3b8' : '#64748b',
                                '&:hover': { bgcolor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
                            }}
                        >
                            <EditIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete concept">
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConcept?.(conceptObj.concept);
                            }}
                            sx={{
                                p: 0.3,
                                color: isDark ? '#f87171' : '#dc2626',
                                '&:hover': { bgcolor: isDark ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.1)' },
                            }}
                        >
                            <DeleteOutlineIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>

            {/* Extends banner if present */}
            {conceptObj.extends && conceptObj.extends.length > 0 && (
                <Box
                    sx={{
                        px: 1.5,
                        py: 0.4,
                        bgcolor: isDark ? 'rgba(51, 65, 85, 0.4)' : '#f1f5f9',
                        borderBottom: '1px solid',
                        borderColor: isDark ? '#334155' : '#e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        flexWrap: 'wrap',
                    }}
                >
                    <Typography variant="caption" sx={{ fontSize: '0.68rem', color: 'text.secondary' }}>
                        extends:
                    </Typography>
                    {conceptObj.extends.map((sup) => (
                        <Chip
                            key={sup}
                            size="small"
                            label={sup}
                            sx={{ height: 18, fontSize: '0.64rem', fontWeight: 600 }}
                        />
                    ))}
                </Box>
            )}

            {/* Declared Relationships List */}
            <Box sx={{ px: 1.5, py: 0.8 }}>
                <Typography
                    variant="caption"
                    sx={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        color: 'text.secondary',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        display: 'block',
                        mb: 0.5,
                    }}
                >
                    Relationships ({relationships.length})
                </Typography>

                {relationships.length === 0 ? (
                    <Typography
                        variant="caption"
                        sx={{ fontStyle: 'italic', color: 'text.disabled', fontSize: '0.72rem', py: 0.5, display: 'block' }}
                    >
                        No declared relationships
                    </Typography>
                ) : (
                    displayedRels.map((rel: OssieRelationship) => {
                        const targetName = rel.roles?.[0]?.concept || 'Any';
                        return (
                            <Box
                                key={rel.name}
                                sx={{
                                    py: 0.4,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 1,
                                    fontSize: '0.76rem',
                                    borderBottom: '1px solid',
                                    borderColor: isDark ? 'rgba(51,65,85,0.4)' : '#f1f5f9',
                                    '&:last-child': { borderBottom: 'none' },
                                    '&:hover .rel-delete-btn': { opacity: 1 },
                                }}
                            >
                                <Tooltip
                                    title={
                                        <Box>
                                            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                                                {conceptObj.concept}.{rel.name}
                                            </Typography>
                                            <Typography variant="caption" sx={{ fontStyle: 'italic', display: 'block' }}>
                                                {rel.verbalizes?.[0] || `{${conceptObj.concept}} ${rel.name} {${targetName}}`}
                                            </Typography>
                                            {rel.description && (
                                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', display: 'block' }}>
                                                    {rel.description}
                                                </Typography>
                                            )}
                                        </Box>
                                    }
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, minWidth: 0, flexGrow: 1 }}>
                                        <AltRouteIcon sx={{ fontSize: 12, color: '#3b82f6', flexShrink: 0 }} />
                                        <Typography
                                            sx={{
                                                fontWeight: 600,
                                                fontSize: '0.76rem',
                                                color: isDark ? '#f1f5f9' : '#1e293b',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {rel.name}
                                        </Typography>
                                        <Typography sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>➔</Typography>
                                        <Typography
                                            sx={{
                                                fontSize: '0.74rem',
                                                color: isDark ? '#94a3b8' : '#475569',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {targetName}
                                        </Typography>
                                    </Box>
                                </Tooltip>

                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                                    {rel.multiplicity && (
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                fontSize: '0.64rem',
                                                fontWeight: 700,
                                                color: '#f97316',
                                                bgcolor: isDark ? 'rgba(249,115,22,0.15)' : '#fff7ed',
                                                px: 0.5,
                                                borderRadius: '3px',
                                            }}
                                        >
                                            {rel.multiplicity === 'ManyToOne' ? 'N:1' : '1:1'}
                                        </Typography>
                                    )}
                                    <IconButton
                                        className="rel-delete-btn"
                                        size="small"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDeleteRelationship?.(conceptObj.concept, rel.name);
                                        }}
                                        sx={{
                                            p: 0.2,
                                            opacity: 0,
                                            transition: 'opacity 0.15s ease',
                                            color: isDark ? '#f87171' : '#dc2626',
                                            '&:hover': { bgcolor: isDark ? 'rgba(239,68,68,0.15)' : 'rgba(239,68,68,0.1)' },
                                        }}
                                    >
                                        <CloseIcon sx={{ fontSize: 12 }} />
                                    </IconButton>
                                </Box>
                            </Box>
                        );
                    })
                )}

                {hasMoreRels && (
                    <Typography
                        variant="caption"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowAllRels((p) => !p);
                        }}
                        sx={{
                            cursor: 'pointer',
                            color: '#3b82f6',
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            mt: 0.5,
                            display: 'block',
                            '&:hover': { textDecoration: 'underline' },
                        }}
                    >
                        {showAllRels ? 'Show less' : `+${relationships.length - maxRelsToShow} more...`}
                    </Typography>
                )}
            </Box>

            {/* Right connection handles */}
            <Handle type="source" position={Position.Right} id="right" style={handleStyle} />
            <Handle type="target" position={Position.Right} id="right" style={handleStyle} />

            {/* Bottom connection handles */}
            <Handle type="source" position={Position.Bottom} id="bottom" style={{ ...handleStyle, left: '50%' }} />
            <Handle type="target" position={Position.Bottom} id="bottom" style={{ ...handleStyle, left: '50%' }} />
        </Box>
    );
});

ConceptNode.displayName = 'ConceptNode';

export default ConceptNode;
