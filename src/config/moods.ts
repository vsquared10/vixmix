/**
 * The entire curation surface (spec §7.4).
 *
 * Both platforms are read by ID at load time, so adding a song on Audius or a
 * video on YouTube appears on the next page load with no commit and no
 * redeploy. That is the point: curation must not require a code change.
 */
export type MoodName = 'happy' | 'rage' | 'energetic' | 'chill' | 'sexy' | 'bummed';

export type Mood = {
  /** Empty until curated. An empty id means "this mood is not ready yet". */
  audiusPlaylistId: string;
  youtubePlaylistId: string;
  /** Drives both the wheel tint and the shader. */
  color: string;
  /** Degrees around the wheel. The 2017 design is six 20-degree wedges. */
  tabRotation: number;
  /**
   * Counter-rotation applied to the label artwork.
   *
   * NOT a correction to upright — the words deliberately follow the wheel,
   * from near-horizontal at the first wedge to past vertical at the last.
   * Each tab-*.png also has a rotation BAKED IN, curved to the arc of the
   * wedge it was drawn for, so the angle on screen is
   * `tabRotation + 20 + labelRotation + the artwork's own angle`.
   *
   * That last term is invisible here, so moving a mood to another wedge
   * carries the wrong baked rotation with it and this value has to be
   * re-derived. moods.test.ts pins the result per slot.
   */
  labelRotation: number;
  /** Label placement inside the wedge, as 2017 percentages. */
  label: { top: string; left: string; width: string; height: string };
};

/** Wheel order. The tab geometry depends on it, so it is not alphabetical. */
export const MOOD_ORDER: readonly MoodName[] = [
  'energetic',
  'happy',
  'rage',
  'chill',
  'sexy',
  'bummed',
];

export const MOODS: Record<MoodName, Mood> = {
  energetic: {
    audiusPlaylistId: 'bVQg5zK',
    youtubePlaylistId: 'PLGidR7UtSQlIcgyxcxKDf9pdlYfFdZIhZ',
    color: 'rgb(255,188,118)',
    tabRotation: 0,
    labelRotation: -70.4,
    label: { top: '-0.4%', left: '38%', width: '8%', height: '11%' },
  },
  happy: {
    audiusPlaylistId: '8zpW34P',
    youtubePlaylistId: 'PLGidR7UtSQlKmIFX2RtcR2LB5-WR3bK01',
    color: 'rgb(69,207,130)',
    tabRotation: 20,
    labelRotation: -16.5,
    label: { top: '3.4%', left: '37.3%', width: '7.5%', height: '7.5%' },
  },
  rage: {
    audiusPlaylistId: 'p5QyPwM',
    youtubePlaylistId: 'PLGidR7UtSQlJ9DwZoCSxts7zIln-hSF-I',
    color: 'rgb(255,157,157)',
    tabRotation: 40,
    labelRotation: -40.1,
    label: { top: '2.5%', left: '37.3%', width: '6%', height: '6%' },
  },
  chill: {
    audiusPlaylistId: 'aAG4y6z',
    youtubePlaylistId: 'PLGidR7UtSQlJJwTMYGkBGrMzS_UHv0EcN',
    color: 'rgb(112,181,204)',
    tabRotation: 60,
    labelRotation: -88,
    label: { top: '1.6%', left: '37.9%', width: '3.5%', height: '8%' },
  },
  sexy: {
    audiusPlaylistId: 'mWlANA5',
    youtubePlaylistId: 'PLGidR7UtSQlJVDIzfr9UN1Zr2A3js2aoN',
    color: 'rgb(159,143,207)',
    tabRotation: 80,
    labelRotation: -108,
    label: { top: '1%', left: '38.9%', width: '2.5%', height: '8%' },
  },
  bummed: {
    audiusPlaylistId: 'pGr6d9z',
    youtubePlaylistId: 'PLGidR7UtSQlIXCf_4_yOolK3fEHAk7qwO',
    color: 'rgb(67,102,122)',
    tabRotation: 100,
    labelRotation: -130.6,
    label: { top: '-1.7%', left: '39%', width: '6%', height: '11.3%' },
  },
};

/** Shown before any mood is chosen, as in 2017. */
export const DEFAULT_YOUTUBE_PLAYLIST = 'PLGidR7UtSQlI1CX_Ld2-YzusQ2ZEg1MlH';

/**
 * The mood the app opens on: the first curated one in wheel order, falling
 * back to the first mood when nothing is curated yet.
 *
 * `happy` leads the wheel and is the intended landing mood, but curation
 * arrives one playlist at a time, and opening on an uncurated mood means the
 * first thing a visitor sees is "This mood is not curated yet". Reading the
 * data instead of hard-coding a name means this corrects itself as moods are
 * filled in — including settling back on `happy` once it is curated — with no
 * code change and no redeploy.
 *
 * Takes its data rather than reading the module's own. Closing over MOODS
 * made it disagree with any caller that substitutes the mood table — which
 * App.test.tsx does — so the app opened on a different mood than the test had
 * arranged, and the failure surfaced as four unrelated timeouts.
 */
export function openingMood(moods: Record<MoodName, Mood>, order: readonly MoodName[]): MoodName {
  return order.find((mood) => moods[mood].audiusPlaylistId !== '') ?? 'happy';
}
