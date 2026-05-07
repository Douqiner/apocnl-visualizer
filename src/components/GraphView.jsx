import { useEffect, useRef, useState } from 'react';
import { Graph, treeToGraphData } from '@antv/g6';

function normalizeTree(node, path = '0') {
    const id = String(node?.id || node?.name || `node-${path}`);
    const children = Array.isArray(node?.children)
        ? node.children.map((child, i) => normalizeTree(child, `${path}-${i}`))
        : [];

    return {
        ...node,
        id,
        name: node?.name || id,
        type: node?.type || 'state',
        extra: node?.extra || '',
        children,
    };
}

function collectNodeIds(node, set = new Set()) {
    if (!node) return set;
    set.add(node.id);
    for (const child of node.children || []) collectNodeIds(child, set);
    return set;
}

function toGraphData(input) {
    const hashText = (text) => {
        let h = 2166136261;
        for (let i = 0; i < text.length; i += 1) {
            h ^= text.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    };

    const colorFromHash = (seed) => {
        const hue = seed % 360;
        const saturation = 65 + (Math.floor(seed / 360) % 20);
        const lightness = 45 + (Math.floor(seed / 7200) % 15);
        return `hsl(${hue} ${saturation}% ${lightness}%)`;
    };

    const rootRaw = input?.root || input;
    const root = normalizeTree(rootRaw);
    const idSet = collectNodeIds(root);

    const graphData = treeToGraphData(root, {
        getNodeData: (datum) => ({
            id: datum.id,
            data: {
                name: datum.name,
                type: datum.type,
                extra: datum.extra,
            },
        }),
        getEdgeData: (source, target) => ({
            source: source.id,
            target: target.id,
            style: {
                stroke: '#b4c386',
                lineWidth: 2,
                zIndex: 10,
            },
        }),
        getChildren: (datum) => datum.children || [],
    });

    const inputEdges = Array.isArray(input?.edges) ? input.edges : [];
    const droppedEdges = [];
    const crossEdges = inputEdges
        .map((edge) => {
            const source = String(edge?.source || '');
            const target = String(edge?.target || '');
            if (!source || !target || !idSet.has(source) || !idSet.has(target)) {
                droppedEdges.push(edge);
                return null;
            }

            const isSelfLoop = source === target;
            const extra = String(edge?.extra || '');
            const colorSeed = hashText(`${source}|${target}|${extra}`);
            const edgeColor = colorFromHash(colorSeed);

            return {
                type: isSelfLoop ? 'cubic' : 'cubic-horizontal',
                source,
                target,
                data: {
                    extra,
                },
                style: {
                    stroke: edgeColor,
                    strokeOpacity: 0.85,
                    lineWidth: 2,
                    lineDash: [6, 4],
                    endArrow: true,
                    labelFontSize: 16,
                    labelText: extra,
                    labelFill: edgeColor,
                    fillOpacity: 0.72,
                    zIndex: 20,
                    loop: isSelfLoop,
                    loopPlacement: 'top',
                    loopDist: 52
                },
            };
        })
        .filter(Boolean);

    return { graphData, crossEdges, droppedCount: droppedEdges.length };
}

export default function GraphView({ onBack }) {
    const containerRef = useRef(null);
    const graphRef = useRef(null);
    const [statusText, setStatusText] = useState('请上传包含 root 和 edges 的 JSON');

    useEffect(() => {
        document.body.classList.add('graph-fullscreen');

        const container = containerRef.current;
        if (!container) {
            return () => {
                document.body.classList.remove('graph-fullscreen');
            };
        }

        const graph = new Graph({
            container,
            width: container.clientWidth || 960,
            height: container.clientHeight || 640,
            data: { nodes: [], edges: [] },
            layout: {
                type: 'compact-box',
                direction: 'TB',
                getId: (d) => d.id,
                getHeight: () => 56,
                getWidth: () => 220,
                getVGap: () => 40,
                getHGap: () => 80,
            },
            node: {
                type: 'rect',
                style: {
                    size: [220, 56],
                    radius: 4,
                    fill: (d) => (d.data?.type === 'loop' ? '#5f74ba' : '#59b072'),
                    fillOpacity: 0.72,
                    stroke: '#9ca3af',
                    strokeOpacity: 0.85,
                    zIndex: 1,
                    labelText: (d) => {
                        const name = String(d.data?.name || d.id || '');
                        const extra = String(d.data?.extra || '');
                        return extra ? `${name}\n${extra}` : name;
                    },
                    labelPlacement: 'center',
                    labelFontSize: 12,
                    labelLineHeight: 16,
                    labelFill: '#fff',
                },
            },
            edge: {
                type: 'cubic-horizontal',
                style: {
                    zIndex: 10,
                    lineWidth: 2,
                },
            },
            behaviors: ['drag-canvas', 'zoom-canvas'],
        });

        graphRef.current = graph;
        graph.render();

        const handleResize = () => {
            const g = graphRef.current;
            const el = containerRef.current;
            if (!g || !el) return;
            g.setSize(el.clientWidth || 960, el.clientHeight || 640);
        };

        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            graphRef.current?.destroy();
            graphRef.current = null;
            document.body.classList.remove('graph-fullscreen');
        };
    }, []);

    function handleFile(event) {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const json = JSON.parse(String(reader.result || '{}'));
                const { graphData, crossEdges, droppedCount } = toGraphData(json);
                if (!graphRef.current) return;

                graphRef.current.setData(graphData);
                await graphRef.current.render();

                // 打散同层节点的 y 坐标，减少同行节点之间边的重合。
                const allNodes = graphRef.current.getNodeData();
                const rows = new Map();

                for (const n of allNodes) {
                    const y = Number(n?.style?.y);
                    if (!Number.isFinite(y)) continue;
                    const rowKey = Math.round(y / 8);
                    if (!rows.has(rowKey)) rows.set(rowKey, []);
                    rows.get(rowKey).push(n);
                }

                const yUpdates = [];
                for (const rowNodes of rows.values()) {
                    if (rowNodes.length < 2) continue;

                    rowNodes.sort((a, b) => Number(a?.style?.x || 0) - Number(b?.style?.x || 0));
                    for (let i = 0; i < rowNodes.length; i += 1) {
                        let offset = 0;
                        if (i > 0) {
                            const k = Math.ceil(i / 2);
                            const sign = i % 2 === 1 ? 1 : -1;
                            offset = sign * Math.min(k * 8, 18);
                        }

                        if (!offset) continue;

                        const node = rowNodes[i];
                        const originalY = Number(node?.style?.y);
                        if (!Number.isFinite(originalY)) continue;

                        yUpdates.push({
                            id: node.id,
                            style: { y: originalY + offset },
                        });
                    }
                }

                if (yUpdates.length) {
                    graphRef.current.updateNodeData(yUpdates);
                    await graphRef.current.draw();
                }

                // 先完成树布局，再追加依赖边，避免自环/回边参与树布局导致递归爆栈。
                if (crossEdges.length) {
                    graphRef.current.addEdgeData(crossEdges);
                    await graphRef.current.draw();
                }

                const crossCount = Math.max(0, (json?.edges || []).length - droppedCount);
                setStatusText(`加载成功：${graphData.nodes?.length || 0} 个节点，${crossCount} 条依赖边` + (droppedCount ? `，忽略 ${droppedCount} 条无效边` : ''));
            } catch (error) {
                setStatusText(`数据加载失败：${error?.message || '未知错误'}`);
            }
        };
        reader.readAsText(file);
    }

    return (
        <div className="container graph-view-page">
            <div className="tree-toolbar">
                <button className="compact-btn" onClick={onBack}>← 返回</button>
                <label className="file-picker">
                    上传 JSON
                    <input type="file" accept=".json" onChange={handleFile} />
                </label>
                <div className="selected-info">{statusText}</div>
            </div>
            <div ref={containerRef} className="graph-canvas-wrap" />
        </div>
    );
}