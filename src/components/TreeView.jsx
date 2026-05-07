import { useState } from 'react';
import Tree from 'rc-tree';
import 'rc-tree/assets/index.css';

export default function TreeView({ onBack }) {
    const [treeData, setTreeData] = useState([]);
    const [selectedExtra, setSelectedExtra] = useState('');
    const [selectedKey, setSelectedKey] = useState(null);
    const [expandedKeys, setExpandedKeys] = useState([]);
    const [autoExpandParent, setAutoExpandParent] = useState(true);

    // 上传 JSON
    function handleFile(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            const json = JSON.parse(reader.result);
            const data = [convert(json)];
            setTreeData(data);
            // 上传新文件后重置选择与展开状态
            setSelectedKey(null);
            setSelectedExtra('');
            setExpandedKeys([]);
            setAutoExpandParent(true);
        };
        reader.readAsText(file);
    }

    function findNodeByKey(nodes, targetKey) {
        for (const node of nodes) {
            if (node.key === targetKey) return node;
            if (node.children?.length) {
                const found = findNodeByKey(node.children, targetKey);
                if (found) return found;
            }
        }
        return null;
    }

    function collectDescendantKeys(node, keys = []) {
        if (!node?.children?.length) return keys;
        for (const child of node.children) {
            keys.push(child.key);
            collectDescendantKeys(child, keys);
        }
        return keys;
    }

    function handleExpandSelectedChildren() {
        if (!selectedKey) return;
        const selectedNode = findNodeByKey(treeData, selectedKey);
        if (!selectedNode) return;

        const descendantKeys = collectDescendantKeys(selectedNode, []);
        setExpandedKeys((prev) => Array.from(new Set([...prev, ...descendantKeys])));
        setAutoExpandParent(false);
    }

    // 转换数据
    function convert(node, path = '0') {
        return {
            key: path,
            title: renderTitle(node),
            icon: renderIcon(node),
            children: node.children?.map((c, i) =>
                convert(c, `${path}-${i}`)
            ),
            extra: node.extra,
        };
    }

    // 颜色规则
    function renderTitle(node) {
        const color = node.type === 't' ? 'rgb(183, 21, 21)' : 'rgb(49, 151, 219)';
        return <span style={{ color }}>{node.name + (node.type == 't' ? '-' + node.extra : '')}</span>;
    }

    // 图标规则（用你的图片）
    function renderIcon(node) {
        const src = node.type === 't' ? '/icons/t.png' : '/icons/nt.png';
        return <img src={src} style={{ width: 16, marginRight: 5 }} />;
    }

    return (
        <div className="container tree-view-page">
            <div className="tree-toolbar">
                <button className="compact-btn" onClick={onBack}>← 返回</button>
                <label className="file-picker">
                    上传 JSON
                    <input type="file" accept=".json" onChange={handleFile} />
                </label>
                <button className="compact-btn" onClick={handleExpandSelectedChildren} disabled={!selectedKey}>
                    展开选中项全部子级
                </button>
                <div className="selected-info">
                    {selectedKey ? `当前选中 extra: ${selectedExtra || '无'}` : '请先选择一个节点'}
                </div>
            </div>

            <div className="tree-content">
                {/* 树 */}
                <div style={{ flex: 1 }}>
                    <Tree
                        treeData={treeData}
                        showIcon
                        showLine
                        expandedKeys={expandedKeys}
                        autoExpandParent={autoExpandParent}
                        onExpand={(keys) => {
                            setExpandedKeys(keys);
                            setAutoExpandParent(false);
                        }}
                        onSelect={(keys, info) => {
                            setSelectedKey(keys[0] || null);
                            setSelectedExtra(info.node.extra || '');
                        }}
                    />
                </div>
            </div>
        </div>
    );
}