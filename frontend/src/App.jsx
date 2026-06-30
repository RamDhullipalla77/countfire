import React, { useState } from 'react';
import axios from 'axios';
import { Upload, FileText, AlertCircle, Loader2, Maximize2, X, Layers, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';


const API_BASE = 'http://localhost:8091';

function App() {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);
  const [selectedPage, setSelectedPage] = useState(null);
  const [activeSegment, setActiveSegment] = useState(null);
  const [highlightGroup, setHighlightGroup] = useState(null);
  const [zoom, setZoom] = useState(1);

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });

  const handleFileChange = (e) => {


    setFiles(Array.from(e.target.files));
  };

  const uploadFiles = async () => {
    if (files.length === 0) return;

    setUploading(true);
    setError(null);
    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file);
    });

    try {
      const response = await axios.post(`${API_BASE}/upload`, formData);
      setResults(response.data.results);
      setFiles([]);
    } catch (err) {
      setError('Upload failed. Is the backend running?');
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div id="root">
      <nav className="nav">
        <div className="logo">CAD PIXEL ANALYZER</div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            {uploading ? 'Processing...' : 'Ready'}
          </span>
        </div>
      </nav>

      <main className="container">
        <header style={{ marginBottom: '3rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>Understand Every Pixel</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem' }}>
            Upload multiple CAD PDFs to deeply map line segments, bounds, and layout structure.
          </p>
        </header>

        <div
          className="upload-card"
          onClick={() => document.getElementById('file-input').click()}
        >
          <input
            id="file-input"
            type="file"
            multiple
            accept=".pdf"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          <Upload size={48} color="var(--primary)" style={{ marginBottom: '1rem' }} />
          {files.length > 0 ? (
            <div>
              <h3>{files.length} files selected</h3>
              <p>{files.map(f => f.name).join(', ')}</p>
              <button
                onClick={(e) => { e.stopPropagation(); uploadFiles(); }}
                disabled={uploading}
                style={{ marginTop: '1rem' }}
              >
                {uploading ? <Loader2 className="animate-spin" /> : 'Start Analysis'}
              </button>
            </div>
          ) : (
            <div>
              <h3>Click to select or drag & drop PDFs</h3>
              <p style={{ color: 'var(--text-muted)' }}>Multi-page PDFs mapping backed by heavy OpenCV analysis</p>
            </div>
          )}
        </div>

        {error && (
          <div style={{ color: '#ef4444', textAlign: 'center', marginBottom: '2rem' }}>
            <AlertCircle inline size={20} /> {error}
          </div>
        )}

        {results.length > 0 && (
          <div>
            <h2 style={{ marginBottom: '1.5rem' }}>Analysis Results</h2>
            {results.map((fileResult, idx) => (
              <section key={idx} style={{ marginBottom: '4rem' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileText size={20} /> {fileResult.filename}
                </h3>
                <div className="result-grid">
                  {fileResult.data.map((page, pIdx) => (
                    <div
                      key={pIdx}
                      className="page-card"
                      onClick={() => setSelectedPage({ filename: fileResult.filename, ...page })}
                    >
                      <div className="page-image" style={{ background: '#000', position: 'relative' }}>
                        <img
                          src={`${API_BASE}/images/${page.analysis.annotated_image_path.split(/[\\/]/).pop()}`}
                          alt={`Page ${page.page} Annotated`}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                        <div style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,0.7)', padding: '0.5rem', borderRadius: '0.5rem' }}>
                          <Maximize2 size={16} color="#fff" />
                        </div>
                      </div>

                      <div className="page-info">
                        <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>Page {page.page} Summary</div>
                        <div className="stat-row">
                          <span>Segments Found:</span>
                          <span style={{ color: '#4ade80', fontWeight: '800' }}>{page.analysis.total_segments_found}</span>
                        </div>
                        <div className="stat-row">
                          <span>Ink Density:</span>
                          <span style={{ color: 'var(--primary)', fontWeight: '700' }}>{page.analysis.ink_density}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Interactive Modal */}
      {selectedPage && (() => {
        const [imgW, imgH] = selectedPage.analysis.resolution.split('x').map(Number);
        return (
          <div className="modal-overlay" onClick={() => { setSelectedPage(null); setActiveSegment(null); setZoom(1); }}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h2>{selectedPage.filename} - Page {selectedPage.page}</h2>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                    Resolution: {selectedPage.analysis.resolution} | Ink: {selectedPage.analysis.ink_density}% | Total Segments: {selectedPage.analysis.total_segments_found}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <div style={{ display: 'flex', background: 'var(--bg)', borderRadius: '0.5rem', padding: '0.25rem', border: '1px solid var(--border)' }}>
                    <button onClick={() => setZoom(prev => Math.min(prev + 0.5, 5))} style={{ background: 'transparent', padding: '0.5rem' }} title="Zoom In"><ZoomIn size={20} /></button>
                    <div style={{ width: '1px', background: 'var(--border)', margin: '0.25rem 0' }}></div>
                    <button onClick={() => setZoom(prev => Math.max(prev - 0.5, 0.5))} style={{ background: 'transparent', padding: '0.5rem' }} title="Zoom Out"><ZoomOut size={20} /></button>
                    <div style={{ width: '1px', background: 'var(--border)', margin: '0.25rem 0' }}></div>
                    <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} style={{ background: 'transparent', padding: '0.5rem' }} title="Reset View"><RotateCcw size={20} /></button>
                  </div>
                  <button
                    onClick={() => { setSelectedPage(null); setActiveSegment(null); setZoom(1); setPan({ x: 0, y: 0 }); }}
                    style={{ background: 'transparent', padding: '0.5rem' }}
                  >
                    <X size={24} />
                  </button>
                </div>
              </div>

              <div className="modal-body">
                <div
                  className="modal-image-col"
                  style={{ overflow: 'hidden', cursor: isPanning ? 'grabbing' : 'grab' }}
                  onMouseDown={(e) => {
                    setIsPanning(true);
                    setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
                  }}
                  onMouseMove={(e) => {
                    if (!isPanning) return;
                    setPan({ x: e.clientX - startPan.x, y: e.clientY - startPan.y });
                  }}
                  onMouseUp={() => setIsPanning(false)}
                  onMouseLeave={() => setIsPanning(false)}
                >
                  <div style={{
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: 'center center',
                    transition: isPanning ? 'none' : 'transform 0.1s ease-out'
                  }}>
                    <img
                      src={`${API_BASE}/images/${selectedPage.analysis.annotated_image_path.split(/[\\/]/).pop()}`}
                      alt="High Res Annotated Analysis"
                      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }}
                    />
                    <svg viewBox={`0 0 ${imgW} ${imgH}`} preserveAspectRatio="xMidYMid meet" style={{ pointerEvents: 'none', position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
                      {highlightGroup ? (
                        selectedPage.analysis.segments
                          .filter(s => s.group_id === highlightGroup)
                          .map(s => (
                            <rect
                              key={s.id}
                              x={s.x}
                              y={s.y}
                              width={s.w}
                              height={s.h}
                              fill="rgba(245, 158, 11, 0.4)"
                              stroke="#f59e0b"
                              strokeWidth={Math.max(2, imgW / 500)}
                            />
                          ))
                      ) : activeSegment && (
                        <rect
                          x={activeSegment.x}
                          y={activeSegment.y}
                          width={activeSegment.w}
                          height={activeSegment.h}
                          fill="rgba(74, 222, 128, 0.4)"
                          stroke="#4ade80"
                          strokeWidth={Math.max(4, imgW / 300)}
                        />
                      )}
                    </svg>

                  </div>
                </div>


                <div className="modal-data-col">
                  <div className="segments-header">
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Layers size={18} /> Full Pixel Segment Database
                    </h3>
                    <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      Capturing every micro-object (Showing Top 1000)
                    </p>
                  </div>


                  <div className="segments-list">
                    {/* Sort by area to show the most important objects first, slice to avoid DOM lag */}
                    {[...selectedPage.analysis.segments]
                      .sort((a, b) => b.area - a.area)
                      .slice(0, 1000)
                      .map(segment => (
                        <div
                          key={segment.id}
                          className="segment-item"
                          onMouseEnter={() => setActiveSegment(segment)}
                          onMouseLeave={() => setActiveSegment(null)}
                          style={{
                            cursor: 'pointer',
                            border: activeSegment?.id === segment.id ? '2px solid #4ade80' : '1px solid var(--border)',
                            transition: 'border-color 0.2s',
                            display: 'flex',
                            gap: '1rem',
                            alignItems: 'center'
                          }}
                        >
                          <div style={{
                            width: '80px',
                            height: '80px',
                            background: '#000',
                            borderRadius: '0.25rem',
                            overflow: 'hidden',
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}>
                            <img
                              src={`${API_BASE}/crop?img=${encodeURIComponent(selectedPage.image_path.split(/[\\/]/).pop())}&x=${segment.x}&y=${segment.y}&w=${segment.w}&h=${segment.h}`}
                              alt="Crop"
                              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                              loading="lazy"
                            />

                          </div>
                          <div style={{ flex: 1 }}>
                            <div className="segment-item-header">
                              <span style={{ color: activeSegment?.id === segment.id ? '#4ade80' : 'var(--primary)' }}>Segment #{segment.id}</span>
                              {segment.group_id > 0 && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setHighlightGroup(highlightGroup === segment.group_id ? null : segment.group_id);
                                  }}
                                  style={{
                                    fontSize: '0.65rem',
                                    padding: '2px 8px',
                                    background: highlightGroup === segment.group_id ? '#f59e0b' : 'var(--card)',
                                    color: highlightGroup === segment.group_id ? '#000' : 'var(--text)',
                                    border: '1px solid var(--border)',
                                    borderRadius: '0.25rem'
                                  }}
                                >
                                  {highlightGroup === segment.group_id ? 'Similar Highlighting' : 'Find Similar'}
                                </button>
                              )}
                            </div>
                            <div className="segment-grid">
                              <div>{Math.round(segment.area)} px²</div>
                              <div>{segment.group_id > 0 ? `Group ${segment.group_id}` : 'Unique Item'}</div>
                            </div>

                          </div>
                        </div>
                      ))}

                    {selectedPage.analysis.segments.length === 0 && (
                      <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                        No geometric segments found.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export default App;
