import { wrapPdfText } from './pdf-utils.js';

/** Vertical layout in PDF points. Positions are measured from the top left. */
export class PDFLayout {
	constructor(pdf, { width, height, top, bottom, decorate }) {
		this.pdf = pdf;
		this.width = width;
		this.height = height;
		this.top = top;
		this.end = height - bottom;
		this.decorate = decorate;
		this.addPage();
	}

	addPage() {
		this.page = this.pdf.addPage([this.width, this.height]);
		this.y = this.top;
		this.decorate?.(this, this.pdf.getPageCount());
	}

	get remaining() {
		return this.end - this.y;
	}

	ensureSpace(height) {
		if (height > this.remaining && this.y > this.top) this.addPage();
	}

	drawText(text, x, baseline, { font, size, color }, align = 0) {
		if (!text) return;
		this.page.drawText(text, {
			x: x - align * font.widthOfTextAtSize(text, size),
			y: this.height - baseline, font, size, color
		});
	}

	drawLine(x, y, x2, y2, color, thickness = 0.65) {
		this.page.drawLine({
			start: { x, y: this.height - y }, end: { x: x2, y: this.height - y2 },
			color, thickness
		});
	}

	drawBox(x, y, width, height, color) {
		this.page.drawRectangle({ x, y: this.height - y - height, width, height, color });
	}

	// Keep ordinary rows together. Split oversized rows across as many pages as needed.
	drawRow(cells, { lineHeight, padding = 0, background, onContinue, keepTogether = true } = {}) {
		const lines = cells.map(({ text, width, font, size }) => wrapPdfText(text, width, font, size));
		const count = Math.max(...lines.map(column => column.length));
		const height = count * lineHeight + 2 * padding;
		if (keepTogether && height > this.remaining && height <= this.end - this.top && this.y > this.top) {
			this.addPage();
			onContinue?.();
		}
		for (let start = 0; start < count;) {
			if (this.remaining < lineHeight + 2 * padding) {
				this.addPage();
				onContinue?.();
			}
			const n = Math.min(count - start, Math.floor((this.remaining - 2 * padding) / lineHeight));
			if (n < 1) throw new RangeError('PDF row cannot fit on a page');
			const block = n * lineHeight + 2 * padding;
			background?.(this.y, block);
			cells.forEach((cell, index) => {
				const align = cell.align ?? 0;
				const x = cell.x + cell.width * align;
				for (let i = 0; i < n; i++) {
					const y = this.y + padding + i * lineHeight + (lineHeight + cell.size * 0.7) / 2;
					this.drawText(lines[index][start + i], x, y, cell, align);
				}
			});
			this.y += block;
			start += n;
		}
	}

	drawParagraph(text, x, width, style, lineHeight) {
		this.drawRow([{ text, x, width, ...style }], { lineHeight, keepTogether: false });
	}
}
