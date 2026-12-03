import { abilityRank, heroById } from "./heroes.js";

// Ability properties that weaken enemies. Slows are stored as positive
// percentages and reductions as negative ones; both become negative here.
const debuffKeys = {
  SlowPercent: "Move Speed",
  MaxSlow: "Move Speed",
  MaxSlowPercent: "Move Speed",
  CoatedSlowPercent: "Move Speed",
  FadingSlowPercent: "Move Speed",
  EnemySlowPct: "Move Speed",
  MoveSpeedPenaltyPerStack: "Move Speed",
  HeavyMeleeSlowPercent: "Move Speed",
  GroundDashReductionPercent: "Dash Distance",
  MaxGroundDashReductionPercent: "Dash Distance",
  FireRateSlow: "Fire Rate",
  MaxFireRateSlowPercent: "Fire Rate",
  MaxStolenFireRate: "Fire Rate",
  BulletResistReduction: "Bullet Resist",
  BulletArmorReduction: "Bullet Resist",
  SpiritResistReduction: "Spirit Resist",
  MaxStolenSpiritResist: "Spirit Resist",
  MeleeResistReduction: "Melee Resist",
  HealAmpReceivePenaltyPercent: "Incoming Healing",
};
const statusKeys = {
  StunDuration: "Stun",
  StompStunDuration: "Stun",
  SilenceDuration: "Silence",
  ImmobilizeDuration: "Immobilize",
  SleepDuration: "Sleep",
};
const durationKeys = {
  "Fire Rate": ["FireRateSlowDuration", "ExplodeDebuffDuration"],
  "Bullet Resist": [
    "BulletResistReductionDuration",
    "BulletArmorReductionDuration",
  ],
  "Melee Resist": ["MeleeResistReductionDuration"],
  "Move Speed": [
    "SlowDuration",
    "CoatedSlowDuration",
    "HeavyMeleeSlowDuration",
  ],
  "Dash Distance": ["SlowDuration"],
};
const fallbackDuration = ["DebuffDuration", "IceBeamBuildupProcDuration"];

export function valueAtTier(ability, key, tier) {
  const prop = ability.properties.find((p) => p.Key === key);
  let value = Number(prop?.Value) || 0;
  for (const upgrade of ability.upgrades.slice(0, tier)) {
    const delta = upgrade[key];
    if (delta === undefined) continue;
    if (typeof delta !== "object") value += parseFloat(delta) || 0;
    else if (delta.Multiply) value *= Number(delta.Value);
    else value += Number(delta.Value) || 0;
  }
  return value;
}
const hasKey = (ability, key) =>
  ability.properties.some((p) => p.Key === key) ||
  ability.upgrades.some((u) => u[key] !== undefined);
const round = (v) => Math.round(v * 100) / 100;
const pct = (v) => `${v > 0 ? "+" : ""}${round(v)}%`.replace("-", "−");

// Describe how a value changes with upgrades: "from T1" when it starts at
// zero, then "T2: x" for every later tier that changes it.
function tierNotes(values, format) {
  const notes = [];
  const first = values.findIndex((v) => v);
  if (first > 0) notes.push(`from T${first}`);
  for (let t = Math.max(first, 0) + 1; t < 4; t++)
    if (values[t] !== values[t - 1]) notes.push(`T${t}: ${format(values[t])}`);
  return notes;
}

function durationFor(ability, label) {
  const key = [...(durationKeys[label] || []), ...fallbackDuration].find((k) =>
    hasKey(ability, k),
  );
  if (!key) return null;
  const values = [0, 1, 2, 3].map((t) => round(valueAtTier(ability, key, t)));
  if (!values.some((v) => v > 0)) return null;
  return { values, notes: tierNotes(values, (v) => v + "s") };
}

export function abilityDebuffs(draft) {
  const hero = heroById[draft?.heroId];
  if (!hero) return [];
  const sources = [];
  for (const ability of hero.abilities) {
    const rank = abilityRank(draft, ability.slot);
    const seen = new Set();
    for (const [key, label] of Object.entries({
      ...debuffKeys,
      ...statusKeys,
    })) {
      if (!hasKey(ability, key) || seen.has(label)) continue;
      const status = key in statusKeys;
      const values = [0, 1, 2, 3].map((t) => {
        const v = round(valueAtTier(ability, key, t));
        return status ? Math.abs(v) : -Math.abs(v);
      });
      if (!values.some((v) => v)) continue;
      seen.add(label);
      const unit = status ? "s" : "%";
      const format = status ? (v) => v + "s" : pct;
      const duration = status ? null : durationFor(ability, label);
      const current = values[rank];
      sources.push({
        id: `ability:${hero.id}:${ability.slot}`,
        ability,
        label,
        status,
        unit: status ? undefined : unit,
        value: status ? undefined : current,
        locked: !current,
        raw: status
          ? `${format(current || values.find((v) => v))} ${label}`
          : `${format(current || values.find((v) => v))} ${label}`,
        tiers: tierNotes(values, format),
        duration: duration
          ? `${duration.values[rank] || duration.values.find((v) => v)}s`
          : undefined,
        durationTiers: duration?.notes.filter((n) => n.startsWith("T")) || [],
        name: ability.name,
        condition: ability.descriptions?.[0] || "",
        classification: ability.slot === "4" ? "Ultimate" : "Ability",
      });
    }
  }
  return sources;
}
