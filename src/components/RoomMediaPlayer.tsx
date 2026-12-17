import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Film,
  FolderOpen,
  FolderSearch,
  Link2,
  ListMusic,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export interface RoomMediaTrack {
  id: string;
  title: string;
  artist: string;
  kind: 'audio' | 'video' | 'youtube';
  source: 'local' | 'playlist';
  url: string;
  youtubeId?: string;
  addedAt: number;
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').trim();
      return id.length >= 6 ? id.slice(0, 20) : null;
    }
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return v.slice(0, 20);
      const parts = parsed.pathname.split('/').filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (embedIdx >= 0 && parts[embedIdx + 1]) {
        return parts[embedIdx + 1].slice(0, 20);
      }
    }
  } catch {
    // Not a URL
  }
  return null;
}

export function inferMediaKindFromUrl(url: string, fallback: 'audio' | 'video'): 'audio' | 'video' | 'youtube' {
  if (extractYouTubeVideoId(url)) return 'youtube';
  const lower = url.toLowerCase().split('?')[0];
  if (
    lower.endsWith('.mp4') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.m4v') ||
    lower.endsWith('.3gp') ||
    lower.endsWith('.mkv')
  ) {
    return 'video';
  }
  if (
    lower.endsWith('.mp3') ||
    lower.endsWith('.wav') ||
    lower.endsWith('.ogg') ||
    lower.endsWith('.m4a') ||
    lower.endsWith('.aac') ||
    lower.endsWith('.opus') ||
    lower.endsWith('.flac')
  ) {
    return 'audio';
  }
  return fallback;
}

function formatMediaTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface RoomMediaModalProps {
  isOpen: boolean;
  initialMode: 'video_music' | 'music';
  tracks: RoomMediaTrack[];
  currentTrack: RoomMediaTrack | null;
  isPlaying: boolean;
  isLooping: boolean;
  isMuted: boolean;
  volume: number;
  currentTimeSec: number;
  durationSec: number;
  playbackNotice?: string | null;
  onAddLocalFiles: (files: FileList) => void;
  onAddUrlTrack: (url: string, title: string, preferredKind: 'audio' | 'video') => void;
  onSelectTrack: (track: RoomMediaTrack) => void;
  onDeleteTrack: (trackId: string) => void;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onToggleLoop: () => void;
  onToggleMute: () => void;
  onVolumeChange: (vol: number) => void;
  onSeek: (sec: number) => void;
  onClose: () => void;
  onBackToGames?: () => void;
}

export function RoomMediaModal({
  isOpen,
  initialMode,
  tracks,
  currentTrack,
  isPlaying,
  isLooping,
  isMuted,
  volume,
  currentTimeSec,
  durationSec,
  playbackNotice,
  onAddLocalFiles,
  onAddUrlTrack,
  onSelectTrack,
  onDeleteTrack,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onToggleLoop,
  onToggleMute,
  onVolumeChange,
  onSeek,
  onClose,
  onBackToGames,
}: RoomMediaModalProps) {
  const [activeTab, setActiveTab] = useState<'local' | 'playlist'>('local');
  const [searchTerm, setSearchTerm] = useState('');
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [preferredKind, setPreferredKind] = useState<'audio' | 'video'>(
    initialMode === 'video_music' ? 'video' : 'audio'
  );
  const filePickerRef = useRef<HTMLInputElement | null>(null);
  const folderPickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPreferredKind(initialMode === 'video_music' ? 'video' : 'audio');
  }, [initialMode]);

  useEffect(() => {
    const dirEl = folderPickerRef.current;
    if (dirEl) {
      dirEl.setAttribute('webkitdirectory', '');
      dirEl.setAttribute('directory', '');
    }
  }, [isOpen]);

  const visibleTracks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tracks.filter((t) => {
      if (t.source !== activeTab) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.kind.toLowerCase().includes(q)
      );
    });
  }, [tracks, activeTab, searchTerm]);

  if (!isOpen) return null;

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = urlInput.trim();
    if (!cleanUrl) return;
    onAddUrlTrack(cleanUrl, titleInput.trim() || 'Room Track', preferredKind);
    setUrlInput('');
    setTitleInput('');
    setShowUrlForm(false);
    setActiveTab('playlist');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-[26px] sm:rounded-[26px] bg-[#120D21] border border-[#F3D27A]/35 text-white overflow-hidden max-h-[88vh] flex flex-col shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-[#261447] via-[#1C1233] to-[#2C123B] border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {onBackToGames && (
              <button
                type="button"
                onClick={onBackToGames}
                aria-label="Back to Game Bag"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#EC4899] to-[#7C3AED] flex items-center justify-center shadow">
              {initialMode === 'video_music' ? (
                <Film className="w-4 h-4 text-white" />
              ) : (
                <Music className="w-4 h-4 text-white" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-black tracking-tight text-white">
                {initialMode === 'video_music' ? 'Video & Music Player' : 'Music Player'}
              </h3>
              <p className="text-[10px] text-[#BEB5D4]">
                Play downloaded songs (VidMate / MP3 / MP4) or URL
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close media player"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Local | Play List Tabs + Search + File / Folder Actions */}
        <div className="p-4 space-y-2.5 border-b border-white/10 bg-[#0D0918]">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white/[0.06]">
            <button
              type="button"
              onClick={() => setActiveTab('local')}
              className={`min-h-[38px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                activeTab === 'local'
                  ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0E03] shadow'
                  : 'text-[#BEB5D4] hover:text-white'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>Local ({tracks.filter((t) => t.source === 'local').length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('playlist')}
              className={`min-h-[38px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                activeTab === 'playlist'
                  ? 'bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white shadow'
                  : 'text-[#BEB5D4] hover:text-white'
              }`}
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>Play List ({tracks.filter((t) => t.source === 'playlist').length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8D82A8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search downloaded songs..."
                className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-white/[0.07] border border-white/10 text-xs text-white placeholder:text-[#8D82A8] focus:outline-none focus:border-[#F3D27A]"
              />
            </div>

            <button
              type="button"
              onClick={() => filePickerRef.current?.click()}
              className="min-h-[38px] px-2.5 rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#0EA5E9] text-[#041421] text-xs font-black flex items-center gap-1 shrink-0 hover:brightness-110 transition"
              title="Pick downloaded songs"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Songs</span>
            </button>

            <button
              type="button"
              onClick={() => folderPickerRef.current?.click()}
              className="min-h-[38px] px-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-[#BAE6FD] text-xs font-extrabold flex items-center gap-1 shrink-0 transition"
              title="Scan VidMate or Music folder"
            >
              <FolderSearch className="w-3.5 h-3.5" />
              <span>Folder</span>
            </button>

            <button
              type="button"
              onClick={() => setShowUrlForm((v) => !v)}
              className={`min-h-[38px] px-2.5 rounded-xl text-xs font-black flex items-center gap-1 shrink-0 border transition ${
                showUrlForm
                  ? 'bg-[#F3D27A] text-[#1A0E03] border-[#FEF08A]'
                  : 'bg-white/[0.08] text-[#F3D27A] border-[#F3D27A]/35 hover:bg-white/[0.14]'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>URL</span>
            </button>
          </div>

          <input
            ref={filePickerRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddLocalFiles(e.target.files);
                setActiveTab('local');
              }
              e.target.value = '';
            }}
          />

          <input
            ref={folderPickerRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddLocalFiles(e.target.files);
                setActiveTab('local');
              }
              e.target.value = '';
            }}
          />

          {playbackNotice && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-[#FDE047]/40 flex items-center justify-between gap-2 text-xs text-[#FEF08A]">
              <span className="truncate">{playbackNotice}</span>
              {currentTrack && !isPlaying && (
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0E03] font-black text-[11px] shrink-0"
                >
                  Tap to Play
                </button>
              )}
            </div>
          )}

          {showUrlForm && (
            <form
              onSubmit={handleSubmitUrl}
              className="p-3 rounded-2xl bg-[#1A132B] border border-[#F3D27A]/30 space-y-2.5"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Title (optional)"
                  className="px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-[#8D82A8] focus:outline-none focus:border-[#F3D27A]"
                />
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-black/35 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setPreferredKind('audio')}
                    className={`rounded-lg text-[11px] font-bold py-1.5 ${
                      preferredKind === 'audio'
                        ? 'bg-[#F3D27A] text-[#1A0E03]'
                        : 'text-[#A59BBF]'
                    }`}
                  >
                    Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreferredKind('video')}
                    className={`rounded-lg text-[11px] font-bold py-1.5 ${
                      preferredKind === 'video'
                        ? 'bg-[#EC4899] text-white'
                        : 'text-[#A59BBF]'
                    }`}
                  >
                    Video
                  </button>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste MP3, MP4, or YouTube link..."
                  className="flex-1 px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-[#8D82A8] focus:outline-none focus:border-[#F3D27A]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0E03] text-xs font-black flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Tracks List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[200px]">
          {visibleTracks.length === 0 ? (
            <div className="py-9 px-4 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/10 mx-auto flex items-center justify-center text-[#F3D27A]">
                {activeTab === 'local' ? <FolderOpen className="w-5 h-5" /> : <Link2 className="w-5 h-5" />}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">
                  {activeTab === 'local' ? 'Select your downloaded songs' : 'Your Play List is empty'}
                </p>
                <p className="text-xs text-[#9C92B3] max-w-xs mx-auto leading-relaxed">
                  {activeTab === 'local'
                    ? 'Pick MP3, M4A, AAC, or MP4 songs from VidMate / Downloads, or scan an entire music folder at once.'
                    : 'Tap URL to add any MP3, MP4, or YouTube link to your saved room playlist.'}
                </p>
              </div>
              {activeTab === 'local' ? (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => filePickerRef.current?.click()}
                    className="px-4 py-2.5 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0E03] text-xs font-black inline-flex items-center gap-1.5 shadow"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Pick Songs (VidMate / Downloads)
                  </button>
                  <button
                    type="button"
                    onClick={() => folderPickerRef.current?.click()}
                    className="px-3.5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <FolderSearch className="w-3.5 h-3.5" />
                    Scan Folder
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowUrlForm(true)}
                  className="px-4 py-2 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0E03] text-xs font-black inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Media URL
                </button>
              )}
            </div>
          ) : (
            visibleTracks.map((track) => {
              const active = currentTrack?.id === track.id;
              return (
                <div
                  key={track.id}
                  className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2.5 transition ${
                    active
                      ? 'bg-[#7C3AED]/25 border-[#F3D27A]/60 shadow-[0_0_20px_rgba(124,58,237,0.3)]'
                      : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrack(track)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        track.kind === 'video' || track.kind === 'youtube'
                          ? 'bg-gradient-to-br from-[#EC4899] to-[#7C3AED]'
                          : 'bg-gradient-to-br from-[#F59E0B] to-[#B45309]'
                      }`}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-4 h-4 text-white" />
                      ) : track.kind === 'video' || track.kind === 'youtube' ? (
                        <Film className="w-4 h-4 text-white" />
                      ) : (
                        <Music className="w-4 h-4 text-white" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">{track.title}</p>
                      <p className="text-[10px] text-[#A59BBF] truncate">
                        {active ? (isPlaying ? 'Playing · ' : 'Paused · ') : ''}
                        {track.kind.toUpperCase()} · {track.artist}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteTrack(track.id)}
                    aria-label="Remove track"
                    className="w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-rose-500/25 text-[#9C92B3] hover:text-rose-200 flex items-center justify-center shrink-0 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Live Controls Bar */}
        {currentTrack && (
          <div className="p-3.5 bg-[#0A0713] border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#FEF08A] truncate">{currentTrack.title}</span>
              {currentTrack.kind !== 'youtube' && (
                <span className="font-mono text-[10px] text-[#A59BBF] shrink-0">
                  {formatMediaTime(currentTimeSec)} / {formatMediaTime(durationSec)}
                </span>
              )}
            </div>

            {currentTrack.kind !== 'youtube' && (
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.floor(durationSec || 0))}
                value={Math.min(Math.floor(durationSec || 0), Math.floor(currentTimeSec))}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="w-full accent-[#FACC15] h-1.5 cursor-pointer"
              />
            )}

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onToggleLoop}
                aria-label="Toggle loop"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                  isLooping ? 'bg-[#F3D27A]/20 text-[#F3D27A]' : 'text-[#8D82A8] hover:text-white'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onPrevTrack}
                  aria-label="Previous track"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-11 h-11 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0E03] flex items-center justify-center shadow-lg"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={onNextTrack}
                  aria-label="Next track"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
                >
                  {isMuted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  aria-label="Volume"
                  className="w-14 accent-[#FACC15] h-1 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface RoomFloatingMediaBarProps {
  track: RoomMediaTrack;
  isPlaying: boolean;
  isMuted: boolean;
  isLooping: boolean;
  videoExpanded: boolean;
  videoElRef: React.RefObject<HTMLVideoElement | null>;
  onToggleExpandVideo: () => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onOpenPlaylist: () => void;
  onStopAndClose: () => void;
  onMediaReady: (el: HTMLMediaElement) => void;
  onPlaybackError: (msg: string) => void;
  onTimeUpdate: (sec: number, dur: number) => void;
  onEnded: () => void;
}

export function RoomFloatingMediaBar({
  track,
  isPlaying,
  isMuted,
  isLooping,
  videoExpanded,
  videoElRef,
  onToggleExpandVideo,
  onTogglePlay,
  onToggleMute,
  onOpenPlaylist,
  onStopAndClose,
  onMediaReady,
  onPlaybackError,
  onTimeUpdate,
  onEnded,
}: RoomFloatingMediaBarProps) {
  const isVideo = track.kind === 'video' || track.kind === 'youtube';

  return (
    <div className="fixed right-3 top-20 z-40 flex flex-col items-end gap-1.5 max-w-[240px]">
      {track.kind === 'youtube' && track.youtubeId ? (
        videoExpanded ? (
          <div className="w-[236px] aspect-video rounded-2xl overflow-hidden border-2 border-[#F3D27A]/60 bg-black shadow-2xl">
            <iframe
              key={`${track.id}_${track.youtubeId}`}
              title={track.title}
              src={`https://www.youtube.com/embed/${track.youtubeId}?autoplay=1&playsinline=1&mute=${isMuted ? 1 : 0}`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        ) : (
          <iframe
            key={`${track.id}_${track.youtubeId}`}
            title={track.title}
            src={`https://www.youtube.com/embed/${track.youtubeId}?autoplay=1&playsinline=1&mute=${isMuted ? 1 : 0}`}
            allow="autoplay; encrypted-media"
            className="w-1 h-1 opacity-[0.01] pointer-events-none fixed bottom-0 right-0"
          />
        )
      ) : track.kind === 'video' ? (
        <div
          className={
            videoExpanded
              ? 'w-[236px] aspect-video rounded-2xl overflow-hidden border-2 border-[#F3D27A]/60 bg-black shadow-2xl'
              : 'w-1 h-1 opacity-[0.01] pointer-events-none fixed bottom-0 right-0 overflow-hidden'
          }
        >
          <video
            ref={videoElRef}
            src={track.url}
            preload="auto"
            playsInline
            autoPlay={isPlaying}
            loop={isLooping}
            onLoadedMetadata={(e) => onMediaReady(e.currentTarget)}
            onCanPlay={(e) => onMediaReady(e.currentTarget)}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              onTimeUpdate(el.currentTime, el.duration || 0);
            }}
            onEnded={onEnded}
            onError={() =>
              onPlaybackError('Cannot play this video codec. Try MP4 (H.264/AAC) or WebM.')
            }
            className="w-full h-full object-contain bg-black"
          />
        </div>
      ) : null}

      {/* Compact Floating Room Pill */}
      <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-[#190F2E]/95 backdrop-blur-md border border-[#F3D27A]/55 shadow-[0_8px_24px_rgba(0,0,0,0.65)] text-white">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause media' : 'Play media'}
          className="w-7 h-7 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0E03] flex items-center justify-center shrink-0"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenPlaylist}
          className="min-w-0 max-w-[96px] text-left"
        >
          <p className="text-[11px] font-extrabold truncate text-[#FEF08A]">{track.title}</p>
        </button>

        {isVideo && (
          <button
            type="button"
            onClick={onToggleExpandVideo}
            aria-label={videoExpanded ? 'Minimize video' : 'Show video'}
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
          >
            {videoExpanded ? (
              <Minimize2 className="w-3 h-3 text-[#38BDF8]" />
            ) : (
              <Maximize2 className="w-3 h-3 text-[#38BDF8]" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Unmute media' : 'Mute media'}
          className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
        >
          {isMuted ? <VolumeX className="w-3 h-3 text-rose-300" /> : <Volume2 className="w-3 h-3" />}
        </button>

        <button
          type="button"
          onClick={onStopAndClose}
          aria-label="Close room media player"
          className="w-6 h-6 rounded-full bg-white/10 hover:bg-rose-500/35 flex items-center justify-center shrink-0"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
