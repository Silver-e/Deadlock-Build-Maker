import { abilityStats } from "./heroes.js";

// What makes an item effect happen, read from the trigger clause of its wording.
const rules = [
  [
    "Spirit damage taken",
    /(you take|take significant|taking heavy hits of) spirit damage|spirit damage you take/i,
  ],
  [
    "Weapon damage taken",
    /take significant weapon damage|enemies that shoot you/i,
  ],
  ["Damage taken", /sustained damage|lethal damage|not taking damage/i],
  ["Crowd control on you", /next stun|when you are stunned/i],
  ["Kills & assists", /hero kill grants|assist or kill/i],
  ["Cosmic veil", /cosmic veil/i],
  ["Imbued ability", /imbue/i],
  ["Ultimate damage", /damage from your ultimate/i],
  ["Ability hits", /abilities dealing/i],
  ["Ability cast", /cast an ability|ability you use|when you cast/i],
  ["Ultimate cast", /casting an ultimate/i],
  [
    "Spirit damage",
    /(dealing|deal|your|takes?|enemy takes|target takes) (significant )?spirit damage(?! over time)|spirit damage to enemies, you|damage applies/i,
  ],
  ["Headshots", /headshot/i],
  [
    "Weapon damage",
    /your bullets|bullets hit|bullet will|next bullet|dealing (significant )?weapon damage|shooting heroes|continuously fire|while shooting|next attack/i,
  ],
  ["Melee", /melee attack|melee damage|melee hit|heavy melee attack/i],
  ["Parry", /parry/i],
  ["Reload", /while reloading/i],
  ["Dash-jump", /dash-jump/i],
  ["Healing", /applying heal/i],
  ["Health %", /(above|below) \d+% health/i],
  ["Distance", /close range|minimum distance/i],
  ["Nearby", /nearby enemies|closest two enemies/i],
  ["Recharges over time", /charges up over time/i],
  ["Periodic", /periodically/i],
];
const takenLabels = /taken|on you/;

export function effectTrigger(item, effect) {
  const text = effect.description;
  if (effect.kind === "Active")
    return { triggers: ["Casting the active"], taken: false, threshold: null };
  let triggers = rules.filter(([, re]) => re.test(text)).map(([l]) => l);
  if (triggers.includes("Spirit damage taken"))
    triggers = triggers.filter((t) => t !== "Spirit damage");
  if (triggers.includes("Headshots"))
    triggers = triggers.filter((t) => t !== "Weapon damage");
  const taken = triggers.some((t) => takenLabels.test(t));
  const stat = effect.stats.find((s) => /Damage Threshold/i.test(s));
  const amount = Number(
    stat?.match(/^[\d.]+/)?.[0] ?? text.match(/more than (\d+) damage/i)?.[1],
  );
  const window =
    effect.stats.find((s) => /Time Frame/i.test(s))?.match(/^[\d.]+s/)?.[0] ??
    text.match(/within (\d+(?:\.\d+)?s)/i)?.[1];
  const threshold = Number.isFinite(amount)
    ? {
        amount,
        window,
        taken,
        kind: /abilities dealing/i.test(text)
          ? "any"
          : /spirit/i.test(text)
            ? "spirit"
            : /weapon/i.test(text)
              ? "weapon"
              : "any",
        fromAbilities: /abilities deal/i.test(text),
      }
    : null;
  return { triggers, taken, threshold };
}

const notAHit =
  /Per Second|DPS|Per Bullet|Per Stack|Current Health|Max Health|Missing Health|Spirit Power|Self Damage|Damage Taken|Incoming|Amp|Reduction|Deferred|to Heal|Regenerated/i;
// Abilities whose damage (before enemy resist) can reach a damage threshold.
export function thresholdAbilities(draft, threshold, ids = draft?.equipped) {
  if (!threshold || threshold.taken || threshold.kind === "weapon") return [];
  const seconds = parseFloat(threshold.window) || 0;
  return abilityStats(draft, ids)
    .map((ability) => {
      const dmg = ability.properties.filter(
        (p) =>
          (p.Type === "tech_damage" ||
            (threshold.kind === "any" && p.Type === "damage")) &&
          p.unit !== "%",
      );
      const hit = Math.max(
        0,
        ...dmg.filter((p) => !notAHit.test(p.Name)).map((p) => p.total),
      );
      let total = hit;
      const dps = dmg.find((p) => /Per Second|DPS/i.test(p.Name));
      const duration = ability.properties.find(
        (p) => p.Key === "AbilityDuration",
      );
      if (seconds && dps)
        total = Math.max(
          total,
          dps.total * Math.min(seconds, duration?.total || seconds),
        );
      return { ...ability, damage: seconds ? total : hit };
    })
    .filter((a) => a.damage > threshold.amount);
}

export function describeThreshold(t) {
  const kind = t.kind === "any" ? "" : t.kind + " ";
  if (t.fromAbilities)
    return `An ability hit must deal more than ${t.amount} damage.`;
  return `${t.taken ? "You must take" : "You must deal"} ${t.amount} ${kind}damage${t.window ? ` within ${t.window}` : " in one hit"}.`;
}
