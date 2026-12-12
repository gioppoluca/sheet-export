# Sheet Export

![](https://img.shields.io/badge/Foundry-v12-informational) ![](https://img.shields.io/badge/Foundry-v13-informational) ![](https://img.shields.io/badge/Foundry-v14-informational)
![Latest Release Download Count](https://img.shields.io/github/downloads/gioppoluca/sheet-export/latest/module.zip)
![Total Download Count](https://img.shields.io/github/downloads/gioppoluca/sheet-export/total?color=d1b124&label=Total%20Download)
![Forge Installs](https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fsheet-export&colorB=4aa94a)

[Sheet Export](https://foundryvtt.com/packages/sheet-export) turns a Foundry VTT character or NPC into a printable PDF. It fills in a sheet for your game system using the values saved on the actor. Depending on the layout, the PDF can include a portrait, equipment details and spell cards.

With Heavy Lore or Crafting Table enabled, you can also print handouts for your players. Right-click the entry in the world sidebar to get started.

| What you want to print | Where to right-click | Choose | Who can export |
| --- | --- | --- | --- |
| [Character or NPC sheet](#export-a-character-or-npc) | **Actors** → actor | **Sheet Export** | GM or actor owner |
| [Book, notebook, scroll or letter](#heavy-lore) | **Journals** → journal entry | **Export Heavy Lore to PDF** | Anyone with **Observer** access or higher |
| [Crafting recipe](#crafting-table-5e) | **Items** → saved recipe | **Export recipe to PDF** | GM only |

**First time here?** Install **Sheet Export** under **Add-on Modules** in Foundry Setup. Open your world and enable it in **Manage Modules**.

## Export a character or NPC

1. In the **Actors** directory, right-click your character and choose **Sheet Export**.
2. Click **Apply** to fill in the supplied PDF. Leave the window open while Sheet Export processes the fields and adds any extra pages.
3. When the export is ready, click the **printer icon** to download the PDF. Open the downloaded file to print it.

The field list in the export window is read-only. To correct a value, edit the actor in Foundry and run the export again.

<details>
<summary>Show the actor menu and export window</summary>

![Sheet Export in the actor’s right-click menu](img/menu.png)

![Export window with Apply and the option to supply a PDF](img/export.png)

![Completed export with the printer button ready](img/export-applyed.png)

</details>

## Optional integrations

Enable the module you use alongside Sheet Export in **Manage Modules**. Both integrations download a PDF directly from the sidebar. No character sheet mapping is required.

### Heavy Lore

[Heavy Lore on Foundry VTT](https://foundryvtt.com/packages/heavy-lore) · Heavy Lore 3 · Foundry VTT 14 · Any game system

To print a letter for the party, open **Journals**, right-click the Heavy Lore entry and choose **Export Heavy Lore to PDF**. For a book or notebook, right-click the entry that contains the pages. A progress notification shows which page is being prepared.

Sheet Export puts **all pages in one PDF**, in reading order. Each page is an image of the page rendered by Heavy Lore, so the paper, lettering, illustrations and handwritten marks keep their positions. The text cannot be selected or searched. If you only need one page, select its page number in your PDF viewer’s print dialog.

The command appears for **books, notebooks, scrolls and letters** if you have at least **Observer** access to the journal. You won’t see it on ordinary Foundry journals or on other Heavy Lore objects such as phones and tablets.

### Crafting Table 5e

[Crafting Table 5e on Foundry VTT](https://foundryvtt.com/packages/crafting-table-5e) · Foundry VTT 13–14 · D&D 5e 5.0 or later

1. As GM, finish and save the recipe in Crafting Table.
2. Open the world’s **Items** directory. If you keep the recipe in a compendium, import it into the world first.
3. Right-click the **recipe** and choose **Export recipe to PDF**. For a healing potion, the command appears on the recipe. It won’t appear on the potion in a character’s inventory.

[Open an example PDF — Moonwater Ink](examples/moonwater-ink.pdf)

The A4 handout shows what one batch produces, how long it takes, what it costs and which checks the player can choose from. It lists the tools, proficiency requirements and DC for each method. Ingredients are marked as consumed or reusable.

A **required mix** gives the total needed across the listed ingredients. In the example, three measures of indigo work just as well as two of indigo and one of oak gall. **Optional ingredients** have a separate limit. The limit counts different ingredient types, so two violet petals count as one choice.

The PDF shows the recipe’s **base DC, time and cost**. If your GM has set world modifiers, the numbers at the crafting bench may differ. Long recipes continue onto additional pages, and the text is selectable.

**Before sharing**, check the description, player notes and failure text. Players can read all three in the PDF. GM notes, hidden sections, macro details and disabled ingredient groups are omitted.

The headings follow Foundry’s language setting. English, Italian and Polish are included. Names and descriptions you write stay in the language you used.

## Choose a character sheet layout

A *mapping* tells Sheet Export which PDF to use and where each value belongs. The GM chooses one for the whole world under **Configure Settings → Sheet Export → Mappings version-release**. Save the change and reload when prompted.

For D&D 5e, choose **standard-latest** for the usual character sheet or **extended-latest** for equipment and spell pages, including weapon mastery descriptions where applicable. For Daggerheart, choose **oldgus-latest** to use Old Gus’ sheet.

![Sheet Export settings and layout selector](img/settings.png)

### Supported sheets

The choices in the settings depend on your game system and the mappings installed with your release. Most systems have a character sheet only.

| Game system | Sheets and layouts |
| --- | --- |
| Dungeons & Dragons 5e | 2014 and 2024 characters, standard and extended. Custom NPC sheet. Brazilian Portuguese character sheet (`BR`). |
| Daggerheart | Standard and Old Gus’ character sheets |
| Dragonbane | Character sheets in English and Swedish |
| Pathfinder 1e | Character sheet |
| Pathfinder 2e | Remastered character sheet |
| Call of Cthulhu 7e | Investigator sheet |
| Starfinder 1e | Character sheet |
| Shadowdark | Character sheet |
| Savage Worlds Adventure Edition | Character sheet |
| World of Darkness 5e | Vampire and Werewolf sheets |
| Black Flag / Tales of the Valiant | Character sheet |
| Cosmere RPG | Character sheet |
| Shadowrun 6th Edition | Character sheet, partial support |
| Forbidden Lands | Draft character sheet |
| Level Up: Advanced 5th Edition | Draft character sheet |

### Use your own PDF

To use your own copy of a fillable sheet, choose **Override mapping's PDF** in the export window and select the file. Selecting it starts the export. Clicking **Apply** switches back to the supplied PDF.

The replacement must have the **same internal form field names** as the selected mapping. Two sheets can look identical and still use different field names. A scan or a flattened PDF has no fields to fill.

## Troubleshooting

| What happened | What to check |
| --- | --- |
| The export command is missing | Check the directory and permissions in the table above. For a recipe, save it in Crafting Table and resolve any validation errors. |
| Foundry says it cannot export this actor | Check the selected mapping. A layout that supports player characters may have no NPC sheet. |
| The PDF has blank fields | Try **Apply** with the supplied PDF. If that works, check the field names in your replacement. If the export reports field errors, look for the affected field in the browser console. |
| Some characters are missing or appear as squares | Ask the GM to select a **Default PDF font** that covers the script you use, then export again. Heavy Lore renders its own lettering. |

## Help and contributions

[Report a problem](https://github.com/gioppoluca/sheet-export/issues) or [join the Discord](https://discord.gg/FgKtjFRn3e). Include your Foundry, game system and Sheet Export versions. For a sheet, include the mapping and actor type. For a handout, include the other module’s version and the kind of entry you tried to export.

<details>
<summary>Adding a new character sheet mapping</summary>

In **Configure Settings → Sheet Export**, choose **Generate mapping**, then **Generate mapping for PC from PDF** and select a fillable PDF. The download, `new_mapping.js`, lists the form fields. Replace the placeholder values with the corresponding actor data and set the PDF path.

![Generating a starter mapping from a fillable PDF](img/edit-mapping.png)

For example, these lines inside `createMappings()` fill a field called `CharacterName` and place a portrait on the first PDF page.

```js
this.setCalculated("CharacterName", this.actor.name);
this.setImage(this.actor.img, 0, 40, 500, 120, 200);
```

Page numbers in the mapping start at zero. The last four numbers specify the box’s lower-left corner, width and height in PDF points. The portrait keeps its proportions. For text that spans several fields, use `setGlobalValue(key, text)` and `getGlobalValue(key, start, end)` to take successive portions.

Use an [existing mapping](mappings/) for your system as a guide. Most character mappings use `player.js` and NPC mappings use `npc.js`. If you want to contribute or maintain a sheet, open an issue with the mapping and a link to the source PDF.

</details>

Sheet Export builds on Arcanist’s PDF Export. Thanks to [bushvin](https://github.com/bushvin) for the original Pathfinder 2e work, [boxfriend](https://github.com/boxfriend) for Cosmere RPG, johndoe1972 for Forbidden Lands and lizzard77 for Daggerheart.

[Changelog](CHANGELOG.md)

## Support
If you want to support this work
<a href="https://www.buymeacoffee.com/lucagioppo" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height: 60px !important;width: 217px !important;" ></a>