import { useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';
import { Mic, MicOff, Video, VideoOff, MonitorUp, PhoneOff, Copy, Check, Minimize2, Maximize2 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

function resolvePeerServerOptions(customIceServers) {
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://operations-be-axln.onrender.com/api/v1';
  const defaultIce = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const iceServers = Array.isArray(customIceServers) && customIceServers.length ? customIceServers : defaultIce;
  try {
    const url = new URL(apiBase);
    const isHttps = url.protocol === 'https:';
    return {
      host: url.hostname,
      port: url.port ? Number(url.port) : isHttps ? 443 : 80,
      path: '/peerjs',
      secure: isHttps,
      config: { iceServers },
    };
  } catch {
    return {
      host: window.location.hostname,
      port: window.location.protocol === 'https:' ? 443 : 5000,
      path: '/peerjs',
      secure: window.location.protocol === 'https:',
      config: { iceServers },
    };
  }
}

function RemoteVideoTile({ stream, label }) {
  const videoRef = useRef(null);
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div
      style={{
        position: 'relative',
        background: '#0f172a',
        borderRadius: 10,
        overflow: 'hidden',
        aspectRatio: '16 / 9',
        border: '1px solid #334155',
      }}
    >
      <video ref={videoRef} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <div
        style={{
          position: 'absolute',
          bottom: 8,
          left: 8,
          background: 'rgba(15, 23, 42, 0.78)',
          color: '#fff',
          padding: '3px 8px',
          borderRadius: 6,
          fontSize: '0.78rem',
          fontWeight: 600,
        }}
      >
        {label || 'Participant'}
      </div>
    </div>
  );
}

export default function PeerVideoRoom({ meeting, onClose }) {
  const { user } = useAuth();
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerRef = useRef(null);
  const callsRef = useRef(new Map());
  const myPeerIdRef = useRef('');

  const [status, setStatus] = useState('Connecting camera & microphone...');
  const [error, setError] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [copied, setCopied] = useState(false);
  const [remotePeers, setRemotePeers] = useState([]); // [{ peerId, name, stream }]

  const shareUrl = `${window.location.origin}/meetings/${meeting._id}?video=1`;

  function attachRemoteStream(remotePeerId, remoteStream, label) {
    setRemotePeers((prev) => {
      const exists = prev.find((p) => p.peerId === remotePeerId);
      if (exists) {
        return prev.map((p) =>
          p.peerId === remotePeerId ? { ...p, stream: remoteStream, name: label || p.name } : p
        );
      }
      return [...prev, { peerId: remotePeerId, name: label || 'Participant', stream: remoteStream }];
    });
  }

  function removeRemotePeer(remotePeerId) {
    callsRef.current.delete(remotePeerId);
    setRemotePeers((prev) => prev.filter((p) => p.peerId !== remotePeerId));
  }

  useEffect(() => {
    let cancelled = false;
    let heartbeatTimer = null;

    async function start() {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          setCamOn(false);
        } catch {
          stream = new MediaStream();
          setCamOn(false);
          setMicOn(false);
        }
      }

      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      let iceServers = null;
      try {
        const cfgRes = await api.get(`/meetings/${meeting._id}/video-room/config`);
        iceServers = cfgRes.iceServers || null;
      } catch {
        // fallback to default STUN
      }

      const myPeerId = `u_${String(user?._id || 'anon').slice(-8)}_${Math.random().toString(36).slice(2, 7)}`;
      myPeerIdRef.current = myPeerId;

      const peer = new Peer(myPeerId, resolvePeerServerOptions(iceServers));
      peerRef.current = peer;

      peer.on('open', async (id) => {
        if (cancelled) return;
        setStatus('Connected to meeting room');
        try {
          const res = await api.post(`/meetings/${meeting._id}/video-room/join`, { peerId: id });
          const peersList = res.peers || [];
          for (const rp of peersList) {
            if (rp.peerId === id || callsRef.current.has(rp.peerId)) continue;
            const call = peer.call(rp.peerId, stream, { metadata: { name: user?.name || 'Participant' } });
            if (call) {
              callsRef.current.set(rp.peerId, call);
              call.on('stream', (remoteStream) => attachRemoteStream(rp.peerId, remoteStream, rp.name));
              call.on('close', () => removeRemotePeer(rp.peerId));
              call.on('error', () => removeRemotePeer(rp.peerId));
            }
          }

          heartbeatTimer = setInterval(async () => {
            try {
              const pRes = await api.get(`/meetings/${meeting._id}/video-room/peers?peerId=${encodeURIComponent(id)}`);
              const activeIds = new Set((pRes.peers || []).map((p) => p.peerId));
              setRemotePeers((prev) => prev.filter((p) => activeIds.has(p.peerId)));
              for (const rp of pRes.peers || []) {
                if (rp.peerId !== id && !callsRef.current.has(rp.peerId)) {
                  const call = peer.call(rp.peerId, localStreamRef.current, { metadata: { name: user?.name || 'Participant' } });
                  if (call) {
                    callsRef.current.set(rp.peerId, call);
                    call.on('stream', (remoteStream) => attachRemoteStream(rp.peerId, remoteStream, rp.name));
                    call.on('close', () => removeRemotePeer(rp.peerId));
                  }
                }
              }
            } catch {
              // ignore transient heartbeat error
            }
          }, 10000);
        } catch (err) {
          setError(err.message || 'Failed to join video room');
        }
      });

      peer.on('call', (call) => {
        call.answer(localStreamRef.current || new MediaStream());
        callsRef.current.set(call.peer, call);
        call.on('stream', (remoteStream) => {
          attachRemoteStream(call.peer, remoteStream, call.metadata?.name || 'Participant');
        });
        call.on('close', () => removeRemotePeer(call.peer));
        call.on('error', () => removeRemotePeer(call.peer));
      });

      peer.on('error', (err) => {
        setError(err?.message || 'PeerJS connection error');
      });
    }

    start();

    return () => {
      cancelled = true;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (myPeerIdRef.current) {
        api.post(`/meetings/${meeting._id}/video-room/leave`, { peerId: myPeerIdRef.current }).catch(() => {});
      }
      callsRef.current.forEach((c) => c.close());
      callsRef.current.clear();
      peerRef.current?.destroy();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [meeting._id]);

  function toggleMic() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micOn;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicOn(next);
  }

  function toggleCam() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !camOn;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCamOn(next);
  }

  async function toggleScreenShare() {
    if (screenSharing) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const newTrack = camStream.getVideoTracks()[0];
        replaceOutgoingVideoTrack(newTrack);
        setScreenSharing(false);
        setCamOn(true);
      } catch {
        setScreenSharing(false);
      }
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenTrack.onended = () => {
        setScreenSharing(false);
      };
      replaceOutgoingVideoTrack(screenTrack);
      setScreenSharing(true);
    } catch {
      // user cancelled screen picker
    }
  }

  function replaceOutgoingVideoTrack(newTrack) {
    if (!newTrack) return;
    const stream = localStreamRef.current;
    if (stream) {
      stream.getVideoTracks().forEach((old) => {
        stream.removeTrack(old);
        old.stop();
      });
      stream.addTrack(newTrack);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    }
    callsRef.current.forEach((call) => {
      const sender = call.peerConnection?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) sender.replaceTrack(newTrack).catch(() => {});
    });
  }

  function copyLink() {
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: minimized ? 0 : 14 }}>
        <div>
          <strong style={{ fontSize: '1rem' }}>Live Video Conference — {meeting.meetingCode}</strong>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
            {error ? <span style={{ color: '#fca5a5' }}>{error}</span> : `${status} • ${remotePeers.length + 1} in room`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={copyLink}>
            {copied ? <><Check size={14} /> Copied Link</> : <><Copy size={14} /> Copy Join Link</>}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={toggleMic} title={micOn ? 'Mute Mic' : 'Unmute Mic'}>
            {micOn ? <Mic size={15} /> : <MicOff size={15} color="#ef4444" />}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={toggleCam} title={camOn ? 'Turn Camera Off' : 'Turn Camera On'}>
            {camOn ? <Video size={15} /> : <VideoOff size={15} color="#ef4444" />}
          </button>
          <button type="button" className={`btn btn-sm ${screenSharing ? 'btn-primary' : 'btn-secondary'}`} onClick={toggleScreenShare} title="Share Screen">
            <MonitorUp size={15} />
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMinimized((m) => !m)} title={minimized ? 'Expand' : 'Minimize'}>
            {minimized ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={onClose}>
            <PhoneOff size={15} /> Leave
          </button>
        </div>
      </div>

      {!minimized && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 12,
          }}
        >
          <div
            style={{
              position: 'relative',
              background: '#1e293b',
              borderRadius: 10,
              overflow: 'hidden',
              aspectRatio: '16 / 9',
              border: '1px solid #475569',
            }}
          >
            <video ref={localVideoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div
              style={{
                position: 'absolute',
                bottom: 8,
                left: 8,
                background: 'rgba(15, 23, 42, 0.78)',
                color: '#fff',
                padding: '3px 8px',
                borderRadius: 6,
                fontSize: '0.78rem',
                fontWeight: 600,
              }}
            >
              {user?.name || 'You'} (You){!micOn ? ' • Muted' : ''}
            </div>
          </div>

          {remotePeers.map((rp) => (
            <RemoteVideoTile key={rp.peerId} stream={rp.stream} label={rp.name} />
          ))}
        </div>
      )}
    </div>
  );
}
