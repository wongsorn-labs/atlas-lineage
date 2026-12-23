import { Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Playback } from './usePlayback';

/** Pauses or replays a demonstration. Not rendered where the device asks for reduced motion. */
export function PlaybackButton({ playback }: { playback: Playback }) {
  const { t } = useTranslation();
  if (!playback.available) return null;
  const Icon = playback.playing ? Pause : Play;
  return (
    <button
      type="button"
      data-playback-control
      onClick={playback.playing ? playback.stop : playback.start}
      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {playback.playing ? t('landing.playback.pause') : t('landing.playback.play')}
    </button>
  );
}
