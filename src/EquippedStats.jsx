import { assetUrl } from "./assets.js";
import React from "react";
import { byId, types } from "./model";
import { enemyDebuffs, equippedStats, statNumber } from "./stats";
import StatIcon from "./StatIcon";
import { heroById } from "./heroes";
import { abilityDebuffs } from "./abilityDebuffs";
import {
  describeThreshold,
  effectTrigger,
  thresholdAbilities,
} from "./triggers";

export default function EquippedStats({
  ids,
  draft,
  onInspect,
  hasCharacter = false,
}) {
  const { rows, effects, equipped } = equippedStats(ids);
  const debuffs = enemyDebuffs(ids, abilityDebuffs(draft));
  // Debuffs applied by exactly the same item effects share one entry.
  const debuffGroups = [];
  for (const d of debuffs) {
    const key = d.sources.map((s) => s.id + "|" + s.condition).join(";");
    const group = debuffGroups.find((g) => g.key === key);
    if (group) group.rows.push(d);
    else debuffGroups.push({ key, rows: [d], sources: d.sources });
  }
  const hero = heroById[draft?.heroId];
  const triggerOf = (item, description) => {
    const effect = item.effectGroups?.find(
      (e) => e.description === description,
    );
    return effect ? effectTrigger(item, effect) : null;
  };
  const sourceButton = (s, key) => (
    <button
      key={key}
      className="stat-source"
      onClick={(e) => onInspect(s.id, e)}
      aria-label={`Inspect ${s.name}: ${s.raw || s.label}${s.condition ? ". " + s.condition : ""}`}
      title={`${s.name}: ${s.raw || ""}${s.condition ? " — " + s.condition : ""}`}
    >
      <img src={assetUrl(equipped.find((i) => i.id === s.id)?.icon)} alt="" />
      <span>{s.raw || statNumber(s.value, s.unit)}</span>
      {s.classification && <small>{s.classification}</small>}
    </button>
  );
  return (
    <section className="stats-page" aria-label="Equipped item stats">
      <div className="stats-title">
        <div>
          <h2>Equipped item stats</h2>
          <p>
            Permanent bonuses include your item investments. Conditional bonuses
            are shown separately with their item icon.
          </p>
        </div>
        <span>{equipped.length} equipped items</span>
      </div>
      {!equipped.length && (
        <p className="stats-empty">
          Equip items from your build or the shop to see their combined stats
          here.
        </p>
      )}
      <div className="stat-columns">
        {types.map((type) => (
          <section className={`stat-column ${type.toLowerCase()}`} key={type}>
            <h3>{type}</h3>
            {rows
              .filter((r) => r.group === type)
              .map((row) => (
                <div className="stat-row" key={row.label} data-stat={row.label}>
                  <details>
                    <summary>
                      <span className="stat-label">
                        <StatIcon stat={row.label} />
                        {row.label}
                      </span>
                      <strong>{statNumber(row.total, row.unit)}</strong>
                    </summary>
                    <div className="stat-breakdown">
                      <p>
                        {row.mode === "diminish"
                          ? "Multiplicative stacking: 1 − the product of each remaining percentage."
                          : row.mode === "multiply"
                            ? "Percentage multipliers multiply together."
                            : "Contributions add together."}
                        {row.multiplier
                          ? " Flat spirit is then multiplied by the spirit power bonus."
                          : ""}
                      </p>
                      {row.sources.length ? (
                        row.sources.map((s, i) =>
                          s.id ? (
                            sourceButton(s, i)
                          ) : (
                            <span className="investment-source" key={i}>
                              {s.name}
                              <b>{statNumber(s.value, s.unit)}</b>
                            </span>
                          ),
                        )
                      ) : (
                        <p>No permanent bonus from equipped items.</p>
                      )}
                      {row.multiplierSources?.map((s, i) =>
                        sourceButton(s, "multiplier" + i),
                      )}
                    </div>
                  </details>
                  {row.conditional.length > 0 && (
                    <div className="conditional-chips">
                      {row.conditional.map((s, i) => sourceButton(s, i))}
                    </div>
                  )}
                </div>
              ))}
          </section>
        ))}
      </div>
      <div className="stat-note">
        <strong>Item bonuses, before hero stats.</strong> Health and damage are
        bonuses to your hero’s base values.{" "}
        {hasCharacter
          ? "Character totals appear above. "
          : "Choose a character to see hero totals. "}
        Conditional chips show the item’s listed amount; per-stack and
        spirit-scaled effects retain their qualifiers.
      </div>
      {debuffs.length > 0 && (
        <section className="enemy-debuffs" aria-label="Enemy debuffs">
          <h2>Enemy debuffs</h2>
          <p>
            Effects your items and your hero’s abilities can apply to enemies.
            Ability values use your current ability ranks; T1–T3 tags show what
            each upgrade unlocks or changes. Totals assume every source is
            applied at once. Percentage debuffs from different sources multiply
            (two 24% slows make 42.24%, not 48%); flat ones add. Fire rate slows
            are capped at −50%.
          </p>
          <div className="debuff-list">
            {debuffGroups.map((g) => (
              <div
                className="debuff-row"
                key={g.key}
                data-debuff={g.rows.map((d) => d.label).join(", ")}
              >
                {g.rows.map((d) => (
                  <div className="debuff-head" key={d.label}>
                    <span className="stat-label">
                      <StatIcon stat={d.label} />
                      {d.label}
                    </span>
                    <strong>
                      {d.status
                        ? "Status"
                        : d.total == null
                          ? "Not unlocked"
                          : statNumber(d.total, d.unit)}
                      {d.stacks && (
                        <small
                          title={
                            d.verified
                              ? undefined
                              : "The wiki gives no stacking rule for this debuff; assumed multiplicative."
                          }
                        >
                          {d.verified ? " combined" : " est."}
                        </small>
                      )}
                    </strong>
                  </div>
                ))}
                <div className="debuff-sources">
                  {g.sources.map((s, i) => {
                    const parts = g.rows.map((d) => d.sources[i]);
                    const text = parts.map((p) => p.raw).join(", ");
                    const content = (
                      <>
                        <img
                          src={assetUrl(
                            s.ability?.icon ||
                              equipped.find((i) => i.id === s.id)?.icon,
                          )}
                          alt=""
                        />
                        <span>
                          {parts.map((p, j) => (
                            <React.Fragment key={j}>
                              {j > 0 && " · "}
                              {p.raw}
                              {p.tiers?.map((t) => (
                                <em className="debuff-tier" key={t}>
                                  {t}
                                </em>
                              ))}
                            </React.Fragment>
                          ))}
                        </span>
                        <small>
                          {s.classification}
                          {s.duration ? ` · ${s.duration}` : ""}
                          {s.durationTiers?.length
                            ? ` (${s.durationTiers.join(", ")})`
                            : ""}
                        </small>
                      </>
                    );
                    return (
                      <div
                        className={`debuff-source${s.locked ? " locked" : ""}`}
                        key={i}
                      >
                        {s.ability ? (
                          <span
                            className="stat-source ability-source"
                            title={`${s.name}: ${text} — ${s.condition}`}
                          >
                            {content}
                          </span>
                        ) : (
                          <button
                            className="stat-source"
                            onClick={(e) => onInspect(s.id, e)}
                            aria-label={`Inspect ${s.name}: ${text}. ${s.condition}`}
                            title={`${s.name}: ${text}${s.duration ? ` for ${s.duration}` : ""} — ${s.condition}`}
                          >
                            {content}
                          </button>
                        )}
                        {s.ability ? (
                          <div className="effect-trigger">
                            <p>
                              <b>Triggered by</b>
                              {s.ability.passive
                                ? `${s.name} (passive ability)`
                                : `Casting ${s.name}`}
                              {s.locked && (
                                <span className="locked-note">
                                  {" "}
                                  · not unlocked at your current ability rank,
                                  so not counted in the total
                                </span>
                              )}
                            </p>
                          </div>
                        ) : (
                          <EffectTrigger
                            trigger={triggerOf(byId[s.id], s.condition)}
                            draft={draft}
                            hero={hero}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {effects.length > 0 && (
        <section
          className="equipped-effects"
          aria-label="Item effects and conditions"
        >
          <h2>Item effects & conditions</h2>
          <p>
            All equipped passives, actives, imbues and target effects. Enemy
            debuffs stay here rather than reducing your own stats.
          </p>
          <div className="effect-list">
            {equipped
              .filter((i) => effects.some((e) => e.item.id === i.id))
              .map((item) => (
                <article
                  className={`equipped-effect ${item.type.toLowerCase()}`}
                  key={item.id}
                >
                  <div className="effect-item-title">
                    <button onClick={(e) => onInspect(item.id, e)}>
                      <img src={assetUrl(item.icon)} alt="" />
                      {item.name}
                    </button>
                  </div>
                  {effects
                    .filter((e) => e.item.id === item.id)
                    .map((effect, i) => (
                      <div className="effect-entry" key={i}>
                        <span className="condition-kind">
                          {effect.classification}
                        </span>
                        <p>{effect.description}</p>
                        <EffectTrigger
                          trigger={
                            effect.kind === "Scoped"
                              ? null
                              : effectTrigger(item, effect)
                          }
                          draft={draft}
                          hero={hero}
                        />
                        {effect.stats.length > 0 && (
                          <ul>
                            {effect.stats.map((s, j) => (
                              <li key={j}>
                                <StatIcon stat={s} size={16} />
                                {s}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                </article>
              ))}
          </div>
        </section>
      )}
    </section>
  );
}

function EffectTrigger({ trigger, draft, hero }) {
  if (!trigger || (!trigger.triggers.length && !trigger.threshold)) return null;
  const t = trigger.threshold;
  const procs = t && hero ? thresholdAbilities(draft, t) : [];
  return (
    <div className="effect-trigger">
      {trigger.triggers.length > 0 && (
        <p>
          <b>{trigger.taken ? "Triggered when" : "Triggered by"}</b>{" "}
          {trigger.triggers.join(" · ")}
        </p>
      )}
      {t && (
        <p>
          <b>Threshold</b> {describeThreshold(t)}
        </p>
      )}
      {t && !t.taken && t.kind !== "weapon" && (
        <p className="threshold-abilities">
          <b>{hero ? `${hero.name}’s abilities that proc it` : "Abilities"}</b>{" "}
          {!hero
            ? "Choose a character to see which abilities reach it."
            : procs.length
              ? procs.map((a) => (
                  <span key={a.slot}>
                    <img src={assetUrl(a.icon)} alt="" />
                    {a.name} <small>{Math.round(a.damage)}</small>
                  </span>
                ))
              : "None at current ranks and spirit power."}
        </p>
      )}
    </div>
  );
}
