// D&D5e 6.x data and labels shared by the current PDF mappings.
export function formatMovement(actor) {
    const movement = actor.system.attributes.movement;
    const config = game.dnd5e.config;
    const units = game.i18n.localize(config.movementUnits[movement.units]?.abbreviation || movement.units);
    const lines = Object.entries(movement.speeds)
        .filter(([type, value]) => config.movementTypes[type] && value > 0)
        .map(([type, value]) => {
            let label = game.i18n.localize(config.movementTypes[type].label);
            if (type === 'fly' && movement.hover) {
                label = game.i18n.format('DND5E.MOVEMENT.HoverSpeed', { speed: label });
            }
            return `${label}: ${value} ${units}`;
        });
    if (movement.special) lines.push(movement.special);
    return lines.join('\n') || `0 ${units}`;
}

export function formatSenses(actor) {
    const senses = actor.system.attributes.senses;
    const config = game.dnd5e.config;
    const units = game.i18n.localize(config.movementUnits[senses.units]?.abbreviation || senses.units);
    const lines = Object.entries(senses.ranges)
        .filter(([type, value]) => config.senses[type] && value > 0)
        .map(([type, value]) => `${game.i18n.localize(config.senses[type].label)}: ${value} ${units}`);
    if (senses.special) lines.push(senses.special);
    return lines.join('\n');
}

export function formatTrait(actor, trait) {
    const api = game.dnd5e.documents.Trait;
    const data = foundry.utils.getProperty(actor, api.actorKeyPath(trait));
    const keys = trait === 'tool'
        ? Object.keys(data).filter(key => data[key].value > 0)
        : Array.from(data.value);
    const labels = keys.map(key => game.i18n.localize(api.keyLabel(key, { trait })));
    if (trait !== 'tool') labels.push(...data.custom.split(';').map(value => value.trim()).filter(Boolean));
    return labels.join(', ');
}

export function formatProficiencies(actor) {
    return ['weapon', 'armor', 'tool', 'languages'].map(trait => {
        const text = formatTrait(actor, trait);
        return text ? `${game.dnd5e.documents.Trait.traitLabel(trait, 2)}: ${text}` : '';
    }).filter(Boolean).join('\n');
}
