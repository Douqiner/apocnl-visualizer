import { useState } from 'react';
import TreeView from './components/TreeView';
import GraphView from './components/GraphView';
import './style.css';

export default function App() {
  const [page, setPage] = useState('home');

  if (page === 'tree') return <TreeView onBack={() => setPage('home')} />;
  if (page === 'graph') return <GraphView onBack={() => setPage('home')} />;

  return (
    <div className="container">
      <h1>Visualizer</h1>
      <button onClick={() => setPage('tree')}>AST树</button>
      <button onClick={() => setPage('graph')}>依赖图</button>
    </div>
  );
}