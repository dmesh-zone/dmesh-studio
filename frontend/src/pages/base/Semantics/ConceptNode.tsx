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
import { Box, Typography, IconButton, Tooltip } from '@mui/material';
import {
    Edit as EditIcon,
    DeleteOutlineOutlined as DeleteOutlineIcon,
    AddCircleOutlineOutlined as AddCircleOutlineIcon,
    Close as CloseIcon,
} from '@mui/icons-material';
import { OssieConcept, OssieRelationship, toSnakeCase } from './types';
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

export const KeyIcon = memo(({ size = 12 }: { size?: number }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#94a3b8"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ flexShrink: 0, display: 'inline-block' }}
    >
        <circle cx="7.5" cy="15.5" r="5.5" />
        <path d="M11.5 11.5L22 1" />
        <path d="M19 4l2 2" />
        <path d="M16 7l2 2" />
    </svg>
));

KeyIcon.displayName = 'KeyIcon';

export interface ConceptNodeData {
    [key: string]: unknown;
    conceptObj: OssieConcept;
    isExpandedView?: boolean;
    entityNames?: Set<string>;
    onEditConcept: (concept: OssieConcept) => void;
    onDeleteConcept: (conceptName: string) => void;
    onAddRelationship: (conceptName: string) => void;
    onDeleteRelationship: (sourceConcept: string, relName: string) => void;
    onSelectConcept?: (conceptName: string) => void;
    isSelected?: boolean;
}

const ConceptNode = memo(({ data, selected }: NodeProps<any>) => {
    const {
        conceptObj,
        isExpandedView,
        entityNames,
        onEditConcept,
        onDeleteConcept,
        onAddRelationship,
        onDeleteRelationship,
        onSelectConcept,
        isSelected,
    } = data as ConceptNodeData;
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const [isHovered, setIsHovered] = useState(false);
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

    const allRelationships = conceptObj.relationships || [];

    // Properties are relationships whose target concept is a ValueType or not an entity on canvas
    const propertyRels = allRelationships.filter((rel) => {
        const target = rel.roles?.[0]?.concept;
        if (!target) return true;
        if (entityNames && entityNames.has(target)) {
            return false;
        }
        return true;
    });

    const isIdentifiedBy = (propName: string) => {
        return conceptObj.identify_by?.includes(propName) ?? false;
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

    const isValueType = conceptObj.type === 'ValueType';
    const conceptDescription = conceptObj.description?.trim();
    const conceptId = conceptObj.id || toSnakeCase(conceptObj.concept);

    const tooltipContent = (
        <Box sx={{ p: 0.6, maxWidth: 300 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, mb: 0.5 }}>
                <IsometricCubeIcon size={14} />
                <Typography sx={{ fontWeight: 700, fontSize: '0.84rem', color: '#ffffff', lineHeight: 1.2 }}>
                    {conceptObj.concept}
                </Typography>
                <Typography
                    sx={{
                        fontSize: '0.68rem',
                        color: '#93c5fd',
                        fontFamily: "'JetBrains Mono', monospace",
                        fontWeight: 600,
                        ml: 'auto',
                    }}
                >
                    {conceptId}
                </Typography>
            </Box>
            <Typography
                sx={{
                    fontSize: '0.75rem',
                    color: conceptDescription ? '#e2e8f0' : 'rgba(255, 255, 255, 0.65)',
                    fontStyle: conceptDescription ? 'normal' : 'italic',
                    lineHeight: 1.4,
                }}
            >
                {conceptDescription || 'No description provided.'}
            </Typography>
        </Box>
    );

    const tooltipSlotProps = {
        tooltip: {
            sx: {
                bgcolor: 'rgba(15, 23, 42, 0.96)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(59, 130, 246, 0.4)',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
                borderRadius: '8px',
                p: 0.5,
            },
        },
        arrow: {
            sx: {
                color: 'rgba(15, 23, 42, 0.96)',
                '&::before': {
                    border: '1px solid rgba(59, 130, 246, 0.4)',
                },
            },
        },
    };

    // Contracted view: matches screenshot with 3D isometric cube and pill capsule shape
    if (!isExpandedView) {
        return (
            <Box
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                onClick={() => {
                    onSelectConcept?.(conceptObj.concept);
                }}
                sx={{
                    position: 'relative',
                    borderRadius: '24px',
                    bgcolor: isDark ? '#1e293b' : '#ffffff',
                    border: '2px solid',
                    borderColor: (selected || isSelected)
                        ? '#2563eb'
                        : isHovered
                        ? '#2563eb'
                        : isValueType
                        ? '#8b5cf6'
                        : '#3b82f6',
                    boxShadow: (selected || isSelected)
                        ? '0 0 0 3px rgba(59, 130, 246, 0.4), 0 4px 16px rgba(59, 130, 246, 0.28)'
                        : isHovered
                        ? '0 4px 12px rgba(59, 130, 246, 0.2)'
                        : '0 1px 3px rgba(0, 0, 0, 0.06)',
                    px: 2.2,
                    py: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1.25,
                    cursor: 'pointer',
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
                <Handle type="target" position={Position.Top} id="top" style={{ ...handleStyle, left: '50%' }} />
                <Handle type="source" position={Position.Top} id="top" style={{ ...handleStyle, left: '50%' }} />
                <Handle type="target" position={Position.Top} id="top-left" style={{ ...handleStyle, left: '30%' }} />
                <Handle type="source" position={Position.Top} id="top-left" style={{ ...handleStyle, left: '30%' }} />
                <Handle type="target" position={Position.Top} id="top-right" style={{ ...handleStyle, left: '70%' }} />
                <Handle type="source" position={Position.Top} id="top-right" style={{ ...handleStyle, left: '70%' }} />

                <Handle type="source" position={Position.Bottom} id="bottom" style={{ ...handleStyle, left: '50%' }} />
                <Handle type="target" position={Position.Bottom} id="bottom" style={{ ...handleStyle, left: '50%' }} />
                <Handle type="source" position={Position.Bottom} id="bottom-left" style={{ ...handleStyle, left: '30%' }} />
                <Handle type="target" position={Position.Bottom} id="bottom-left" style={{ ...handleStyle, left: '30%' }} />
                <Handle type="source" position={Position.Bottom} id="bottom-right" style={{ ...handleStyle, left: '70%' }} />
                <Handle type="target" position={Position.Bottom} id="bottom-right" style={{ ...handleStyle, left: '70%' }} />

                <Handle type="target" position={Position.Left} id="left" style={handleStyle} />
                <Handle type="source" position={Position.Left} id="left" style={handleStyle} />

                <Handle type="source" position={Position.Right} id="right" style={handleStyle} />
                <Handle type="target" position={Position.Right} id="right" style={handleStyle} />

                {/* 3D Isometric Blue Cube Icon & Concept Name with Description Tooltip */}
                <Tooltip
                    title={tooltipContent}
                    arrow
                    placement="bottom"
                    enterDelay={200}
                    slotProps={tooltipSlotProps}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                        <IsometricCubeIcon size={20} />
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
                    </Box>
                </Tooltip>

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

    // Expanded view: matches diagram with blue header bar, isometric cube, and property list with key icons
    return (
        <Box
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onClick={() => {
                onSelectConcept?.(conceptObj.concept);
            }}
            sx={{
                width: 200,
                borderRadius: '6px',
                bgcolor: isDark ? '#1e293b' : '#ffffff',
                border: '1px solid',
                borderColor: (selected || isSelected)
                    ? '#2563eb'
                    : isHovered
                    ? '#3b82f6'
                    : isDark
                    ? '#334155'
                    : '#cbd5e1',
                boxShadow: (selected || isSelected)
                    ? '0 0 0 2px rgba(59, 130, 246, 0.4), 0 4px 16px rgba(59, 130, 246, 0.25)'
                    : isHovered
                    ? '0 4px 12px rgba(0, 0, 0, 0.08)'
                    : '0 1px 3px rgba(0, 0, 0, 0.04)',
                overflow: 'hidden',
                transition: 'all 0.15s ease',
                position: 'relative',
                cursor: 'pointer',
                '&:hover .header-actions': {
                    opacity: 1,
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
                    px: 1.2,
                    py: 0.7,
                    bgcolor: isDark ? 'rgba(30, 41, 59, 0.95)' : '#eff6ff',
                    borderBottom: '1px solid',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    borderTop: '3.5px solid #3b82f6',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Tooltip
                    title={tooltipContent}
                    arrow
                    placement="bottom"
                    enterDelay={200}
                    slotProps={tooltipSlotProps}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, minWidth: 0, flexGrow: 1, cursor: 'pointer' }}>
                        <IsometricCubeIcon size={16} />
                        <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                            <Typography
                                variant="subtitle2"
                                sx={{
                                    fontWeight: 700,
                                    fontSize: '0.86rem',
                                    fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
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
                                    color: isDark ? '#94a3b8' : '#64748b',
                                    fontFamily: "'JetBrains Mono', monospace",
                                    display: 'block',
                                    lineHeight: 1.1,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                id: {conceptId}
                            </Typography>
                        </Box>
                    </Box>
                </Tooltip>

                <Box
                    className="header-actions"
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.1,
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

            {/* Properties List matching screenshot */}
            <Box sx={{ px: 1.2, py: 0.4 }}>
                {propertyRels.length === 0 ? (
                    <Box sx={{ py: 0.8, px: 0.4 }}>
                        <Typography
                            sx={{
                                fontStyle: 'italic',
                                color: '#94a3b8',
                                fontSize: '0.74rem',
                                fontFamily: "'Inter', system-ui, sans-serif",
                            }}
                        >
                            No properties
                        </Typography>
                    </Box>
                ) : (
                    propertyRels.map((prop: OssieRelationship) => {
                        const targetType = prop.roles?.[0]?.concept || 'String';
                        const isKey = isIdentifiedBy(prop.name);
                        return (
                            <Box
                                key={prop.name}
                                sx={{
                                    py: 0.45,
                                    px: 0.3,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 1.5,
                                    borderBottom: '1px solid',
                                    borderColor: isDark ? 'rgba(51, 65, 85, 0.3)' : '#f8fafc',
                                    '&:last-child': { borderBottom: 'none' },
                                    '&:hover .prop-delete-btn': { opacity: 1 },
                                }}
                            >
                                <Typography
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.76rem',
                                        color: isDark ? '#f1f5f9' : '#1e293b',
                                        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                                    }}
                                >
                                    {prop.name}
                                </Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <Typography
                                        sx={{
                                            fontSize: '0.73rem',
                                            color: '#94a3b8',
                                            fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
                                        }}
                                    >
                                        {targetType}
                                    </Typography>
                                    {isKey && <KeyIcon size={12} />}
                                    <IconButton
                                        className="prop-delete-btn"
                                        size="small"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDeleteRelationship?.(conceptObj.concept, prop.name);
                                        }}
                                        sx={{
                                            p: 0.1,
                                            ml: 0.3,
                                            opacity: 0,
                                            transition: 'opacity 0.15s ease',
                                            color: isDark ? '#f87171' : '#dc2626',
                                            '&:hover': { bgcolor: isDark ? 'rgba(239,68,68,0.15)' : 'rgba(239,68,68,0.1)' },
                                        }}
                                    >
                                        <CloseIcon sx={{ fontSize: 11 }} />
                                    </IconButton>
                                </Box>
                            </Box>
                        );
                    })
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
