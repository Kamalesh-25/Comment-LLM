import React, { useState } from 'react';

export default function CommentList({ items = [], onSelect, selectedId, onAnalyze, onDelete, onSaveEdit }) {
  // Track which item is being edited (index or id)
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');

  function startEdit(item) {
    setEditingId(item.id || `${item._source}-${Math.random()}`);
    setEditText(item.comment || '');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditText('');
  }

  function saveEdit(item) {
    if (!editText.trim()) {
      alert('Comment cannot be empty');
      return;
    }
    setEditingId(null);
    onSaveEdit && onSaveEdit(item, editText.trim());
    setEditText('');
  }

  return (
    <div style={{ maxHeight: '70vh', overflow: 'auto' }}>
      {items.map((it, idx) => {
        const key = it.id || `${it._source}-${idx}`;
        const isSelected = selectedId && selectedId === it.id;
        const isEditing = editingId === (it.id || `${it._source}-${key}`);

        return (
          <div
            key={key}
            className={`list-item ${isSelected ? 'selected' : ''}`}
            style={{ padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 6 }}
            onClick={() => onSelect && onSelect(it)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{it.author || 'Unknown'}</div>

                {isEditing ? (
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    rows={3}
                    style={{ width: '100%', marginTop: 6 }}
                  />
                ) : (
                  <div style={{ marginTop: 6 }}>{it.comment}</div>
                )}

                <div className="small" style={{ marginTop: 6 }}>{it._source}{it.analysis ? ` • Stored analysis: ${it.analysis}` : ''}</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {isEditing ? (
                  <>
                    <button className="btn" onClick={(e) => { e.stopPropagation(); saveEdit(it); }}>Save</button>
                    <button className="btn" style={{ background: '#6b7280' }} onClick={(e) => { e.stopPropagation(); cancelEdit(); }}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button className="btn" onClick={(e) => { e.stopPropagation(); onAnalyze && onAnalyze(it); }}>Analyze</button>
                    <button className="btn" style={{ background: '#16a34a' }} onClick={(e) => { e.stopPropagation(); startEdit(it); }}>Edit</button>
                    <button className="btn" style={{ background: '#ef4444' }} onClick={(e) => { e.stopPropagation(); onDelete && onDelete(it); }}>Delete</button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
