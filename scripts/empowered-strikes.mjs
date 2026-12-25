import { classFeatureIdentifier } from './class-feature-identity.mjs';
export function hasEmpoweredStrikes(items = []) {
  const monkLevel = Math.max(0, ...(Array.isArray(items) ? items : [])
    .filter((item) => item?.type === 'class' && (item.system || item.data || {}).classIdentifier === 'monk')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
  return monkLevel >= 6 && (Array.isArray(items) ? items : []).some((item) => {
    const data = item?.system || item?.data || {};
    return item?.type === 'feature' && data.classIdentifier === 'monk' && classFeatureIdentifier(data) === 'empowered-strikes';
  });
}

export function resolveUnarmedStrikeDamageType(items = [], requestedType = 'bludgeoning') {
  if (String(requestedType).toLowerCase() === 'force' && hasEmpoweredStrikes(items)) return 'force';
  return 'bludgeoning';
}

export async function chooseUnarmedStrikeDamageType(actor, dialog, localize = (key) => key) {
  if (!hasEmpoweredStrikes(actor?.items || [])) return 'bludgeoning';
  if (typeof dialog?.wait !== 'function') return 'bludgeoning';
  return dialog.wait({
    window: { title: localize('SRD5E.ClassFeatures.EmpoweredStrikesTitle') },
    content: localize('SRD5E.ClassFeatures.EmpoweredStrikesPrompt'),
    width: 400,
    buttons: [
      { action: 'bludgeoning', label: localize('SRD5E.ClassFeatures.Bludgeoning'), variant: 'ghost', callback: () => 'bludgeoning' },
      { action: 'force', label: localize('SRD5E.ClassFeatures.Force'), variant: 'primary', callback: () => 'force' },
      { action: 'cancel', label: localize('SRD5E.ClassFeatures.Cancel'), variant: 'ghost', callback: () => null },
    ],
  });
}
