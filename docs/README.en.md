# Riichi Vision

[Live demo](https://938650100-cmyk.github.io/riichi-vision/) · [中文](../README.md) · [Evaluation notes in Chinese](evaluation.md)

An offline browser demo for Japanese mahjong hand review and single-tile classification. Open **index.html** after extracting the repository. No server or API key is needed. The interface is in Chinese.

![Hand review](preview.png)

- Try the first example. Discarding the red dragon leaves a wait on 3 and 6 of bamboo. Add visible tiles to the opposite player's river to reduce the unseen count.
- Toggle the riichi checkbox in the second example to compare defense with tile efficiency. The third example illustrates seven pairs.
- Use the image picker to classify a tightly cropped upright tile. This is a standalone classifier. It does not populate the hand automatically.

The browser runs a two-layer CNN using exported PyTorch weights. A separate rule engine evaluates hand distance, scoring, visible tiles and defensive heuristics. The top four initial candidates share 24 seeded draws of up to three turns each. Neither the ranking nor the model scores measure game win probability.

Run `node tests/run.cjs` from the root. The Android capture service, signing material, game screenshots and private labels are excluded. The project owner defined requirements, labeled samples, tested the prototype and documented failure cases. AI coding tools assisted with implementation, training and tests.
