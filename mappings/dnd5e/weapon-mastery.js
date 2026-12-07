export async function getItemCardDescription(item) {
    const description = item.system.description?.value || "";
    if (item.type !== 'weapon' || item.actor?.type !== 'character' || !item.system.masteryOptions?.length) return description;

    const hasClassMastery = item.actor.items.some(feature => {
        if (!['class', 'subclass'].includes(feature.type) && !(feature.type === 'feat' && feature.system.type?.value === 'class')) return false;
        const source = ['class', 'subclass'].includes(feature.type) ? feature : feature.system.advancementRootItem;
        const classItem = source?.type === 'subclass' ? source.class : source;
        return classItem?.type === 'class' && feature.system.advancement?.some(advancement =>
            advancement.type === 'Trait' && advancement.configuration.mode === 'mastery'
            && advancement.level <= feature.system.advancementLevel);
    });
    if (!hasClassMastery) return description;

    const mastery = CONFIG.DND5E.weaponMasteries[item.system.mastery];
    let page;
    if (mastery?.reference) {
        try {
            page = await fromUuid(mastery.reference);
        } catch (error) {
            console.warn("sheet-export | Could not load weapon mastery", mastery.reference, error);
        }
    }

    const heading = game.i18n.localize('DND5E.WEAPON.Mastery.Label');
    const name = game.i18n.localize(mastery?.label ?? item.system.mastery);
    return `${description}<p></p><p><strong>${heading}: ${name}</strong></p>${page?.text?.content || ""}`;
}
