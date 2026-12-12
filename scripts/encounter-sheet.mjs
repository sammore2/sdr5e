import { LoomHandlebarsMixin, LoomActorSheet, api, windowManager, showToast } from '/_loom/sdk/index.js';
import { fetchPreparedActor } from './prepare-data.mjs';
import { getSetting } from './settings.mjs';
import { evaluateDamageFormula } from './roll-engine.mjs';
import { attachFormSaver, readDropPayload, isCompendiumDrop, importCompendiumActor, actorPortrait } from './utils.mjs';
import { combatInitiativeFormula } from './initiative-mechanics.mjs';
import { encounterDifficultyForXp, encounterXpBudgetForLevels } from './encounter-budget-mechanics.mjs';

const localizeEncounter = (key) => window.Loom?.i18n?.localize?.(`SDR5E.Encounter.${key}`) || `SDR5E.Encounter.${key}`;
const encounterDifficultyLabels = {
  Low: 'DifficultyLow',
  Moderate: 'DifficultyModerate',
  High: 'DifficultyHigh',
  'Beyond High': 'DifficultyBeyondHigh',
};

export class Sdr5eEncounterSheet extends LoomHandlebarsMixin(LoomActorSheet) {
  static DEFAULT_OPTIONS = { position: { width: 600, height: 500 } };
  static PARTS = { main: { template: '/marketplace/rulesets/srd5e/templates/encounter-sheet.hbs' } };

  constructor(props) {
    super({
      ...props,
      id: props?.id || `encounter-sheet-${props?.actorId}`,
      documentId: props.actorId,
      title: props.title || 'Encounter',
      showFooter: false,
      resizable: true,
      classes: ['sdrn-sheet', 'sdrn-encounter-sheet'],
    });
  }

  _activeTab = 'members';
  _hasDropListener = false;
  async mount() {
    await super.mount();
    attachFormSaver(this);
    this.element?.addEventListener('input', (e) => this._onChangeForm(e));
    this.element?.addEventListener('change', (e) => this._onChangeForm(e));
    this._attachDropListener();
    this._applyActiveTab();
  }
  _postRender() {
    if (typeof super._postRender === 'function') super._postRender();
    this._attachDropListener();
    this._applyActiveTab();
  }

  _applyActiveTab() {
    const root = this.element;
    if (!root) return;
    const tab = this._activeTab || 'members';
    root.querySelectorAll('.sdrn-encounter-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    root.querySelectorAll('[data-tab-content]').forEach((panel) => {
      panel.style.display = panel.dataset.tabContent === tab ? '' : 'none';
    });
  }
  _attachDropListener() {
    if (!this.element || this._hasDropListener) return;
    this._hasDropListener = true;
    this.element.addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
    this.element.addEventListener('drop', (e) => void this._onDrop(e));
  }

  async _onDrop(event) {
    event.preventDefault();
    const data = readDropPayload(event);
    if (!data) return;
    try {
      let actor = null;
      if (isCompendiumDrop(data)) {
        if (!window.Loom?.user?.isGM) { showToast?.('Only the GM can import creatures from the compendium','warning'); return; }
        actor = await this._importCompendiumMember(data);
      } else if (data.type === 'Actor') {
        const actorId = data.id || (data.uuid || '').replace('Actor.','');
        actor = actorId ? await api.get(`/actors/${actorId}`) : null;
      } else return;
      if (!actor) { showToast?.('Creature not found','warning'); return; }
      if (actor.type !== 'npc') { showToast?.('Only NPCs can be members of an encounter','warning'); return; }
      const sd = this.document.systemData || {};
      const members = sd.members || [];
      const existing = members.find((m) => m.actorId === actor.id);
      if (existing) existing.quantity.value = (Number(existing.quantity.value)||1) + 1;
      else members.push({ actorId: actor.id, quantity: { value:1, formula:'' } });
      await api.put(`/actors/${this.document.id}`, { systemData: { ...sd, members } });
      await this._reloadDocument();
    } catch (e) {
      console.warn(e);
      showToast?.(e?.message || 'Could not add the creature','error');
    }
  }

  // Dropping the same compendium creature again reuses the copy already in this encounter.
  async _importCompendiumMember(data) {
    const name = String(data.name || data.data?.name || '').trim().toLowerCase();
    if (name) {
      for (const m of this.document.systemData?.members || []) {
        const a = await api.get(`/actors/${m.actorId}`).catch(() => null);
        if (a && String(a.name).trim().toLowerCase() === name) return a;
      }
    }
    return importCompendiumActor(data);
  }

  async _prepareContext() {
    const context = await super._prepareContext();
    const sd = this.document?.systemData || {};
    const members = sd.members || [];
    let totalXp = 0;
    const memberInfos = [];
    for (const m of members) {
      try {
        const actor = await api.get(`/actors/${m.actorId}`);
        if (!actor) {
          memberInfos.push({ ...m, missing:true, name:'Member removed', xp:0, cr:'', totalXp:0 });
          continue;
        }
        const xp = Number(actor.systemData?.details?.xp?.value) || 0;
        const cr = actor.systemData?.details?.cr ?? '';
        const qty = Number(m.quantity?.value) || 1;
        const lineXp = xp * qty;
        totalXp += lineXp;
        memberInfos.push({ ...m, name: actor.name, cr, xp, totalXp: lineXp, img: actorPortrait(actor) });
      } catch {
        memberInfos.push({ ...m, missing:true, name:'Member removed', xp:0, totalXp:0 });
      }
    }
    // Difficulty vs primary party
    let difficulty = null;
    let difficultyMessage = null;
    let budget = null;
    const primaryId = getSetting('primaryParty','');
    if (!primaryId) {
      difficultyMessage = localizeEncounter('SetPrimaryPartyForDifficulty');
    } else {
      try {
        const party = await fetchPreparedActor(primaryId);
        const pMembers = party?.systemData?.members || [];
        const partyLevels = [];
        let partyHasUnavailableMember = false;
        for(const mid of pMembers){
          try{
            const a=await fetchPreparedActor(mid);
            if(a?.type==='character') partyLevels.push(a.systemData?.details?.level ?? 1);
          }catch{ partyHasUnavailableMember = true; }
        }
        budget = partyHasUnavailableMember ? null : encounterXpBudgetForLevels(partyLevels);
        difficulty = budget
          ? encounterDifficultyForXp(totalXp, budget)
          : null;
        if (!budget) difficultyMessage = localizeEncounter('InvalidPrimaryPartyForDifficulty');
      } catch {
        difficultyMessage = localizeEncounter('SetPrimaryPartyForDifficulty');
      }
    }
    const budgetTitle = budget
      ? localizeEncounter('BudgetTitle')
        .replace('{low}', budget.low)
        .replace('{moderate}', budget.moderate)
        .replace('{high}', budget.high)
      : '';
    return {
      ...context,
      ...this.document,
      name: this.document?.name || '',
      systemData: sd,
      _members: memberInfos,
      _totalXp: totalXp,
      _difficulty: difficulty,
      _difficultyLabel: difficulty ? localizeEncounter(encounterDifficultyLabels[difficulty]) : difficultyMessage,
      _difficultyClass: difficulty === 'Beyond High' ? 'beyond-high' : String(difficulty || '').toLocaleLowerCase(),
      _budget: budget,
      _budgetTitle: budgetTitle,
      _description: sd.description || '',
      _currency: sd.currency || { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 },
      _activeTab: this._activeTab || 'members',
      _isGM: !!window.Loom?.user?.isGM,
    };
  }

  onAction(action, id, target) {
    if (action === 'tab') {
      this._activeTab = id || target?.dataset?.tab || 'members';
      this._applyActiveTab();
      return;
    }
    if (action === 'remove-member') { void this._removeMember(id); return; }
    if (action === 'roll-quantities') { void this._rollQuantities(); return; }
    if (action === 'place-on-stage') { void this._placeOnStage(); return; }
    if (action === 'start-combat') { void this._startCombat(); return; }
    if (typeof super.onAction === 'function') super.onAction(action, id, target);
  }

  async _removeMember(actorId) {
    const sd = this.document.systemData || {};
    const members = (sd.members || []).filter((m)=>m.actorId!==actorId);
    await api.put(`/actors/${this.document.id}`, { systemData: { ...sd, members } });
    await this._reloadDocument();
  }

  async _rollQuantities() {
    const sd = this.document.systemData || {};
    const members = sd.members || [];
    let changed=false;
    const lines=[];
    for(const m of members){
      const formula = String(m.quantity?.formula||'').trim();
      if(!formula) continue;
      const rolled = evaluateDamageFormula(formula);
      const val = Math.max(1, rolled);
      lines.push(`${m.actorId}: ${formula} => ${val}`);
      m.quantity.value = val;
      changed=true;
    }
    if(changed){
      await api.put(`/actors/${this.document.id}`, { systemData: { ...sd, members } });
      for(const line of lines){
        const m=line.match(/^(.*): .* => (\d+)$/);
        const name = m ? m[1] : line;
        const val = m ? Number(m[2]) : 0;
        window.Loom.dispatchRoll({ formula: String(val), mode: 'gmroll', meta:{ label: `${name} quantity: ${val}` } });
      }
      await this._reloadDocument();
    }
  }

  async _placeOnStage() {
    const isGM = !!window.Loom?.user?.isGM;
    if (!isGM) { showToast?.('Only GM can place tokens','warning'); return; }
    const sd = this.document.systemData || {};
    const members = sd.members || [];
    if(!members.length){ showToast?.('No members','warning'); return; }
    const stage = await this._getStageContext();
    if (!stage) { showToast?.('No active stage found — open a stage first','warning'); return; }
    const placed = await this._placeMissingMembers(stage, members);
    showToast?.(placed ? `${placed} creatures placed` : 'Encounter tokens are already on this stage','success');
  }

  async _getStageContext() {
    let stage = null;
    try { stage = await api.get('/stages/active'); } catch (e) { console.warn(e); }
    if (!stage?.id) {
      try {
        const worldId = window.Loom?.world?.id;
        if (!worldId) return null;
        const result = await api.get(`/stages?worldId=${encodeURIComponent(worldId)}`);
        const stages = Array.isArray(result) ? result : result?.entries || [];
        stage = stages.find((entry) => entry.isActive) || stages[0] || null;
      } catch (e) { console.warn(e); }
    }
    if (!stage?.id) return null;
    return {
      ...stage,
      gridSize: Number(stage.gridSize) || 50,
      width: Number(stage.width) || 1000,
      height: Number(stage.height) || 1000,
      padding: Number(stage.padding) || 0,
    };
  }

  async _placeMissingMembers(stage, members) {
    let casts = [];
    try {
      const result = await api.get(`/cast?stageId=${encodeURIComponent(stage.id)}`);
      casts = Array.isArray(result) ? result : result?.entries || [];
    } catch (e) { console.warn(e); }

    const placedByActor = new Map();
    for (const cast of casts) {
      if (!cast.actorId) continue;
      placedByActor.set(cast.actorId, (placedByActor.get(cast.actorId) || 0) + 1);
    }

    // New tokens go in a 5-wide block at the centre of the GM's current view, on free cell centres (like a manual drop).
    const cm = window.Loom?.canvas?.active;
    const grid = cm?.getGridSize?.() || stage.gridSize;
    let anchor = null;
    const rect = cm?.canvasEl?.getBoundingClientRect?.();
    if (rect?.width && cm.toWorldCoordinates) anchor = cm.toWorldCoordinates(rect.width / 2, rect.height / 2);
    if (!anchor) anchor = { x: stage.width / 2 + stage.padding, y: stage.height / 2 + stage.padding };
    const cellKey = (x, y) => `${Math.floor(x / grid)},${Math.floor(y / grid)}`;
    const occupied = new Set(casts.map((cast) => cellKey(Number(cast.x) || 0, Number(cast.y) || 0)));
    const perRow = 5;
    let slot = 0;
    const nextCell = () => {
      for (;;) {
        const rawX = anchor.x + ((slot % perRow) - Math.floor(perRow / 2)) * grid;
        const rawY = anchor.y + Math.floor(slot / perRow) * grid;
        slot++;
        const pos = cm?.snapToCellCenter ? cm.snapToCellCenter(rawX, rawY)
          : { x: Math.floor(rawX / grid) * grid + grid / 2, y: Math.floor(rawY / grid) * grid + grid / 2 };
        const key = cellKey(pos.x, pos.y);
        if (!occupied.has(key)) { occupied.add(key); return pos; }
      }
    };

    let placed = 0;
    for (const member of members) {
      const actorId = member.actorId;
      if (!actorId) continue;
      let actor;
      try { actor = await api.get(`/actors/${actorId}`); } catch { continue; }
      if (!actor || actor.type !== 'npc') continue;

      // Unlinked tokens do not copy the actor's art on the server, so send the token art (or the portrait) here.
      const proto = actor.systemData?.prototypeToken || {};
      const avatarUrl = proto.avatarUrl || actor.avatarUrl || '';
      // Art made in the portrait editor already has its ring baked in; plain art gets the editor's default ring.
      const ring = proto.avatarUrl || proto.ringUrl ? {} : { ringUrl: '/canvas/tokens/ring-01.png' };
      const quantity = Math.max(1, Math.floor(Number(member.quantity?.value) || 1));
      const alreadyPlaced = placedByActor.get(actorId) || 0;
      for (let index = alreadyPlaced; index < quantity; index++) {
        const { x, y } = nextCell();
        const name = quantity > 1 ? `${actor.name} ${index + 1}` : actor.name;
        try {
          const created = await api.post('/cast', { actorId, isLinked: false, stageId: stage.id, x, y, name, kind: 'npc', avatarUrl, ...ring });
          if (created?.id) casts.push(created);
          placed++;
        } catch (e) { console.warn('cast failed', e); }
      }
      placedByActor.set(actorId, Math.max(alreadyPlaced, quantity));
    }
    return placed;
  }

  async _startCombat() {
    if (!window.Loom?.user?.isGM) { showToast?.('Only GM can start combat','warning'); return; }
    const worldId = window.Loom?.world?.id;
    if (!worldId) { showToast?.('No active world found','error'); return; }
    const members = this.document?.systemData?.members || [];
    if (!members.length) { showToast?.('Add at least one creature to the encounter','warning'); return; }

    const stage = await this._getStageContext();
    if (!stage) { showToast?.('No active stage found — open a stage first','warning'); return; }
    await this._placeMissingMembers(stage, members);

    let casts;
    try {
      const result = await api.get(`/cast?stageId=${encodeURIComponent(stage.id)}`);
      casts = Array.isArray(result) ? result : result?.entries || [];
    } catch (e) {
      showToast?.(e?.message || 'Could not load tokens from the active stage','error');
      return;
    }

    const encounterActorIds = new Set(members.map((member) => member.actorId).filter(Boolean));
    const eligibleCasts = await Promise.all(casts.map(async (cast) => {
      if (!cast.actorId) return null;
      if (encounterActorIds.has(cast.actorId)) return cast;
      try {
        const actor = await api.get(`/actors/${cast.actorId}`);
        return actor?.type === 'character' ? cast : null;
      } catch { return null; }
    }));
    const castIds = [...new Set(eligibleCasts.filter(Boolean).map((cast) => cast.id))];
    if (!castIds.length) { showToast?.('No party or encounter tokens found on this stage','warning'); return; }

    try {
      const currentCombat = await api.get(`/combat/${encodeURIComponent(worldId)}`);
      if (currentCombat?.isActive && !window.confirm('A combat is already active. Starting this encounter will replace its turn order. Continue?')) return;
      const configuredFormula = window.Loom?.settings?.get('srd5e', 'initiativeFormula');
      const tieBreakerEnabled = window.Loom?.settings?.get('srd5e', 'initiativeTiebreaker') === true;
      const initiativeFormula = combatInitiativeFormula(configuredFormula, tieBreakerEnabled);
      await api.post(`/combat/${encodeURIComponent(worldId)}/dex-initiative`, { castIds, initiativeFormula });
      showToast?.('Combat started with the encounter and party tokens on this stage','success');
    } catch (e) {
      showToast?.(e?.message || 'Could not start combat','error');
    }
  }

  get title(){ return this.document?.name || 'Encounter'; }
  get documentName(){ return 'actor'; }
  // The engine routes compendium entries through its own route; world actors use /actors.
  get apiRoute() { return this._apiRouteOverride || super.apiRoute || '/actors'; }
  get dataKey(){ return 'systemData'; }
}
