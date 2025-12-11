import React from 'react';

export default function AnalysisPanel({ selected, analysis, onAnalyze, isAnalyzing = false }) {
  if (!selected) {
    return <div className="panel">Select a comment to analyze it — analysis will appear here.</div>;
  }

  const handleCopy = async () => {
    if (!analysis) return;
    try {
      await navigator.clipboard.writeText(analysis);
      // small visual feedback could be added; alert is minimal
      alert('Analysis copied to clipboard');
    } catch (e) {
      console.warn('copy failed', e);
      alert('Could not copy');
    }
  };

  return (
    <div>
      <h2>Selected Comment</h2>

      <div style={{ marginTop: 8 }}>
        <strong>{selected.author}</strong>
        <div style={{ marginTop: 6 }}>{selected.comment}</div>
        <div className="small" style={{ marginTop: 8 }}>
          Source: {selected._source}
          {selected.analysis ? ` • Stored analysis present` : ''}
        </div>
      </div>

      <div style={{ marginTop: 18, display: 'flex', gap: 8 }}>
        <button
          className="btn"
          onClick={onAnalyze}
          disabled={isAnalyzing}
        >
          {isAnalyzing ? 'Analyzing…' : 'Analyze (LLM)'}
        </button>

        <button
          className="btn"
          onClick={handleCopy}
          disabled={!analysis}
          style={{ background: '#6b7280' }}
        >
          Copy Analysis
        </button>
      </div>

      <h3 style={{ marginTop: 18 }}>LLM Sentiment Analysis</h3>
      <div className="panel" style={{ marginTop: 8 }}>
        {analysis || 'No analysis yet'}
      </div>
    </div>
  );
}
