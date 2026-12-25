import { resolveMagicalCunning } from './magical-cunning.mjs';
import { classFeatureIdentifier } from './class-feature-identity.mjs';

/** Resolve and prepare the standalone one-minute rite from a freshly prepared actor. */
export function planMagicalCunningAction(actor, featureId) {
  const items = actor?.items || [];
  const feature = items.find((item) => String(item.id) === String(featureId) && item.type === 'feature');
  const fs = feature?.system || feature?.data || {};
  const warlock = items.find((item) => item.type === 'class'
    && (item.system || item.data || {}).classIdentifier === 'warlock');
  const level = Number((warlock?.system || warlock?.data || {}).levels) || 0;
  const pact = actor?.systemData?.resources?.pactMagic;
  const needsReview = !pact || pact.needsReview === true
    || !Number.isInteger(Number(pact.value)) || !Number.isInteger(Number(pact.max))
    || Number(pact.value) < 0 || Number(pact.value) > Number(pact.max);
  const hasFeature = fs.classIdentifier === 'warlock' && classFeatureIdentifier(fs) === 'magical-cunning';
  const hasEldritchMaster = items.some((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'warlock'
    && classFeatureIdentifier(item.system || item.data || {}) === 'eldritch-master');
  const recovery = resolveMagicalCunning({ hasFeature, hasEldritchMaster, warlockLevel: level,
    current: pact?.value, maximum: pact?.max,
    used: Boolean(actor?.flags?.srd5e?.magicalCunningUsed) });
  const eligible = !needsReview && recovery.eligible;
  return { eligible, needsReview, recovered: eligible ? recovery.restored : 0,
    patch: eligible ? { systemData: { resources: { pactMagic: { ...pact, value: recovery.value } } },
      flags: { ...actor.flags, srd5e: { ...actor.flags?.srd5e, magicalCunningUsed: true } } } : null };
}
