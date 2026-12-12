import { renderRecipe } from './crafting-table-layout.js';

const MODULE = 'crafting-table';
let exporting = false;

function t(key, data) {
	const path = 'sheet-export.craftingTable.' + key;
	return data ? game.i18n.format(path, data) : game.i18n.localize(path);
}

// Test the stored flag before normalization, which sets isRecipe even for an empty object.
function getRecipe(li) {
	const row = li?.dataset ?? li?.[0]?.dataset;
	const item = game.items.get(row?.documentId ?? row?.entryId);
	const api = game.modules.get(MODULE)?.api;
	const flag = item?.getFlag(MODULE, 'recipe');
	if (!game.user.isGM || !flag?.isRecipe || !api?.recipe?.validate
		|| !api.rules?.getActiveRecipeIngredients || !api.rules.getActiveIngredientChoiceGroups) return;
	const prefixes = ['Recipe:', 'Receptura:', game.i18n.localize('CRAFTINGTABLE.RecipePrefix')];
	const prefix = prefixes.find(value => item.name.toLowerCase().startsWith(value.toLowerCase()));
	const name = item.name.slice(prefix?.length ?? 0).trim();
	try {
		if (api.recipe.validate(flag, { itemName: name }).length) return;
	} catch (error) {
		console.warn('sheet-export | Invalid Crafting Table recipe', item.id, error);
		return;
	}
	return { item, name, flag, api };
}

// Keep player-facing text only. Never enrich or evaluate inline rolls and macros.
function plainText(value) {
	const template = document.createElement('template');
	template.innerHTML = value ?? '';
	const root = template.content;
	root.querySelectorAll('.secret, [hidden], script, style').forEach(node => node.remove());
	root.querySelectorAll('p, div, li, br, h1, h2, h3, tr').forEach(node => node.after('\n'));
	return root.textContent.replace(/@\w+\[[^\]]+\](?:\{([^}]*)\})?/g, '$1')
		.replace(/\[\[.*?\]\]/gs, '').replace(/\r\n?/g, '\n').trim().normalize();
}

async function entryName({ name, uuid }) {
	if (name?.trim()) return name.trim();
	const item = uuid && await foundry.utils.fromUuid(uuid);
	if (!item?.name) throw new Error(t('missing'));
	return item.name;
}

function categoryLabel(id) {
	const key = id === 'magic-items' ? 'MagicItems' : id[0].toUpperCase() + id.slice(1);
	if (['Alchemy', 'Smithing', 'Cooking', 'Poisons', 'Ammunition', 'MagicItems', 'Other'].includes(key)) return t(key);
	try {
		const categories = JSON.parse(game.settings.get(MODULE, 'customCategories') || '[]');
		return categories.find(category => category.id === id)?.label || id;
	} catch {
		return id;
	}
}

async function printableRecipe({ item, name, flag, api }) {
	const r = api.recipe.normalize(flag);
	const { time, cost } = r.requirements;
	const number = new Intl.NumberFormat(game.i18n.lang, { maximumFractionDigits: 10 });
	const unit = time.value === 1 ? time.unit.replace(/s$/, '') : time.unit;
	const failure = plainText(r.outcomes.failure.flavorText);
	const entries = list => Promise.all(list.map(async entry => ({
		name: await entryName(entry), quantity: number.format(entry.quantity),
		consumed: entry.consumed, type: entry.type
	})));
	const methods = await Promise.all(r.craftingMethods.map(async (method, index) => {
		const { toolName, toolUuid, toolKey, ability, dc } = method;
		const hasTool = toolName || toolUuid || toolKey;
		const uuid = toolUuid || CONFIG.DND5E.tools?.[toolKey]?.id;
		const abbreviation = CONFIG.DND5E.abilities?.[ability]?.abbreviation;
		return {
			name: method.name || t('method', { n: index + 1 }),
			tool: hasTool ? await entryName({ name: toolName, uuid }) : t('noTool'),
			proficiency: hasTool ? t(method.proficiencyRequired ? 'required' : 'optionalProficiency') : '',
			ability: abbreviation ? game.i18n.localize(abbreviation) : t(ability),
			dc: t('dc', { n: number.format(dc) })
		};
	}));
	const groups = await Promise.all(api.rules.getActiveIngredientChoiceGroups(r).map(async group => ({
		name: group.name, quantity: number.format(group.quantity), consumed: group.consumed,
		options: await Promise.all(group.options.map(entryName))
	})));
	return {
		name, img: item.img, category: categoryLabel(r.category),
		rarity: t(r.rarity[0].toUpperCase() + r.rarity.slice(1)),
		description: plainText(r.description), notes: plainText(r.notes.player),
		failure: ['You lose the ingredients.', 'Tracisz składniki.'].includes(failure) ? t('defaultFailure') : failure,
		time: number.format(time.value) + ' ' + t(unit),
		cost: number.format(cost.value) + ' ' + t(cost.denomination),
		methods, groups, optionalLimit: r.optionalIngredientLimit,
		ingredients: await entries(api.rules.getActiveRecipeIngredients(r)),
		results: await entries(r.results)
	};
}

async function exportRecipe(li) {
	if (exporting) return ui.notifications.warn(t('busy'));
	exporting = true;
	try {
		const recipe = getRecipe(li);
		if (!recipe) return ui.notifications.warn(t('invalid'));
		const bytes = await renderRecipe(await printableRecipe(recipe), t);
		const filename = recipe.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
		saveAs(new Blob([bytes], { type: 'application/pdf' }), filename + '.pdf');
	} catch (error) {
		console.error('sheet-export | Crafting Table PDF export failed', error);
		ui.notifications.error(t('failed', { error: error.message }));
	} finally {
		exporting = false;
	}
}

Hooks.once('init', () => {
	if (!game.modules.get(MODULE)?.active || game.release.generation < 13) return;

	Hooks.on('getItemContextOptions', (sidebar, menuItems) => {
		if (sidebar.collection !== game.items || !game.user.isGM) return;
		const label = t('exportPdf');
		const visible = li => Boolean(getRecipe(li));
		menuItems.push({
			group: 'system', icon: '<i class="fas fa-file-pdf"></i>',
			...(game.release.generation >= 14
				? { label, visible, onClick: (event, li) => exportRecipe(li) }
				: { name: label, condition: visible, callback: exportRecipe })
		});
	});
});
