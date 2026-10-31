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

import React, { memo } from 'react';
import {
    BaseEdge,
    EdgeLabelRenderer,
    EdgeProps,
    getStraightPath,
    useInternalNode,
    InternalNode,
} from '@xyflow/react';
import { useThemeContext } from '../../../ThemeContext';

export interface OntologyEdgeData {
    [key: string]: unknown;
    sourceCardinality?: string;
    targetCardinality?: string;
    isExpandedView?: boolean;
    verbalizes?: string[];
    multiplicity?: string;
    isSelected?: boolean;
    onSelectRelationship?: (sourceConcept: string, relName: string) => void;
}

/**
 * Calculates the exact point where a ray from the center of `node` towards `otherNode`
 * intercepts the boundary of `node` (capsule in contracted view, rounded-card in expanded view).
 */
export function getNodeIntersection(
    node: InternalNode,
    otherNode: InternalNode,
    isExpandedView = false
): { x: number; y: number } {
    const x = node.internals?.positionAbsolute?.x ?? 0;
    const y = node.internals?.positionAbsolute?.y ?? 0;
    const w = node.measured?.width || (isExpandedView ? 200 : 140);
    const h = node.measured?.height || (isExpandedView ? 100 : 40);

    const ox = otherNode.internals?.positionAbsolute?.x ?? 0;
    const oy = otherNode.internals?.positionAbsolute?.y ?? 0;
    const ow = otherNode.measured?.width || (isExpandedView ? 200 : 140);
    const oh = otherNode.measured?.height || (isExpandedView ? 100 : 40);

    const cx = x + w / 2;
    const cy = y + h / 2;
    const ocx = ox + ow / 2;
    const ocy = oy + oh / 2;

    const dx = ocx - cx;
    const dy = ocy - cy;
    const dist = Math.hypot(dx, dy);

    if (dist < 1e-4) {
        return { x: cx, y: cy };
    }

    const ux = dx / dist;
    const uy = dy / dist;

    // Corner radius of the node shape:
    // Contracted view: capsule (pill) with r = h / 2.
    // Expanded view: card with rounded corners r = 6.
    const r = isExpandedView ? 6 : Math.min(w / 2, h / 2);

    const absUx = Math.abs(ux);
    const absUy = Math.abs(uy);
    const signX = ux >= 0 ? 1 : -1;
    const signY = uy >= 0 ? 1 : -1;
    const halfW = w / 2;
    const halfH = h / 2;
    const innerCx = Math.max(0, halfW - r);
    const innerCy = Math.max(0, halfH - r);

    // 1. Check intersection with horizontal top/bottom flat edge
    if (absUy > 1e-6) {
        const tH = halfH / absUy;
        const xH = tH * absUx;
        if (xH <= innerCx) {
            return { x: cx + signX * xH, y: cy + signY * halfH };
        }
    }

    // 2. Check intersection with vertical left/right flat edge
    if (absUx > 1e-6) {
        const tV = halfW / absUx;
        const yV = tV * absUy;
        if (yV <= innerCy) {
            return { x: cx + signX * halfW, y: cy + signY * yV };
        }
    }

    // 3. Check intersection with corner arc (circle of radius r centered at innerCx, innerCy)
    const B = absUx * innerCx + absUy * innerCy;
    const D = innerCx * innerCx + innerCy * innerCy - r * r;
    const disc = Math.max(0, B * B - D);
    const t = B + Math.sqrt(disc);
    return {
        x: cx + signX * t * absUx,
        y: cy + signY * t * absUy,
    };
}

export const OntologyEdge = memo(({
    id: _id,
    source,
    target,
    sourceX,
    sourceY,
    targetX,
    targetY,
    label,
    markerEnd,
    style,
    data,
}: EdgeProps) => {
    const { mode } = useThemeContext();
    const isDark = mode === 'dark';

    const sourceNode = useInternalNode(source);
    const targetNode = useInternalNode(target);

    const edgeData = data as OntologyEdgeData | undefined;
    const isExpandedView = Boolean(edgeData?.isExpandedView);

    const isSelfLoop = source === target;

    let edgePath = '';
    let labelPositionX = 0;
    let labelPositionY = 0;

    let sx = sourceX;
    let sy = sourceY;
    let tx = targetX;
    let ty = targetY;

    if (isSelfLoop) {
        const nodeW = sourceNode?.measured?.width || (isExpandedView ? 200 : 140);
        const nodeX = sourceNode?.internals?.positionAbsolute?.x ?? sourceX;
        const nodeY = sourceNode?.internals?.positionAbsolute?.y ?? sourceY;

        // Loop curving above the top border of the node shape with a gap
        const gap = 5;
        const startX = nodeX + nodeW * 0.72;
        const startY = nodeY - gap;
        const endX = nodeX + nodeW * 0.38;
        const endY = nodeY - gap;
        const loopH = 26;

        edgePath = `M ${startX} ${startY} C ${startX + 14} ${startY - loopH}, ${endX - 14} ${startY - loopH}, ${endX} ${endY}`;
        labelPositionX = nodeX + nodeW * 0.55 + 24;
        labelPositionY = nodeY - loopH - 4;
    } else {
        if (sourceNode && targetNode) {
            const sPt = getNodeIntersection(sourceNode, targetNode, isExpandedView);
            const tPt = getNodeIntersection(targetNode, sourceNode, isExpandedView);

            // Vector between intersection points
            const dx = tPt.x - sPt.x;
            const dy = tPt.y - sPt.y;
            const dist = Math.hypot(dx, dy);

            // Offsets away from source and destination node boundaries
            // so arrow line and arrow head do not touch the node shapes
            const sourceOffset = 5; // px away from source node
            const targetOffset = 6; // px away from destination node

            if (dist > sourceOffset + targetOffset + 4) {
                const ux = dx / dist;
                const uy = dy / dist;
                sx = sPt.x + ux * sourceOffset;
                sy = sPt.y + uy * sourceOffset;
                tx = tPt.x - ux * targetOffset;
                ty = tPt.y - uy * targetOffset;
            } else {
                sx = sPt.x;
                sy = sPt.y;
                tx = tPt.x;
                ty = tPt.y;
            }
        }

        const [straightPath, lx, ly] = getStraightPath({
            sourceX: sx,
            sourceY: sy,
            targetX: tx,
            targetY: ty,
        });
        edgePath = straightPath;
        labelPositionX = lx;
        labelPositionY = ly;
    }

    const sourceCardinality = edgeData?.sourceCardinality;
    const targetCardinality = edgeData?.targetCardinality;

    let sourceCardX = 0;
    let sourceCardY = 0;
    let targetCardX = 0;
    let targetCardY = 0;

    if (!isSelfLoop && (sourceCardinality || targetCardinality)) {
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const px = -uy;
        const py = ux;
        const perpDist = 10;
        const endOffset = 24;

        sourceCardX = sx + ux * endOffset + px * perpDist;
        sourceCardY = sy + uy * endOffset + py * perpDist;

        targetCardX = tx - ux * endOffset + px * perpDist;
        targetCardY = ty - uy * endOffset + py * perpDist;
    } else if (isSelfLoop && (sourceCardinality || targetCardinality)) {
        const nodeW = sourceNode?.measured?.width || (isExpandedView ? 200 : 140);
        const nodeX = sourceNode?.internals?.positionAbsolute?.x ?? sourceX;
        const nodeY = sourceNode?.internals?.positionAbsolute?.y ?? sourceY;
        const startX = nodeX + nodeW * 0.72;
        const startY = nodeY - 5;
        const endX = nodeX + nodeW * 0.38;
        const endY = nodeY - 5;

        sourceCardX = startX + 14;
        sourceCardY = startY - 14;
        targetCardX = endX - 14;
        targetCardY = endY - 14;
    }

    const isSelected = Boolean(edgeData?.isSelected);

    const defaultEdgeStyle: React.CSSProperties = {
        stroke: isSelected ? '#3b82f6' : (isDark ? '#94a3b8' : '#8da4be'),
        strokeWidth: isSelected ? 2.5 : 1.6,
        filter: isSelected ? 'drop-shadow(0 0 5px rgba(59, 130, 246, 0.6))' : 'none',
        cursor: 'pointer',
        ...style,
    };

    const cardinalityBadgeStyle: React.CSSProperties = {
        position: 'absolute',
        fontSize: 10,
        fontFamily: "'JetBrains Mono', monospace",
        fontWeight: 700,
        color: isDark ? '#93c5fd' : '#1d4ed8',
        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)',
        border: '1px solid',
        borderColor: isDark ? 'rgba(59, 130, 246, 0.45)' : 'rgba(59, 130, 246, 0.35)',
        borderRadius: '4px',
        padding: '1px 4px',
        lineHeight: 1.1,
        pointerEvents: 'none',
        userSelect: 'none',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
    };

    return (
        <>
            <BaseEdge path={edgePath} markerEnd={markerEnd} style={defaultEdgeStyle} />
            {label && (
                <EdgeLabelRenderer>
                    <div
                        onClick={(e) => {
                            e.stopPropagation();
                            edgeData?.onSelectRelationship?.(source, label as string);
                        }}
                        style={{
                            position: 'absolute',
                            transform: `translate(-50%, -50%) translate(${labelPositionX}px, ${labelPositionY}px)`,
                            fontSize: 11.5,
                            fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
                            fontWeight: isSelected ? 700 : 500,
                            color: isSelected
                                ? (isDark ? '#93c5fd' : '#1d4ed8')
                                : (isDark ? '#94a3b8' : '#64748b'),
                            background: isDark ? 'rgba(20, 20, 20, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            border: isSelected
                                ? '1.5px solid #3b82f6'
                                : '1px solid ' + (isDark ? '#334155' : '#e2e8f0'),
                            boxShadow: isSelected
                                ? '0 0 0 2px rgba(59, 130, 246, 0.35), 0 2px 8px rgba(59, 130, 246, 0.2)'
                                : '0 1px 3px rgba(0, 0, 0, 0.08)',
                            pointerEvents: 'all',
                            userSelect: 'none',
                            whiteSpace: 'nowrap',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                        }}
                    >
                        {label}
                    </div>
                </EdgeLabelRenderer>
            )}
            {sourceCardinality && (
                <EdgeLabelRenderer>
                    <div
                        style={{
                            ...cardinalityBadgeStyle,
                            transform: `translate(-50%, -50%) translate(${sourceCardX}px, ${sourceCardY}px)`,
                        }}
                    >
                        {sourceCardinality}
                    </div>
                </EdgeLabelRenderer>
            )}
            {targetCardinality && (
                <EdgeLabelRenderer>
                    <div
                        style={{
                            ...cardinalityBadgeStyle,
                            transform: `translate(-50%, -50%) translate(${targetCardX}px, ${targetCardY}px)`,
                        }}
                    >
                        {targetCardinality}
                    </div>
                </EdgeLabelRenderer>
            )}
        </>
    );
});

OntologyEdge.displayName = 'OntologyEdge';

export default OntologyEdge;
