import { PDFDocument, PDFRawStream, PDFName, StandardFonts, getDefaultFontSize } from './lib/pdf-lib.esm.js';
import fontkit from './lib/fontkit.es.js';
import { registerSettings } from "./settings.js";
import { getPdf, getSheetType, getSheetTypeFromActor } from "./sheet-export-api.js";
import { detectImageType } from './lib/image-type-detector.js';
import { asFoundryRoute } from './pdf-utils.js';
import './integrations/heavy-lore.js';
import './integrations/crafting-table.js';

Hooks.once('ready', async function () {
	console.log("---------------GIOPPO--------------")
	console.log(Hooks)
	console.log(Hooks.events)
});

// Store mapping
Hooks.once('init', async function () {
	if (game.version && foundry.utils.isNewerVersion(game.version, "9.230")) {
		game.keybindings.register(SheetExportconfig.ID, "showConfig", {
			name: "Show Config",
			hint: "Show PDF config menu for the character currently open",
			onDown: () => {
				// If the currently opened sheet is an Actor sheet, open the PDF config for the actor
				if (ui.activeWindow instanceof ActorSheet) {
					new SheetExportconfig(ui.activeWindow.object).render(true);
				}
			},
		});
	}
	registerSettings();
});

// Inject editor into the settings menu
Hooks.on("renderSettingsConfig", (app, html) => {
	// Only if GM
	// TODO check if this is control is placed also on the other part
	if (game.user.isGM) {
	}

});

Hooks.on("getActorDirectoryEntryContext", (sidebar, menuItems) => {
	console.log("gioppo")
	console.log(menuItems)
	console.log(sidebar)

	menuItems.push({
		name: game.i18n.localize(`sheet-export.menu.label`),
		icon: '<i class="fas fa-file-pdf"></i>',
		condition: header => {
			console.log("opening header")
			console.log(header)
			const type = "Actor"
			const actor = fromUuidSync(`${type}.${header.data("documentId")}`)
			const isOwner = actor.testUserPermission(game.user, "OWNER");
			return (game.user.isGM || isOwner)
		},
		callback: header => {
			console.log(header)
			const li = header.closest(".directory-item");
			console.log(li)
			console.log(li.data("documentId"))
			console.log(header.data("documentId"))
			const type = "Actor"
			const actor = fromUuidSync(`${type}.${header.data("documentId")}`)
			console.log(actor)
			const sheet = actor.sheet
			console.log(actor.type)
			let mappingVersion = game.settings.get(SheetExportconfig.ID, "mapping-version");
			let mappingRelease = game.settings.get(SheetExportconfig.ID, "mapping-release");
			let sheetType = getSheetTypeFromActor(actor, mappingVersion, mappingRelease);
			if (sheetType) {
				new SheetExportconfig(actor, sheetType, sheet).render(true);
			} else {
				ui.notifications.error("We cannot export the sheet for this entity")
			}
		}
	})
});

// add function and hook for V13 that is different than V12
function addSheetDirectoryContextOptions(sidebar, menuItems) {
	if (sidebar instanceof foundry.applications.sidebar.apps.Compendium) return;
	console.log("gioppo getActorContextOptions")
	console.log(menuItems)
	console.log(sidebar)

	menuItems.push({
		name: game.i18n.localize(`sheet-export.menu.label`),
		icon: '<i class="fas fa-file-pdf"></i>',
		condition: li => {
			console.log(li);
			const actor = game.actors.get(li.dataset.documentId ?? li.dataset.entryId);
			const isOwner = actor.testUserPermission(game.user, "OWNER");
			return (game.user.isGM || isOwner)
		},
		callback: header => {
			console.log(header)

			const li = header.closest(".directory-item");
			const actor = game.actors.get(li.dataset.documentId ?? li.dataset.entryId);
			console.log(actor)
			const sheet = actor.sheet
			console.log(actor.type)
			let mappingVersion = game.settings.get(SheetExportconfig.ID, "mapping-version");
			let mappingRelease = game.settings.get(SheetExportconfig.ID, "mapping-release");
			let sheetType = getSheetTypeFromActor(actor, mappingVersion, mappingRelease);
			if (sheetType) {
				new SheetExportconfig(actor, sheetType, sheet).render(true);
			} else {
				ui.notifications.error("We cannot export the sheet for this entity")
			}

			return;
		},
		group: 'system'
	});

};

Hooks.on('getActorContextOptions', addSheetDirectoryContextOptions);


// Add button to Actor Sheet for opening app
/*
Hooks.on("getActorSheetHeaderButtons", (sheet, buttons) => {
	console.log("check the sheet")
	console.log(sheet)
	console.log(sheet.actor)
	// If this is not a player character sheet, return without adding the button
	// added pc for cypher system
	let mappingVersion = game.settings.get(SheetExportconfig.ID, "mapping-version");
	let mappingRelease = game.settings.get(SheetExportconfig.ID, "mapping-release");
	let sheetType = getSheetType(sheet.actor, mappingVersion, mappingRelease);
	if (sheetType) {
		buttons.unshift({
			label: "Export to PDF",
			class: "export-pdf",
			icon: "fas fa-file-export",
			onclick: () => {
				// Open Config window
				new SheetExportconfig(sheet.actor, sheetType, sheet).render(true);

				// Bring window to top
				Object.values(ui.windows)
					.filter(window => window instanceof SheetExportconfig)[0]
					?.bringToTop();
			},
		});
	}
});
*/
class SheetExportconfig extends FormApplication {
	constructor(actor, sheetType, sheet) {
		super();
		this.sheetType = sheetType;
		console.group("SheetExportconfig");
		console.log(this.sheetType);
		this.actor = actor;
		this.sheet = sheet;
		this.mappingVersion = game.settings.get(SheetExportconfig.ID, "mapping-version");
		this.mappingRelease = game.settings.get(SheetExportconfig.ID, "mapping-release");
		console.log(this.actor);
		console.log(this.mappingVersion);
		console.groupEnd();
		//this.filledPdf = new ArrayBuffer();
		this.filledPdf = [];
		this.currentBuffer = new ArrayBuffer();
	}

	/** The module's ID */
	static ID = "sheet-export";

	/** @override */
	static get defaultOptions() {
		return foundry.utils.mergeObject(super.defaultOptions, {
			template: "modules/sheet-export/templates/module.hbs",
			id: "sheet-export-form",
			height: (window.innerHeight * 7) / 8,
			width: Math.max(window.innerWidth / 3, 600),
			resizable: true,
			title: "Export to PDF",
		});
	}

	/** @override */
	activateListeners() {
		const form = this.form;
		form.querySelector("#sheet-export-upload").addEventListener("change", event => {
			const file = event.target.files[0];
			if (!file || this._exportInProgress) return;
			const reader = new FileReader();
			reader.onload = ev => this.onFileUpload(ev.target.result);
			reader.readAsArrayBuffer(file);
		});

		form.querySelector("#sheet-export-apply").addEventListener("click", event => {
			console.log("apply");
			this.createForm(null);
		});

		form.querySelector("#sheet-export-final").addEventListener("click", event => {
			event.preventDefault();
			this.download(this.currentBuffer);
		});

		form.querySelector("#sheet-export-download")?.addEventListener("click", event => event.preventDefault());
	}

	/** @override */
	close(options) {
		this._exportCancelled = true;
		return super.close(options);
	}

	/** @override */
	getData() {
		const system = game.system.id;
		return {
			download: {
				show: !!game.i18n.translations.pdfsheet?.download[system],
				label: game.i18n.localize(`sheet-export.download.${system}.label`),
				title: game.i18n.localize(`sheet-export.download.${system}.title`),
				url: game.i18n.localize(`sheet-export.download.${system}.url`),
			},
		};
	}

	/** Get values and download PDF */
	download(buffer) {
		if (this._exportInProgress) return;
		//		console.log(buffer);
		for (let index = 0; index < this.filledPdf.length; index++) {
			console.log(this.filledPdf[index]);
			const theFile = this.filledPdf[index];
			const blob = new Blob([theFile.file], { type: "application/pdf" });
			console.log(blob);
			saveAs(blob, theFile.nameDownload);
		}

	}

	/** Manage new PDF upload */
	onFileUpload(buffer) {
		if (this._exportInProgress || !this.rendered) return;
		this.currentBuffer = buffer;
		this.createForm(this.currentBuffer);
	}

	async getMeta(url) {
		const img = new Image();
		img.src = url;
		await img.decode();
		return img
	};

	fitImage2Box(img, box) {
		const ratioImg = img.naturalWidth / img.naturalHeight;
		const ratioBox = box.width / box.height;
		console.log(ratioImg);
		console.log(ratioBox);
		if (ratioBox > ratioImg) {
			console.log("box is a ractangle with greater aspect ratio than than image");
			const height = box.height;
			const ratio = box.height / img.naturalHeight;
			console.log(ratio);
			const width = img.naturalWidth * ratio;
			const x = box.pos_x + (box.width - width) / 2;
			const y = box.pos_y;
			return { width, height, x, y };
		} else {
			console.log("box is a ractangle with lower aspect ratio than image");
			const width = box.width;
			const ratio = box.width / img.naturalWidth;
			console.log(ratio);
			const height = img.naturalHeight * ratio;
			const x = box.pos_x;
			const y = box.pos_y + (box.height - height) / 2;
			return { width, height, x, y };
		}
	}

	async embedImages(pdf, images) {
		for (let i = 0; i < images.length; i++) {
			let img_path = images[i].path;

			// test to get image dimensions from url

			console.log(images[i]);
			console.log(images[i].height / images[i].width)
			// Usage example:
			let coords = null;
			await this.getMeta(asFoundryRoute(img_path)).then(img => {
				console.log("IMG dimensions")
				console.log(img.naturalHeight + ' ' + img.naturalWidth);
				console.log(img.naturalHeight / img.naturalWidth);
				console.log(img);
				coords = this.fitImage2Box(img, images[i]);
				console.log(coords);
			});


			console.log(img_path);
			console.log(images[i]);
			// let img_ext = img_path.split('.').pop();
			//let url = new URL(img_path, window.location.origin);
			const imageType = await detectImageType(asFoundryRoute(img_path));
			console.log(`Detected image type: ${imageType}`);

			//let pathname = url.pathname;
			//let img_ext = pathname.split('.').pop().toLowerCase();
			//console.log(img_ext);
			const arrayBuffer = await fetch(asFoundryRoute(img_path)).then(res => res.arrayBuffer())
			let embedding_image = null;
			switch (imageType) {
				case "png":
					embedding_image = await pdf.embedPng(arrayBuffer)
					break;
				case "jpg":
				case "jpeg":
					embedding_image = await pdf.embedJpg(arrayBuffer)
					break;
				case "webp":
					// Create an OffscreenCanvas and draw the WebP image
					const offscreenCanvas = new OffscreenCanvas(1, 1);
					const offscreenContext = offscreenCanvas.getContext('2d');

					const img = new Image();
					img.src = URL.createObjectURL(new Blob([arrayBuffer], { type: 'image/webp' }));
					await img.decode();
					offscreenCanvas.width = img.width;
					offscreenCanvas.height = img.height;
					offscreenContext.drawImage(img, 0, 0);

					// Convert the canvas to a PNG Blob
					const pngBlob = await offscreenCanvas.convertToBlob({ type: 'image/png' });

					// Read the Blob as an ArrayBuffer
					const pngArrayBuffer = await new Response(pngBlob).arrayBuffer();
					embedding_image = await pdf.embedPng(pngArrayBuffer)
					break;

				default:
					ui.notifications.error(`We cannot manage: ${img_path}; format unsupported`);
					break;
			}
			if (embedding_image != null) {
				const page = pdf.getPage(images[i].page);
				console.log(images[i]);
				// Draw the JPG image in the center of the page
				page.drawImage(embedding_image, {
					x: coords.x,
					y: coords.y,
					width: coords.width,
					height: coords.height,
				})
				/*
								page.drawImage(embedding_image, {
									x: images[i].pos_x,
									y: images[i].pos_y,
									width: images[i].width,
									height: images[i].height,
								})
				*/
			}
		};
	}

	/**
	 * Creates the form for the PDF export.
	 * Fetches the form mapping and PDF template. 
	 * Populates the PDF form fields with data from the actor.
	 */
	async createForm(buffer) {
		const formElement = this.form;
		if (this._exportInProgress || !formElement || !this.rendered) return;
		this._exportInProgress = true;
		this._exportCancelled = false;
		console.log("create form");
		const inputForm = formElement.querySelector("#fieldList");
		const header = formElement.querySelector("#sheet-export-header");
		const downloadButton = formElement.querySelector("#sheet-export-final");
		const controls = formElement.querySelectorAll("#sheet-export-upload, #sheet-export-apply, #sheet-export-download, #sheet-export-final");
		const status = formElement.querySelector(".sheet-export-status");
		const message = status.querySelector(".sheet-export-message");
		const fileLabel = status.querySelector(".sheet-export-file");
		const fieldLabel = status.querySelector(".sheet-export-fields");
		const progress = status.querySelector("progress");
		let fieldErrors = 0;
		let totalProcessed = 0;
		let completed = false;
		let lastYield = performance.now();
		const cancelled = new Error("Export cancelled");
		const setStatus = (key, data = {}) => {
			message.textContent = game.i18n.format(`sheet-export.progress.${key}`, data);
			progress.removeAttribute("value");
		};
		const showFields = (current, total) => {
			progress.max = Math.max(total, 1);
			progress.value = total ? current : 1;
			fieldLabel.textContent = game.i18n.format("sheet-export.progress.fields", {
				current, total, percent: total ? Math.floor(current / total * 100) : 100
			}) + (fieldErrors ? " · " + game.i18n.format("sheet-export.progress.errors", { count: fieldErrors }) : "");
		};
		const checkpoint = async () => {
			if (this._exportCancelled) throw cancelled;
			await new Promise(resolve => setTimeout(resolve, 0));
			lastYield = performance.now();
			if (this._exportCancelled) throw cancelled;
		};
		formElement.style.cursor = "wait";
		controls.forEach(control => control.disabled = true);
		downloadButton.style.display = "none";
		header.style.display = "";
		this.filledPdf = [];
		inputForm.replaceChildren();
		status.hidden = false;
		status.dataset.state = "working";
		fileLabel.textContent = "";
		fieldLabel.textContent = "";
		progress.hidden = false;

		try {
			setStatus("preparing");
			await checkpoint();

			// get the mapping version and release for the game system set in the config
			console.log(this.sheetType);

			// get the mapping for the game system and the version set in the config
			const { default: MappingClass } = await import(foundry.utils.getRoute(`/modules/sheet-export/mappings/${game.system.id}/${this.mappingVersion}/${this.mappingRelease}/${this.sheetType}.js`));
			await checkpoint();
			const mappingClass = new MappingClass(this.actor, this.sheetType, this.sheet);
			await mappingClass.createMappings();
			console.log(mappingClass);
			if (!mappingClass.pdfFiles.length) throw new Error(game.i18n.localize("sheet-export.progress.noPdfs"));


			for (let pfdFileIndex = 0; pfdFileIndex < mappingClass.pdfFiles.length; pfdFileIndex++) {
				const mapping = mappingClass.getFields(pfdFileIndex);
				//console.log(mapping);
				const pdfFile = mappingClass.pdfFiles[pfdFileIndex];
				fileLabel.textContent = game.i18n.format("sheet-export.progress.file", {
					name: pdfFile.name, current: pfdFileIndex + 1, total: mappingClass.pdfFiles.length
				});
				fieldLabel.textContent = "";
				setStatus("loading");
				await checkpoint();
				// get the PDF
				let pdf = null
				if (pfdFileIndex > 0) {
					pdf = await getPdf(pdfFile.pdfUrl);
				} else {
					pdf = await getPdf(pdfFile.pdfUrl, buffer);
				}
				setStatus("preparingPdf");
				await checkpoint();
				pdf.registerFontkit(fontkit);
				console.log(pdf);
				let form = null;
				let fields = null;
				form = pdf.getForm();
				console.log(form);
				fields = form.getFields()
				console.log(fields);
				const actor = this.actor;

				let images = mappingClass.getImages(pfdFileIndex);
				if (images) {
					await this.embedImages(pdf, images);
				}
				await checkpoint();

				const rowPdfTitle = document.createElement("li");

				const pdfTitle = document.createElement("label");
				pdfTitle.innerText = `${pdfFile.name} - ${fields.length} fields`;
				pdfTitle.setAttribute("class", "pdf-title");
				rowPdfTitle.prepend(pdfTitle);

				inputForm.appendChild(rowPdfTitle);
				const fontUtf = game.settings.get("sheet-export", "defaultFontFamily");
				const fonUtfUrl = `/modules/sheet-export/mappings/${fontUtf}`;

				const fontUtfUrl = foundry.utils.getRoute(fonUtfUrl);
				const fontUtfBuffer = await fetch(fontUtfUrl).then(res => res.arrayBuffer());
				const font = await pdf.embedFont(fontUtfBuffer);
				console.log(font, fontUtfUrl);
				setStatus("processing");
				showFields(0, fields.length);
				await checkpoint();
				let lastProgress = performance.now();

				//const font = await pdf.embedFont(StandardFonts.Helvetica);

				for (let i = 0; i < fields.length; i++) {
					const field = fields[i];
					let type = "";
					let name = String(i + 1);
					try {
						type = field.constructor.name.trim();
						name = field.getName().trim();
						//				console.log(`${type}: ${name}`)
						//				console.log(field);
						//	console.log("dafault appearance");
						//		console.log(field.acroField.getDefaultAppearance());
						const fontExp = /\/(?<font>.*?)\s/gm
						var fieldFont = fontExp.exec(field.acroField.getDefaultAppearance())?.groups?.font;
						//				var defApp = field.acroField.getDefaultAppearance().split(" ");
						//				var fieldFont = defApp[0].slice(1);
						//			console.log(fieldFont);
						//			console.log(field.acroField.DA());
						//				var widg = field.acroField.getWidgets()
						//			console.log("widgets");
						//			console.log(widg);
						// Create row
						const row = document.createElement("li");

						// Create label
						const label = document.createElement("label");
						label.innerText = `${name}: `;
						label.htmlFor = name;

						// Insert label
						row.prepend(label);
						inputForm.appendChild(row);
						// Create an input
						let input = null;
						if ((typeof field.isMultiline === 'function') && field.isMultiline()) {
							input = document.createElement("textarea");
						} else {
							input = document.createElement("input");
							input.setAttribute("text-align", "right");
						}
						input.disabled = true;
						input.setAttribute("data-idx", i);
						input.setAttribute("data-key", name);
						input.id = name;

						var fieldMapping = mapping.find(f => f.pdf === name)
						//		console.log(fieldMapping)
						//				functionSet.secm.setCurrentField(field);
						//				functionSet.secm.setCurrentFontsize(getDefaultFontSize(field.acroField));
						switch (type) {
							case "PDFTextField":
								if (field.isMultiline()) {
									input.innerHTML = fieldMapping ? fieldMapping.calculated : "";
								} else {
									input.setAttribute("type", "text");
									input.value = fieldMapping ? fieldMapping.calculated : "";
								}
								field.setText(fieldMapping ? (fieldMapping.calculated ? fieldMapping.calculated.toString() : "") : "");
								field.markAsClean();
								field.updateAppearances(font);
								break;
							case "PDFCheckBox":
								input.setAttribute("type", "checkbox");
								input.checked = fieldMapping ? fieldMapping.calculated : "";
								fieldMapping ? (fieldMapping.calculated ? field.check() : field.uncheck()) : field.uncheck();
								break;
							case "PDFButton":
								console.log("PDFButton");
								break;
							case "PDFRadioGroup":
								input.setAttribute("type", "text");
								input.value = fieldMapping ? fieldMapping.calculated : "";
								if (fieldMapping && fieldMapping.calculated) {
									try {
										field.select(String(fieldMapping.calculated));
									} catch (e) {
										fieldErrors++;
										console.warn(`Sheet Export | radio "${name}": ${e.message}`);
									}
								}
								break;

							default:
								//				console.log("nothing in switch");
								break;
						}
						row.appendChild(input); // Add to DOM
					} catch (error) {
						fieldErrors++;
						console.error(`Error processing field ${name} of type ${type}:`, error);
					}
					totalProcessed++;
					const now = performance.now();
					if (i === fields.length - 1 || now - lastProgress >= 100) {
						showFields(i + 1, fields.length);
						lastProgress = now;
					}
					if (now - lastYield >= 12) await checkpoint();
				}
				setStatus("finalizing");
				await checkpoint();
				form.updateFieldAppearances(font);
				// TODO HERE the code to add pages
				console.log(pdf);
				console.log("Before adding:", pdf.getPageCount());
				await mappingClass.addCardPages(pdf);
				console.log("After adding:", pdf.getPageCount());
				for (let i = 0; i < pdf.getPageCount(); i++) {
					const size = pdf.getPage(i).getSize();
					console.log(`Page ${i}: ${size.width}x${size.height}`);
				}
				// TODO this has to be an array
				// TODO can flatten here if needed ... will have to add a settings at the moment commented out
				// form.flatten();
				console.log(pdfFile);
				setStatus("saving");
				await checkpoint();
				const bytes = await pdf.save({ updateFieldAppearances: true });
				await checkpoint();
				this.filledPdf.push({ file: bytes, name: pdfFile.name, nameDownload: this.actor.name + ".pdf" });

			}
			setStatus(fieldErrors ? "readyWarnings" : "ready", {
				files: this.filledPdf.length, fields: totalProcessed, errors: fieldErrors
			});
			status.dataset.state = fieldErrors ? "warning" : "ready";
			progress.max = 1;
			progress.value = 1;
			if (fieldErrors) ui.notifications.warn(message.textContent);
			header.style.display = "none";
			downloadButton.style.display = "block";
			completed = true;
		} catch (error) {
			this.filledPdf = [];
			if (!this._exportCancelled) {
				setStatus("failed", { error: error.message });
				status.dataset.state = "error";
				progress.hidden = true;
				console.error("Sheet Export | export failed", error);
				ui.notifications.error(message.textContent);
			}
		} finally {
			controls.forEach(control => control.disabled = false);
			downloadButton.disabled = !completed;
			formElement.style.cursor = "default";
			this._exportInProgress = false;
		}

	}
}
