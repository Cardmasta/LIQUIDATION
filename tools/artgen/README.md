# Card art generator
Builds the 64x48 pixel art in `art/` from the descriptions in `make_art.py` (`ART` table: scene, outfit, hair, eyes, props...).
Requires Python 3 + Pillow. From the `liquidation` folder:

    python3 tools/artgen/make_art.py art

Edit a card's entry in `ART` (e.g. change `hair='fedora'` or `bg='casino'`) and rerun, or simply replace `art/<ID>.png` with hand-made art.
