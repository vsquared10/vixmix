import { UI_ASSETS, type UiAssetName } from '../assets/manifest';
import { MOOD_ORDER, MOODS, type MoodName } from '../config/moods';

export type MoodWheelProps = {
  active: MoodName;
  onSelect(mood: MoodName): void;
  /** Moods with no curated Audius playlist yet (spec §7.4). */
  unavailable?: readonly MoodName[];
};

const TAB_ASSET: Record<MoodName, UiAssetName> = {
  happy: 'tabHappy',
  rage: 'tabRage',
  energetic: 'tabEnergetic',
  chill: 'tabChill',
  sexy: 'tabSexy',
  bummed: 'tabBummed',
};

/** Every wedge is rotated 20 degrees within its tab, as in 2017. */
const PIE_ROTATION = 20;

/**
 * The six mood tabs: 20-degree wedges clipped out of one 400px circle.
 *
 * The rotations and label offsets are the 2017 values verbatim, down to
 * `-130.6deg`. They were hand-tuned against the artwork, which is why spec
 * §7.10 scales this assembly rather than reflowing it — the 2019 `responsive`
 * branch tried re-deriving them and did not converge.
 *
 * The tabs are real radio controls rather than the 2017 click-handling divs,
 * so the wheel is reachable without a mouse and announces which mood is
 * active instead of only looking different.
 */
export function MoodWheel({ active, onSelect, unavailable = [] }: MoodWheelProps) {
  return (
    <div className="mood_wheel" role="radiogroup" aria-label="Mood">
      {MOOD_ORDER.map((mood) => {
        const { tabRotation, labelRotation, label, color } = MOODS[mood];
        const isActive = mood === active;
        return (
          <div
            key={mood}
            className="mood_tab"
            id={mood}
            data-testid={`mood-tab-${mood}`}
            style={{ transform: `rotate(${tabRotation}deg)` }}
          >
            <button
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={mood}
              data-unavailable={unavailable.includes(mood)}
              className="pie"
              style={{
                transform: `rotate(${PIE_ROTATION}deg)`,
                ...(isActive ? { backgroundColor: color } : {}),
                // The hover tint is the mood's own colour, exposed to CSS so
                // the rule does not have to repeat six hard-coded values.
                ['--mood-color' as string]: color,
              }}
              onClick={() => onSelect(mood)}
            >
              <span
                className="mood_label"
                style={{
                  transform: `rotate(${labelRotation}deg)`,
                  backgroundImage: `url(${UI_ASSETS[TAB_ASSET[mood]]})`,
                  top: label.top,
                  left: label.left,
                  width: label.width,
                  height: label.height,
                }}
              />
            </button>
          </div>
        );
      })}
    </div>
  );
}
