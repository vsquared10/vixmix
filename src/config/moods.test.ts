import { expect, test } from 'vitest';
import { DEFAULT_YOUTUBE_PLAYLIST, MOOD_ORDER, MOODS } from './moods';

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

test('every Audius playlist id is a placeholder awaiting curation', () => {
  // spec §7.4 — the build must not block on curation, and an empty id is the
  // documented signal for "this mood is not curated yet".
  for (const mood of MOOD_ORDER) {
    expect(MOODS[mood].audiusPlaylistId).toBe('');
  }
});

test('the wheel order is the 2017 order, which the tab geometry depends on', () => {
  expect(MOOD_ORDER).toEqual(['happy', 'rage', 'energetic', 'chill', 'sexy', 'bummed']);
});

test('each mood tab sits 20 degrees further round the wheel', () => {
  // The 2017 design is six 20-degree wedges clipped out of one circle.
  expect(MOOD_ORDER.map((m) => MOODS[m].tabRotation)).toEqual([0, 20, 40, 60, 80, 100]);
});
