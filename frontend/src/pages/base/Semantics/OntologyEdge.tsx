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
} from '@xyflow/react';
import { useThemeContext } from '../../../ThemeContext';

export interface OntologyEdgeData {
    [key: string]: unknown;
    sourceCardinality?: string;
    targetCardinality?: string;
    isExpandedView?: boolean;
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

    const isSelfLoop = source === target;

    let edgePath = '';
    let labelPositionX = 0;
    let labelPositionY = 0;

    if (isSelfLoop) {
        // Render a smooth circular loop on the right side of the node
        const loopWidth = 44;
        const loopHeight = 24;
        edgePath = `M ${sourceX} ${sourceY - 8} C ${sourceX + loopWidth} ${sourceY - loopHeight}, ${sourceX + loopWidth} ${sourceY + loopHeight}, ${sourceX + 2} ${sourceY + 8}`;
        labelPositionX = sourceX + loopWidth + 10;
        labelPositionY = sourceY;
    } else {
        const [straightPath, lx, ly] = getStraightPath({
            sourceX,
            sourceY,
            targetX,
            targetY,
        });
        edgePath = straightPath;
        labelPositionX = lx;
        labelPositionY = ly;
    }

    const edgeData = data as OntologyEdgeData | undefined;
    const sourceCardinality = edgeData?.sourceCardinality;
    const targetCardinality = edgeData?.targetCardinality;

    let sourceCardX = 0;
    let sourceCardY = 0;
    let targetCardX = 0;
    let targetCardY = 0;

    if (!isSelfLoop && (sourceCardinality || targetCardinality)) {
        const dx = targetX - sourceX;
        const dy = targetY - sourceY;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const px = -uy;
        const py = ux;
        const perpDist = 10;
        const endOffset = 24;

        sourceCardX = sourceX + ux * endOffset + px * perpDist;
        sourceCardY = sourceY + uy * endOffset + py * perpDist;

        targetCardX = targetX - ux * endOffset + px * perpDist;
        targetCardY = targetY - uy * endOffset + py * perpDist;
    }

    const defaultEdgeStyle: React.CSSProperties = {
        stroke: isDark ? '#94a3b8' : '#8da4be',
        strokeWidth: 1.6,
        ...style,
    };

    return (
        <>
            <BaseEdge path={edgePath} markerEnd={markerEnd} style={defaultEdgeStyle} />
            {label && (
                <EdgeLabelRenderer>
                    <div
                        style={{
                            position: 'absolute',
                            transform: isSelfLoop
                                ? `translate(0, -50%) translate(${labelPositionX}px, ${labelPositionY}px)`
                                : `translate(-50%, -50%) translate(${labelPositionX}px, ${labelPositionY}px)`,
                            fontSize: 11.5,
                            fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
                            fontWeight: 500,
                            color: isDark ? '#94a3b8' : '#64748b',
                            background: isDark ? 'rgba(20, 20, 20, 0.92)' : 'rgba(255, 255, 255, 0.92)',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            pointerEvents: 'all',
                            userSelect: 'none',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {label}
                    </div>
                </EdgeLabelRenderer>
            )}
            {sourceCardinality && !isSelfLoop && (
                <EdgeLabelRenderer>
                    <div
                        style={{
                            position: 'absolute',
                            transform: `translate(-50%, -50%) translate(${sourceCardX}px, ${sourceCardY}px)`,
                            fontSize: 10.5,
                            fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
                            fontWeight: 600,
                            color: isDark ? '#94a3b8' : '#64748b',
                            pointerEvents: 'none',
                            userSelect: 'none',
                        }}
                    >
                        {sourceCardinality}
                    </div>
                </EdgeLabelRenderer>
            )}
            {targetCardinality && !isSelfLoop && (
                <EdgeLabelRenderer>
                    <div
                        style={{
                            position: 'absolute',
                            transform: `translate(-50%, -50%) translate(${targetCardX}px, ${targetCardY}px)`,
                            fontSize: 10.5,
                            fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
                            fontWeight: 600,
                            color: isDark ? '#94a3b8' : '#64748b',
                            pointerEvents: 'none',
                            userSelect: 'none',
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
