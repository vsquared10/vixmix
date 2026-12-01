import { expect, test } from 'vitest';
import { DEFAULT_YOUTUBE_PLAYLIST, MOOD_ORDER, MOODS, openingMood, type MoodName } from './moods';

test('exactly six moods', () => {
  expect(Object.keys(MOODS)).toHaveLength(6);
  expect(MOOD_ORDER).toHaveLength(6);
});

test('each colour matches the spec value exactly', () => {
  // Global Constraints pin these. They also drive the shader, so a drift here
  // is a visible change to the product's identity.
  expect(MOODS.happy.color).toBe('rgb(69,207,130)');
  expect(MOODS.rage.color).toBe('rgb(255,157,157)');
  expect(MOODS.energetic.color).toBe('rgb(255,188,118)');
  expect(MOODS.chill.color).toBe('rgb(112,181,204)');
  expect(MOODS.sexy.color).toBe('rgb(159,143,207)');
  expect(MOODS.bummed.color).toBe('rgb(67,102,122)');
});

test('each youtubePlaylistId is the 2017 ID, verbatim', () => {
  expect(MOODS.happy.youtubePlaylistId).toBe('PLGidR7UtSQlKmIFX2RtcR2LB5-WR3bK01');
  expect(MOODS.rage.youtubePlaylistId).toBe('PLGidR7UtSQlJ9DwZoCSxts7zIln-hSF-I');
  expect(MOODS.energetic.youtubePlaylistId).toBe('PLGidR7UtSQlIcgyxcxKDf9pdlYfFdZIhZ');
  expect(MOODS.chill.youtubePlaylistId).toBe('PLGidR7UtSQlJJwTMYGkBGrMzS_UHv0EcN');
  expect(MOODS.sexy.youtubePlaylistId).toBe('PLGidR7UtSQlJVDIzfr9UN1Zr2A3js2aoN');
  expect(MOODS.bummed.youtubePlaylistId).toBe('PLGidR7UtSQlIXCf_4_yOolK3fEHAk7qwO');
  expect(DEFAULT_YOUTUBE_PLAYLIST).toBe('PLGidR7UtSQlI1CX_Ld2-YzusQ2ZEg1MlH');
});

/**
 * Replaces 'every Audius playlist id is a placeholder awaiting curation'.
 *
 * That test asserted all six ids were '', which was true when the build
 * shipped entirely uncurated (spec §7.4) and is false the moment Victor
 * curates anything. It had become a test that fails on the project working as
 * intended. What it was really protecting against survives below: shipping an
 * id that is not his.
 */

/** Playlists used as sample data while developing. None belongs to Victor. */
const SAMPLE_PLAYLIST_IDS = ['DOPRl', 'wz6bmm5', 'RpodEGK'];

test('no development sample playlist reaches the shipped curation', () => {
  // These are other people's rotating playlists. Shipping one presents someone
  // else's selection as the curation, which is the product.
  for (const mood of MOOD_ORDER) {
    expect(SAMPLE_PLAYLIST_IDS).not.toContain(MOODS[mood].audiusPlaylistId);
  }
});

test('a curated playlist id is empty or a well-formed Audius hashid', () => {
  // Empty is the documented "not curated yet" signal (spec §7.4). Anything
  // else has to be a hashid, because a pasted URL or slug fails at runtime as
  // a 404 that renders as an empty mood.
  for (const mood of MOOD_ORDER) {
    const id = MOODS[mood].audiusPlaylistId;
    if (id === '') continue;
    expect(id).toMatch(/^[A-Za-z0-9]{3,16}$/);
  }
});

test('the app opens on a curated mood when there is one', () => {
  // Otherwise the landing state is an error message while moods are still
  // being curated: 'happy' is first in wheel order but need not be ready yet.
  const curated = MOOD_ORDER.filter((mood) => MOODS[mood].audiusPlaylistId !== '');
  if (curated.length > 0) {
    expect(curated).toContain(openingMood(MOODS, MOOD_ORDER));
  } else {
    expect(openingMood(MOODS, MOOD_ORDER)).toBe(MOOD_ORDER[0]);
  }
});

test('openingMood prefers wheel order, so it settles on happy once curated', () => {
  expect(openingMood(MOODS, MOOD_ORDER)).toBe(
    MOOD_ORDER.find((mood) => MOODS[mood].audiusPlaylistId !== '') ?? MOOD_ORDER[0],
  );
});

test('the wheel order leads with energetic', () => {
  // No longer the 2017 order. Victor moved energetic to the first wedge, which
  // also makes it the mood the app opens on via openingMood().
  //
  // Reordering means moving tabRotation and labelRotation, because those
  // describe the SLOT, not the mood. The label box stays with the mood: its
  // width and height are the dimensions of that word's artwork. The invariant
  // that actually matters is the even spacing asserted below.
  expect(MOOD_ORDER).toEqual(['energetic', 'happy', 'rage', 'chill', 'sexy', 'bummed']);
});

test('each mood tab sits 20 degrees further round the wheel', () => {
  // The 2017 design is six 20-degree wedges clipped out of one circle.
  expect(MOOD_ORDER.map((m) => MOODS[m].tabRotation)).toEqual([0, 20, 40, 60, 80, 100]);
});

/**
 * The angle each mood word actually lands at on screen.
 *
 * Every tab-*.png has its word BAKED IN at a rotation, pre-set for the wedge
 * it occupied in 2017 and curved to that wedge's arc. Nothing in the config
 * says so, which is the trap: reordering the wheel moves tabRotation and
 * labelRotation to the new slot, the config looks right, and the words come
 * out at the wrong angles because the baked rotation travelled with the mood.
 *
 * Measured from each PNG's alpha channel by its principal axis. The
 * ambiguity in that measurement is 180 degrees, resolved by the visible
 * progression around the wheel: happy is near-horizontal, sexy is vertical.
 */
const BAKED_WORD_ANGLE: Record<MoodName, number> = {
  happy: 4.8,
  rage: 30.3,
  energetic: 55.2,
  chill: 75.7,
  sexy: 93.4,
  bummed: 120.0,
};

/** Nested rotations compose: the tab, then the constant 20deg pie rotation,
 *  then the label, then whatever the artwork already had. */
const PIE_ROTATION = 20;

function wordAngleOnScreen(mood: MoodName): number {
  const { tabRotation, labelRotation } = MOODS[mood];
  return tabRotation + PIE_ROTATION + labelRotation + BAKED_WORD_ANGLE[mood];
}

test('the mood words fan progressively around the wheel', () => {
  // Deliberately a check on the SHAPE of the progression, not on exact
  // degrees. The precise angles are Victor's, set by eye against the
  // artwork, and pinning them to one decimal made this test fail every time
  // he nudged one — a test that cries wolf at its author tuning his own
  // design is worse than no test.
  //
  // What it still catches is the bug it was written for: reordering the wheel
  // without re-deriving labelRotation leaves a word carrying the baked
  // rotation of its OLD wedge, which throws the progression out by tens of
  // degrees and shows up here as a negative or wild step.
  const angles = MOOD_ORDER.map(wordAngleOnScreen);

  for (let slot = 1; slot < angles.length; slot += 1) {
    const step = angles[slot]! - angles[slot - 1]!;
    expect(step, `step from slot ${slot - 1} to ${slot}`).toBeGreaterThan(8);
    expect(step, `step from slot ${slot - 1} to ${slot}`).toBeLessThan(40);
  }

  // The first word reads near-horizontal, the last past vertical.
  expect(angles[0]).toBeGreaterThan(0);
  expect(angles[0]).toBeLessThan(20);
  expect(angles[angles.length - 1]).toBeGreaterThan(95);
});
