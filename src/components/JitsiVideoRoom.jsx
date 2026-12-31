import { useEffect, useRef, useState } from 'react';
import { Copy, Check, ExternalLink, Minimize2, Maximize2, PhoneOff, Video } from 'lucide-react';
import { api } from '../api';

function loadJitsiExternalApi(domain) {
  return new Promise((resolve, reject) => {
    if (window.JitsiMeetExternalAPI) {
      resolve(window.JitsiMeetExternalAPI);
      return;
    }
    const existing = document.querySelector(`script[data-jitsi-domain="${domain}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.JitsiMeetExternalAPI));
      existing.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.src = `https://${domain}/external_api.js`;
    script.async = true;
    script.dataset.jitsiDomain = domain;
    script.onload = () => {
      if (window.JitsiMeetExternalAPI) resolve(window.JitsiMeetExternalAPI);
      else reject(new Error('Jitsi External API failed to initialize'));
    };
    script.onerror = () => reject(new Error(`Could not load Jitsi script from ${domain}`));
    document.body.appendChild(script);
  });
}

export default function JitsiVideoRoom({ meeting, onClose }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [minimized, setMinimized] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = `${window.location.origin}/meetings/${meeting._id}?video=1`;

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/meetings/${meeting._id}/jitsi-session`);
        if (cancelled) return;
        setSession(res);

        // Public Jitsi servers (meet.jit.si, meet.ffmuc.net) enforce frame-ancestors CSP that blocks third-party iframes
        if (['meet.jit.si', 'meet.ffmuc.net'].includes(res.domain)) {
          setLoading(false);
          return;
        }

        const JitsiAPI = await loadJitsiExternalApi(res.domain);
        if (cancelled || !containerRef.current) return;

        containerRef.current.innerHTML = '';
        const jitsiApi = new JitsiAPI(res.domain, {
          roomName: res.roomName,
          parentNode: containerRef.current,
          width: '100%',
          height: 520,
          userInfo: {
            displayName: res.displayName,
            email: res.email,
          },
          configOverwrite: {
            prejoinPageEnabled: false,
            disableDeepLinking: true,
            enableClosePage: false,
            startWithAudioMuted: false,
            startWithVideoMuted: false,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
          },
        });
        apiRef.current = jitsiApi;

        jitsiApi.addListener('readyToClose', () => {
          onClose?.();
        });
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to launch Jitsi video conference');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();

    return () => {
      cancelled = true;
      try {
        apiRef.current?.dispose();
      } catch {
        // ignore dispose errors
      }
      apiRef.current = null;
    };
  }, [meeting._id]);

  function copyLink() {
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const popupRef = useRef(null);

  function openJitsiWindow() {
    if (!session?.externalUrl) return;
    // Open without noopener so we retain a handle to focus/close when closing from workspace
    const w = window.open(session.externalUrl, `jitsi_${meeting._id}`, 'width=1100,height=720');
    if (w) {
      popupRef.current = w;
      w.focus();
    }
  }

  function handleLeaveClose() {
    try {
      if (popupRef.current && !popupRef.current.closed) {
        popupRef.current.close();
      }
    } catch {
      // ignore cross-origin close errors
    }
    onClose?.();
  }

  const isPublicJitsi = ['meet.jit.si', 'meet.ffmuc.net'].includes(session?.domain);

  return (
    <div
      className="card"
      style={{
        marginBottom: 20,
        background: '#0f172a',
        color: '#f8fafc',
        border: '1px solid #334155',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: minimized ? 0 : 12,
        }}
      >
        <div>
          <strong style={{ fontSize: '1rem' }}>Jitsi Video Conference — {meeting.meetingCode}</strong>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
            {session ? `Server: ${session.domain} • Room: ${session.roomName}` : 'Preparing Jitsi Meet room...'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={copyLink}>
            {copied ? <><Check size={14} /> Copied Link</> : <><Copy size={14} /> Copy Join Link</>}
          </button>
          {session?.externalUrl && (
            <button type="button" className="btn btn-primary btn-sm" onClick={openJitsiWindow}>
              <ExternalLink size={14} /> Launch Meeting Window
            </button>
          )}
          {!isPublicJitsi && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setMinimized((m) => !m)}
              title={minimized ? 'Expand' : 'Minimize'}
            >
              {minimized ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
            </button>
          )}
          <button type="button" className="btn btn-danger btn-sm" onClick={handleLeaveClose}>
            <PhoneOff size={15} /> Close
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: 10 }}>
          {error}{' '}
          {session?.externalUrl && (
            <a href={session.externalUrl} target="_blank" rel="noreferrer" style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline', marginLeft: 6 }}>
              Open Jitsi Room in New Tab
            </a>
          )}
        </div>
      )}

      {loading && (
        <div style={{ padding: 24, textAlign: 'center', color: '#cbd5e1' }}>
          <span className="spinner" style={{ marginRight: 8 }} /> Loading Jitsi Meet room...
        </div>
      )}

      {!loading && isPublicJitsi && session?.externalUrl && (
        <div
          style={{
            padding: '20px 16px',
            borderRadius: 10,
            background: '#1e293b',
            border: '1px solid #334155',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: 4 }}>
              Ready to join on {session.domain}
            </div>
            <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
              Public Jitsi servers (<code>{session.domain}</code>) block inline iframe embedding via CSP. Click <strong>Launch Meeting Window</strong> to open the video call alongside your meeting workspace.
            </div>
          </div>
          <button type="button" className="btn btn-primary" onClick={openJitsiWindow}>
            <Video size={16} /> Launch Meeting Window
          </button>
        </div>
      )}

      {!isPublicJitsi && (
        <div
          ref={containerRef}
          style={{
            display: minimized ? 'none' : 'block',
            width: '100%',
            minHeight: loading ? 0 : 520,
            borderRadius: 10,
            overflow: 'hidden',
            background: '#020617',
          }}
        />
      )}
    </div>
  );
}
