import { PDFDocument, rgb } from '../lib/pdf-lib.esm.js';
import fontkit from '../lib/fontkit.es.js';
import { asFoundryRoute, wrapPdfText } from '../pdf-utils.js';
import { PDFLayout } from '../pdf-layout.js';

const color = hex => rgb(...hex.match(/../g).map(c => parseInt(c, 16) / 255));
const paper = color('fdfaf2'), ink = color('132e43'), teal = color('18585d');
const gold = color('a37336'), rule = color('d2c3a9'), muted = color('465f66');
const width = 595.28, height = 841.89, left = 43, right = width - left, middle = width / 2;
const span = right - left;

async function loadFonts(pdf, recipe, t) {
	pdf.registerFontkit(fontkit);
	const load = async (path, subset = false) => {
		const response = await fetch(asFoundryRoute('modules/sheet-export/' + path));
		if (!response.ok) throw new Error(t('font'));
		const font = await pdf.embedFont(await response.arrayBuffer(), { subset });
		const codes = new Set(font.getCharacterSet());
		return { font, supports: text => Array.from(text).every(c => /\s/.test(c) || codes.has(c.codePointAt(0))) };
	};
	const [body, bold, display, italic] = await Promise.all([
		load('fonts/lato/Lato_400Regular.ttf', true),
		load('fonts/lato/Lato_700Bold.ttf', true),
		load('fonts/cormorant-garamond/CormorantGaramond_700Bold.ttf'),
		load('fonts/cormorant-garamond/CormorantGaramond_400Regular_Italic.ttf')
	]);
	const { img, ...printable } = recipe;
	const fallback = body.supports(JSON.stringify(printable)) ? null :
		await load('mappings/' + game.settings.get('sheet-export', 'defaultFontFamily'), true);
	return (text, face, size, color = ink) => {
		const family = [{ body, bold, display, italic }[face], body, fallback].find(f => f?.supports(text));
		if (!family) throw new Error(t('font'));
		return { font: family.font, size, color };
	};
}

// Decode the Item icon in the browser so SVG, WebP and raster icons share the same circular crop.
async function drawIcon(pdf, layout, src, top) {
	const x = right - 43, y = height - top - 42;
	layout.page.drawCircle({ x, y, size: 42, borderColor: gold, borderWidth: 0.8 });
	const image = new Image();
	image.crossOrigin = 'anonymous';
	image.src = asFoundryRoute(src);
	try {
		await image.decode();
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = 320;
		const ctx = canvas.getContext('2d');
		ctx.beginPath();
		ctx.arc(160, 160, 160, 0, Math.PI * 2);
		ctx.clip();
		ctx.fillStyle = '#e7eeea';
		ctx.fillRect(0, 0, 320, 320);
		const k = 320 / Math.min(image.naturalWidth, image.naturalHeight);
		const w = image.naturalWidth * k, h = image.naturalHeight * k;
		ctx.drawImage(image, (320 - w) / 2, (320 - h) / 2, w, h);
		const icon = await pdf.embedPng(canvas.toDataURL('image/png'));
		layout.page.drawImage(icon, { x: x - 39, y: y - 39, width: 78, height: 78 });
	} catch (error) {
		console.warn('sheet-export | Recipe icon unavailable', error);
		star(layout, x, top + 42, 23);
	}
}

function star(layout, x, y, radius) {
	layout.page.drawSvgPath('M0 -10 L2 -2 L7 0 L2 2 L0 10 L-2 2 L-7 0 L-2 -2 Z',
		{ x, y: height - y, scale: radius / 10, color: gold });
}

export async function renderRecipe(r, t) {
	const pdf = await PDFDocument.create();
	pdf.setTitle(r.name);
	pdf.setCreator('Sheet Export');
	const style = await loadFonts(pdf, r, t);
	const cell = (text, x, width, face = 'body', size = 11, color = ink, align = 0) =>
		({ text, x, width, ...style(text, face, size, color), align });
	const label = (l, text, x, y, align = 0, size = 9, color = muted) =>
		l.drawText(text, x, y, style(text, 'bold', size, color), align);

	function decorate(l, number) {
		l.drawBox(0, 0, width, height, paper);
		for (const x of [23, width - 23]) l.drawLine(x, 29, x, height - 29, gold);
		for (const y of [23, height - 23]) {
			l.drawLine(29, y, width - 29, y, gold);
			for (const x of [23, width - 23]) star(l, x, y, 6);
		}
		l.drawLine(left, 786, middle - 11, 786, gold);
		l.drawLine(middle + 11, 786, right, 786, gold);
		star(l, middle, 786, 6);
		label(l, t('book').toUpperCase(), left, 803, 0, 8);
		label(l, String(number), middle, 803, 0.5, 8);
		label(l, t('base').toUpperCase(), right, 803, 1, 8);
		if (number > 1) {
			label(l, t('recipe').toUpperCase(), left, 52, 0, 9, teal);
			l.drawLine(left, 62, right, 62, gold);
			l.y = 75;
		}
	}
	const l = new PDFLayout(pdf, { width, height, top: 43, bottom: 69, decorate });
	const category = t('recipe').toUpperCase() + '    /    ' + r.category.toUpperCase();
	l.drawRow([cell(category, left, 360, 'bold', 9, teal),
		cell(r.rarity.toUpperCase(), right - 135, 135, 'bold', 9, teal, 1)], { lineHeight: 14 });
	l.drawLine(left, l.y + 7, right, l.y + 7, gold);
	l.y += 18;
	const headerTop = l.y;
	const headerPage = l.page;
	const headerWidth = r.img ? span - 106 : span;
	if (r.img) await drawIcon(pdf, l, r.img, l.y);
	l.drawParagraph(r.name, left, headerWidth, style(r.name, 'display', 38), 43);
	if (r.description) {
		l.y += 2;
		l.drawParagraph(r.description, left, headerWidth, style(r.description, 'italic', 15), 18);
	}
	if (headerPage === l.page && r.img) l.y = Math.max(l.y, headerTop + 84);
	l.y += 15;

	const quantityName = entry => entry.quantity + ' × ' + entry.name;
	l.drawRow([
		cell(r.results.map(quantityName).join('\n'), left + 15, 239, 'display', 19),
		cell(r.time, 324, 94, 'display', 19),
		cell(r.cost, 443, 99, 'display', 19)
	], {
		lineHeight: 22, padding: 18,
		background(y, h) {
			l.drawBox(left, y, span, h, color('e7eeea'));
			for (const x of [309, 428]) l.drawLine(x, y + 10, x, y + h - 10, color('abc0b8'));
			for (const [key, x] of [['result', left + 15], ['time', 324], ['cost', 443]]) {
				label(l, t(key).toUpperCase(), x, y + 15, 0, 8.5, teal);
			}
		}
	});

	function heading(key, hint = '', firstHeight = 34) {
		const text = t(key), tail = hint.toUpperCase();
		const title = style(text, 'display', 22, teal);
		const start = left + title.font.widthOfTextAtSize(text, 22) + 12;
		const end = right - (tail ? style(tail, 'bold', 9).font.widthOfTextAtSize(tail, 9) + 12 : 0);
		l.ensureSpace(40 + Math.min(firstHeight, 640) + (end <= start ? 15 : 0));
		l.y += 32;
		l.drawText(text, left, l.y, title);
		if (end > start) l.drawLine(start, l.y - 6, end, l.y - 6, rule);
		if (tail) {
			if (end <= start) l.y += 15;
			label(l, tail, right, l.y - 2, 1);
		}
		l.y += 8;
	}

	function table(rows, key, hint) {
		const title = () => heading(key, hint);
		const firstLines = rows[0]?.map(c => wrapPdfText(c.text, c.width, c.font, c.size).length);
		heading(key, hint, firstLines ? Math.max(...firstLines) * 15 + 10 : 74);
		for (const row of rows) {
			l.drawRow(row, { lineHeight: 15, padding: 5, onContinue: title, keepTogether: row !== rows[0] });
			l.drawLine(left, l.y, right, l.y, rule);
		}
	}
	table(r.methods.map(m => [
		cell(m.name, left, 96, 'bold'), cell(m.tool, 145, 125, 'body', 10.6),
		cell(m.proficiency, 277, 136, 'body', 10, muted),
		cell(m.ability, 419, 58, 'bold', 10.5, teal), cell(m.dc, 484, 68, 'bold', 11, teal, 1)
	]), 'methods', r.methods.length > 1 ? t('choose') : '');

	const consumed = e => t(e.consumed ? 'consumed' : 'reusable');
	const fixed = r.ingredients.filter(e => e.type === 'required');
	const optional = r.ingredients.filter(e => e.type === 'optional');
	if (fixed.length || optional.length || r.groups.length) {
		table(fixed.map(e => [
			cell(e.quantity + ' ×', left, 44, 'bold', 11, teal),
			cell(e.name, left + 49, 317),
			cell(consumed(e), right - 135, 135, e.consumed ? 'body' : 'bold', 10, e.consumed ? muted : teal, 1)
		]), 'ingredients', t('batch'));
	}

	const extras = r.groups.map(group => ({
		title: t('group'),
		text: [group.name, t('quantity', { n: group.quantity }), consumed(group)].filter(Boolean).join(' · ')
			+ '\n' + group.options.join(' / ')
	}));
	if (optional.length) {
		const limit = r.optionalLimit === 1 ? t('one') :
			r.optionalLimit ? t('limit', { n: r.optionalLimit }) : t('unlimited');
		const same = optional.every(e => e.consumed === optional[0].consumed);
		const detail = same ? limit + ' · ' + consumed(optional[0]) : limit;
		const items = optional.map(e => same ? quantityName(e) : quantityName(e) + ' (' + consumed(e) + ')');
		extras.push({ title: t('optional'), text: detail + '\n' + items.join(' / ') });
	}
	for (let i = 0; i < extras.length; i += 2) {
		const pair = extras.slice(i, i + 2);
		const w = pair.length === 2 ? span / 2 - 14 : span;
		l.y += 9;
		l.drawRow(pair.map((e, j) => cell(e.text, j ? middle + 14 : left, w, 'body', 10.7)), {
			lineHeight: 16, padding: 16, keepTogether: fixed.length > 0 || i > 0,
			background(y, h) {
				if (pair.length === 2) l.drawLine(middle, y, middle, y + h - 10, rule);
				pair.forEach((e, j) => label(l, e.title, j ? middle + 14 : left, y + 10, 0, 11.5, teal));
			}
		});
	}

	if (r.notes) {
		heading('preparation');
		l.drawParagraph(r.notes, left, span, style(r.notes, 'body', 11.5), 16);
	}
	if (r.failure) {
		l.y += 21;
		l.drawRow([cell(r.failure, left + 15, span - 30, 'body', 11.5)], {
			lineHeight: 16, padding: 20,
			background(y, h) {
				const red = color('843c32');
				l.drawBox(left, y, span, h, color('f4e7df'));
				l.drawBox(left, y, 2.4, h, red);
				label(l, t('failure').toUpperCase(), left + 15, y + 15, 0, 9, red);
			}
		});
	}
	if (l.remaining >= 88) {
		heading('notes');
		while (l.remaining >= 23) {
			l.y += 23;
			l.drawLine(left, l.y, right, l.y, rule);
		}
	}
	return pdf.save();
}
