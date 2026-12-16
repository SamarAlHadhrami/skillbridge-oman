# Prompt log notes (3 moments where the AI output needed a fix)

1. **Seed not saved on first load.** The AI saved data only after a change, so a fresh load left localStorage empty and a test reading it crashed. Fixed by calling `persist()` once at boot.
2. **Arabic numbers displayed backwards.** The AI put "0 / 2" and "38% -> 63%" straight into Arabic text, and the right-to-left layout flipped them ("2 / 0"). Found by looking at the Arabic screenshots; fixed by wrapping numbers and formulas in `<bdi dir="ltr">` and using a left-pointing arrow in Arabic sentences.
3. **Arabic keyword search found nothing.** `matchesFilter` first searched only English text and the listing's Arabic title, because listing skills have no Arabic field. Fixed by passing an `arLabel` lookup from the dictionaries, with a test for skill, sector, location and type.
4. **Grid cards stretched past a phone screen.** After adding the math drawer, the AI's layout let one wide table push a card to 460px on a 390px phone. The layout test caught it; fixed with `minmax(0, 1fr)` grid columns so the table scrolls inside its own box.
