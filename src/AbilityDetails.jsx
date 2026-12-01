import React from "react";
import { assetUrl } from "./assets.js";
import { baseAbilityStats, heroById, canImbue, imbueTarget } from "./heroes.js";
import { byId } from "./model.js";
import { statNumber } from "./stats.js";
import StatIcon from "./StatIcon";
import { abilityScaling } from "./abilityScaling.js";
import "./ability-details.css";

export default function AbilityDetails({ draft, onChange }) {
  const hero = heroById[draft.heroId];
  if (!hero) return null;
  const abilities = baseAbilityStats(draft);
  const imbuables = draft.equipped
    .map((id) => byId[id])
    .filter((item) => item?.imbue);
  return (
    <section
      className="ability-details"
      aria-labelledby="ability-details-title"
    >
      <h2 id="ability-details-title">Ability upgrades & imbues</h2>
      <p className="ability-details-note">
        Default ability values at the selected upgrade tier, without items,
        boons, imbues, or combat conditions. See Loadout & stats for calculated
        values. Preview ranks do not change your planned ability point order.
      </p>
      {imbuables.length > 0 && (
        <div className="imbue-assignments">
          <h3>Equipped imbues</h3>
          {imbuables.map((item) => (
            <label key={item.id}>
              <img src={assetUrl(item.icon)} alt="" />
              <span>{item.name}</span>
              <select
                aria-label={`${item.name} imbue target`}
                value={imbueTarget(draft, item) || ""}
                onChange={(e) =>
                  onChange({
                    imbues: { ...draft.imbues, [item.id]: e.target.value },
                  })
                }
              >
                {hero.abilities
                  .filter((a) => canImbue(item, a))
                  .map((a) => (
                    <option key={a.slot} value={a.slot}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <div className="ability-detail-list">
        {abilities.map((ability) => (
          <AbilityCard
            key={ability.id}
            ability={ability}
            onRank={(rank) =>
              onChange({
                abilityRanks: { ...draft.abilityRanks, [ability.slot]: rank },
              })
            }
          />
        ))}
      </div>
    </section>
  );
}

// Cast properties sit in the tooltip's top bar in game (cooldown, charges,
// range, cast time). Everything else is an effect stat below the description.
const castProperty = (prop) => /^Ability/.test(prop.Key);
const visible = (prop) => prop.total !== 0 && Number.isFinite(prop.total);

// "Affected by" modifiers render as an icon (full text on hover and for
// screen readers) where space is tight, matching the game's compact bar.
function Scaling({ prop, compact = false }) {
  return abilityScaling(prop).map(({ icon, text, short }) => {
    const iconOnly = compact && text.startsWith("Affected by");
    return (
      <small
        className={`ability-stat-scaling${iconOnly ? " icon-only" : ""}`}
        key={text}
        title={text}
      >
        <StatIcon stat={icon} size={14} />
        <span className="visually-hidden">{text}</span>
        {!iconOnly && <span aria-hidden="true">{short}</span>}
      </small>
    );
  });
}

function AbilityCard({ ability, onRank }) {
  const shown = ability.properties.filter(visible);
  const cast = shown.filter(castProperty);
  const effects = shown.filter((p) => !castProperty(p));
  const primary = effects.slice(0, 3);
  const secondary = effects.slice(3);
  const kind = ability.passive
    ? "Passive"
    : ability.slot === "4"
      ? "Ultimate"
      : "Active";
  return (
    <article className="ability-detail" aria-label={ability.name}>
      <header className="ability-tooltip-heading">
        <img src={assetUrl(ability.icon)} alt="" />
        <div>
          <h3>{ability.name}</h3>
          <p>
            {ability.slot === "4" ? kind : `Ability ${ability.slot} · ${kind}`}
          </p>
        </div>
        <label>
          <span>Preview rank</span>
          <select
            aria-label={`${ability.name} upgrade`}
            value={ability.rank}
            onChange={(e) => onRank(Number(e.target.value))}
          >
            <option value={0}>Base</option>
            <option value={1}>Tier 1</option>
            <option value={2}>Tier 2</option>
            <option value={3}>Tier 3</option>
          </select>
        </label>
      </header>
      {cast.length > 0 && (
        <dl className="ability-cast-bar">
          {cast.map((prop) => (
            <div key={prop.Key} data-ability-property={prop.Key}>
              <dt>
                <StatIcon stat={prop.Name} property={prop} size={16} />
                {prop.label}
              </dt>
              <dd>
                {statNumber(prop.total, prop.unit, false)}
                <Scaling prop={prop} compact />
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="ability-tooltip-description">
        {ability.descriptions.map((text, i) => (
          <p key={i}>{text}</p>
        ))}
      </div>
      {primary.length > 0 && (
        <dl
          className="ability-effect-stats"
          data-count={Math.min(primary.length, 3)}
        >
          {primary.map((prop) => (
            <div key={prop.Key} data-ability-property={prop.Key}>
              <dd>
                <strong>
                  <StatIcon stat={prop.Name} property={prop} size={20} />
                  {statNumber(prop.total, prop.unit, false)}
                </strong>
                <Scaling prop={prop} compact />
              </dd>
              <dt>{prop.label}</dt>
            </div>
          ))}
        </dl>
      )}
      {secondary.length > 0 && (
        <dl className="ability-secondary-stats">
          {secondary.map((prop) => (
            <div key={prop.Key} data-ability-property={prop.Key}>
              <dt>
                <StatIcon stat={prop.Name} property={prop} size={16} />
                {prop.label}
              </dt>
              <dd>
                {statNumber(prop.total, prop.unit, false)}
                <Scaling prop={prop} compact />
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="ability-detail-upgrades">
        <h4 className="visually-hidden">Upgrades</h4>
        <ol>
          {[1, 2, 3].map((tier, i) => (
            <li key={tier} data-active={ability.rank >= tier}>
              <div className="ability-upgrade-cost">
                <span className="ability-upgrade-pips" aria-hidden="true">
                  {Array.from({ length: [1, 2, 5][i] }, (_, n) => (
                    <i key={n} />
                  ))}
                </span>
                <strong>
                  T{tier} · {[1, 2, 5][i]} AP
                  {ability.rank >= tier ? " · Applied" : ""}
                </strong>
              </div>
              <p>
                {ability.upgradeDescriptions[i] ||
                  "No upgrade description in the current game snapshot."}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </article>
  );
}
