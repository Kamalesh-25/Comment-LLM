// frontend/src/App.js
import React, { useEffect, useState } from 'react';
import CommentList from './components/CommentList';
import AnalysisPanel from './components/AnalysisPanel';
import './index.css';

// API base (change via .env REACT_APP_API_BASE if needed)
const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:4000';

export default function App() {
  const [remote, setRemote] = useState([]); // fetched from dummyjson via server
  const [saved, setSaved] = useState([]);   // saved in MongoDB via backend
  const [selected, setSelected] = useState(null);
  const [analysis, setAnalysis] = useState('');
  const [loading, setLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // new-comment form state
  const [newAuthor, setNewAuthor] = useState('');
  const [newComment, setNewComment] = useState('');
  const [autoAnalyzeOnAdd, setAutoAnalyzeOnAdd] = useState(false);

  useEffect(() => {
    fetchSaved();
  }, []);

  // -----------------------
  // safeFetch helper
  // -----------------------
  async function safeFetch(url, options = {}) {
    const res = await fetch(url, options);
    const ct = res.headers.get('content-type') || '';
    const text = await res.text();
    if (ct.includes('application/json')) {
      try {
        return { ok: res.ok, status: res.status, json: JSON.parse(text) };
      } catch (e) {
        return { ok: res.ok, status: res.status, text };
      }
    }
    return { ok: res.ok, status: res.status, text };
  }

  // -----------------------
  // fetch saved comments
  // -----------------------
  async function fetchSaved() {
    try {
      const { ok, status, json, text } = await safeFetch(`${API_BASE}/api/comments`);
      if (!ok) {
        console.error('fetchSaved failed', status, text);
        alert('Failed to fetch saved comments: ' + status);
        return;
      }
      if (json) setSaved(json);
      else {
        console.error('fetchSaved: expected JSON but got:', text);
        alert('Unexpected server response (check console).');
      }
    } catch (err) {
      console.error('fetchSaved error', err);
      alert('Network error while fetching saved comments — is backend running?');
    }
  }

  // -----------------------
  // fetch remote (server-side)
  // -----------------------
  async function fetchRemote() {
    try {
      setLoading(true);
      const { ok, status, json, text } = await safeFetch(`${API_BASE}/api/fetch-remote`);
      if (!ok) {
        console.error('fetchRemote failed', status, text);
        alert('Failed to load remote comments: ' + status);
        return;
      }
      if (json) setRemote(json);
      else {
        console.error('fetchRemote expected JSON but got:', text);
        alert('Unexpected response from fetch-remote (check backend).');
      }
    } catch (err) {
      console.error('fetchRemote error', err);
      alert('Network error while fetching remote comments — is backend running?');
    } finally {
      setLoading(false);
    }
  }

  // -----------------------
  // add a sample to dummyjson
  // -----------------------
  async function addRemoteSample() {
    try {
      const res = await fetch('https://dummyjson.com/comments/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'This makes all sense to me!', postId: 3, userId: 5 })
      });
      const text = await res.text();
      let newC;
      try { newC = JSON.parse(text); } catch {}
      if (newC) {
        setRemote(prev => [{ id: newC.id, author: `user-${newC.user?.id || 5}`, comment: newC.body }, ...prev]);
        alert('Added sample to dummyjson.com (test API)');
      } else {
        console.error('addRemoteSample unexpected', text);
        alert('Unexpected response from dummyjson (see console)');
      }
    } catch (e) {
      console.error('addRemoteSample failed', e);
      alert('Failed to add sample to dummyjson');
    }
  }

  // -----------------------
  // save remote list to DB
  // -----------------------
  async function saveRemoteToDB() {
    if (!remote.length) return alert('Load remote first');
    try {
      const payload = { comments: remote.map(r => ({ id: r.id, author: r.author, comment: r.comment })) };
      const { ok, status, json, text } = await safeFetch(`${API_BASE}/api/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!ok) {
        console.error('saveRemoteToDB failed', status, text);
        alert('Failed to save remote comments: ' + status);
        return;
      }
      await fetchSaved();
      alert('Saved remote comments to DB');
    } catch (e) {
      console.error('saveRemoteToDB error', e);
      alert('Failed to save to DB');
    }
  }

  // -----------------------
  // analyze text via backend (persist if savedId provided)
  // -----------------------
  async function analyzeText(text, savedId = null) {
    setIsAnalyzing(true);
    setAnalysis('Analyzing...');
    try {
      const { ok, status, json, text: plainText } = await safeFetch(`${API_BASE}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      if (!ok) {
        console.error('analyze failed', status, plainText);
        setAnalysis('Analysis failed: ' + status);
        return;
      }
      if (!json) {
        console.error('analyze expected JSON but got:', plainText);
        setAnalysis('Unexpected analyze response (not JSON).');
        return;
      }
      const analysisText = json.analysis || JSON.stringify(json);
      setAnalysis(analysisText);

      if (savedId) {
        const upd = await safeFetch(`${API_BASE}/api/comments/${savedId}/analysis`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ analysis: analysisText })
        });
        if (!upd.ok) console.warn('Failed to save analysis to DB', upd.status, upd.text || upd.json);
        await fetchSaved();
      }
    } catch (err) {
      console.error('analyzeText error', err);
      setAnalysis('Analysis failed (network error).');
    } finally {
      setIsAnalyzing(false);
    }
  }

  // -----------------------
  // delete and update helpers
  // -----------------------
  async function deleteSaved(id) {
    if (!window.confirm('Delete this comment?')) return;
    try {
      const { ok, status, text } = await safeFetch(`${API_BASE}/api/comments/${id}`, { method: 'DELETE' });
      if (!ok) {
        console.error('deleteSaved failed', status, text);
        alert('Delete failed: ' + status);
        return;
      }
      await fetchSaved();
      if (selected && selected._source === 'db' && selected.id === id) {
        setSelected(null);
        setAnalysis('');
      }
    } catch (e) {
      console.error('deleteSaved error', e);
      alert('Delete failed (network error)');
    }
  }

  async function updateSaved(id, newText) {
    try {
      const { ok, status, text } = await safeFetch(`${API_BASE}/api/comments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment: newText })
      });
      if (!ok) {
        console.error('updateSaved failed', status, text);
        alert('Update failed: ' + status);
        return;
      }
      await fetchSaved();
      if (selected && selected._source === 'db' && selected.id === id) {
        const refreshed = (await (await fetch(`${API_BASE}/api/comments`)).json()).find(x => x.id === id);
        setSelected({ ...refreshed, _source: 'db' });
        setAnalysis(refreshed.analysis || '');
      }
    } catch (e) {
      console.error('updateSaved error', e);
      alert('Update failed (network error)');
    }
  }

  // -----------------------
  // ADD NEW COMMENT: main function for GUI form
  // -----------------------
  async function addNewComment() {
    if (!newAuthor.trim() || !newComment.trim()) {
      alert('Please enter both author and comment.');
      return;
    }

    const externalId = `manual-${Date.now()}`;
    const payload = { comments: [{ id: externalId, author: newAuthor.trim(), comment: newComment.trim() }] };

    try {
      const { ok, status, json, text } = await safeFetch(`${API_BASE}/api/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!ok) {
        console.error('addNewComment failed', status, text);
        alert('Failed to add comment: ' + status);
        return;
      }

      // refresh saved list
      await fetchSaved();

      // find newly inserted item by externalId (if present)
      const found = saved.find(s => s.externalId === externalId);
      // If not found in currently cached `saved` (because state may not update immediately),
      // re-fetch and attempt to find it.
      let newItem = found;
      if (!newItem) {
        const latest = await (await fetch(`${API_BASE}/api/comments`)).json();
        newItem = latest.find(s => s.externalId === externalId) || null;
      }

      // clear form
      setNewAuthor('');
      setNewComment('');

      // optionally select and auto-analyze
      if (newItem) {
        setSelected({ ...newItem, _source: 'db' });
        if (autoAnalyzeOnAdd) {
          await analyzeText(newItem.comment, newItem.id);
        }
      } else {
        alert('Comment added. It may take a moment to appear in the list. Refresh if needed.');
      }
    } catch (e) {
      console.error('addNewComment error', e);
      alert('Error adding comment. Check console.');
    }
  }

  // -----------------------
  // handlers passed to CommentList
  // -----------------------
  function handleSelect(item) {
    setSelected(item);
    setAnalysis(item.analysis || '');
  }

  async function handleSaveEdit(item, newText) {
    if (item._source === 'db') {
      await updateSaved(item.id, newText);
    } else {
      if (!window.confirm('This will create a saved copy in DB with your edited text. Proceed?')) return;
      try {
        const payload = { comments: [{ id: item.id, author: item.author, comment: newText }] };
        const { ok, status, text } = await safeFetch(`${API_BASE}/api/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!ok) {
          console.error('handleSaveEdit failed', status, text);
          alert('Failed to save edited comment: ' + status);
          return;
        }
        await fetchSaved();
        alert('Saved edited comment to DB');
      } catch (e) {
        console.error('handleSaveEdit error', e);
        alert('Failed to save edited comment (network error)');
      }
    }
  }

  // -----------------------
  // Combined list for UI
  // -----------------------
  const combined = [
    ...remote.map(r => ({ ...r, _source: 'remote' })),
    ...saved.map(s => ({ ...s, _source: 'db' }))
  ];

  // -----------------------
  // Render
  // -----------------------
  return (
    <div className="app-grid">
      <div className="card">
        <h1>Comments</h1>

        <div style={{ display: 'flex', gap: 8, marginTop: 12, marginBottom: 12 }}>
          <button className="btn" onClick={fetchRemote} disabled={loading}>
            {loading ? 'Loading...' : 'Load remote'}
          </button>

          <button className="btn" onClick={addRemoteSample}>Add sample to dummyjson</button>

          <button className="btn" onClick={saveRemoteToDB}>Save loaded → DB</button>
        </div>

        {/* --- Add Comment Form --- */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Author"
            value={newAuthor}
            onChange={(e) => setNewAuthor(e.target.value)}
            style={{ flex: '0 0 140px', padding: 8 }}
          />
          <input
            type="text"
            placeholder="Enter your comment..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            style={{ flex: '1', padding: 8 }}
          />
          <button className="btn" onClick={addNewComment}>Add</button>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 8 }}>
            <input type="checkbox" checked={autoAnalyzeOnAdd} onChange={(e) => setAutoAnalyzeOnAdd(e.target.checked)} />
            <span className="small">Auto-analyze</span>
          </label>
        </div>

        <CommentList
          items={combined}
          onSelect={handleSelect}
          selectedId={selected?.id}
          onAnalyze={(item) => {
            const savedId = item._source === 'db' ? item.id : null;
            analyzeText(item.comment, savedId);
            setSelected(item);
          }}
          onDelete={(item) => {
            if (item._source === 'db') deleteSaved(item.id);
            else alert('Only saved DB items can be deleted locally.');
          }}
          onSaveEdit={(item, newText) => handleSaveEdit(item, newText)}
        />
      </div>

      <div className="card">
        <AnalysisPanel
          selected={selected}
          analysis={analysis}
          onAnalyze={() => {
            if (!selected) return alert('Select a comment first');
            const savedId = selected._source === 'db' ? selected.id : null;
            analyzeText(selected.comment, savedId);
          }}
          isAnalyzing={isAnalyzing}
        />
      </div>
    </div>
  );
}
