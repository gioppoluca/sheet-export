import { PDFDocument } from '../lib/pdf-lib.esm.js';

const SUPPORTED_KINDS = new Set(['book', 'notebook', 'scroll', 'letter']);
let exportInProgress = false;

function canExportJournal(journal) {
	const book = journal?.getFlag('heavy-lore', 'book');
	return SUPPORTED_KINDS.has(book?.kind)
		&& journal.testUserPermission(game.user, 'OBSERVER');
}

async function exportBook(journal) {
	if (!canExportJournal(journal)) return;
	if (exportInProgress) {
		ui.notifications.warn(game.i18n.localize('sheet-export.heavyLore.busy'));
		return;
	}

	exportInProgress = true;
	let progress;
	try {
		const api = game.modules.get('heavy-lore').api;
		const pages = api.pages(journal.id).map(page => page.number);
		if (!pages.length) {
			ui.notifications.warn(game.i18n.localize('sheet-export.heavyLore.noPages'));
			return;
		}
		const { kind } = journal.getFlag('heavy-lore', 'book');
		if (kind === 'book' || kind === 'notebook') pages.unshift('cover');

		progress = ui.notifications.info(game.i18n.format('sheet-export.heavyLore.exporting', {
			name: journal.name, current: 0, total: pages.length
		}), { progress: true });
		const pdf = await PDFDocument.create();
		pdf.setTitle(journal.name);
		pdf.setCreator('Sheet Export');

		for (let i = 0; i < pages.length; i++) {
			const canvas = pages[i] === 'cover'
				? await api.renderCover(journal.id, { ...api.pageSize(journal.id), face: 'front' })
				: await api.renderPage(journal.id, pages[i]);
			try {
				const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
				if (!blob) throw new Error(game.i18n.localize('sheet-export.heavyLore.imageFailed'));
				const image = await pdf.embedPng(await blob.arrayBuffer());
				// Convert canvas pixels to PDF points at 96 dpi without changing the aspect ratio.
				const width = canvas.width * 72 / 96;
				const height = canvas.height * 72 / 96;
				const page = pdf.addPage([width, height]);
				page.drawImage(image, { x: 0, y: 0, width, height });
				await image.embed();
			} finally {
				canvas.width = 0;
				canvas.height = 0;
			}
			progress.update({
				pct: (i + 1) / (pages.length + 1),
				message: game.i18n.format('sheet-export.heavyLore.exporting', {
					name: journal.name, current: i + 1, total: pages.length
				})
			});
			await new Promise(resolve => setTimeout(resolve, 0));
		}

		const bytes = await pdf.save();
		const filename = journal.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || 'Heavy Lore';
		saveAs(new Blob([bytes], { type: 'application/pdf' }), `${filename}.pdf`);
		progress.update({
			pct: 1,
			message: game.i18n.format('sheet-export.heavyLore.complete', { name: journal.name })
		});
	} catch (error) {
		progress?.remove();
		console.error('sheet-export | Heavy Lore PDF export failed', error);
		ui.notifications.error(game.i18n.format('sheet-export.heavyLore.failed', { error: error.message }));
	} finally {
		exportInProgress = false;
	}
}

Hooks.once('init', () => {
	if (!game.modules.get('heavy-lore')?.active) return;

	Hooks.on('getJournalEntryContextOptions', (sidebar, menuItems) => {
		if (sidebar.collection !== game.journal) return;

		menuItems.push({
			label: game.i18n.localize('sheet-export.heavyLore.exportPdf'),
			icon: '<i class="fas fa-file-pdf"></i>',
			visible: li => {
				const journal = game.journal.get(li.dataset.documentId ?? li.dataset.entryId);
				return canExportJournal(journal);
			},
			onClick: (event, li) => {
				const journal = game.journal.get(li.dataset.documentId ?? li.dataset.entryId);
				return exportBook(journal);
			},
			group: 'system'
		});
	});
});
