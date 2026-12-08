# OCR benchmark (photo → task)

Synthetic phone photos of Russian geometry textbook pages are run through the same pipeline as the
«Разбор» tab: photoPart preprocessing (reproduced with sharp), Tesseract.js 5.1.1 `rus+eng`, then
`ocrLines`/`pickTask` from `js/ocr.js` and `parseTask`/`buildTask` from `js/parse.js`.

## Setup (once)

    cd tests/ocr-bench
    npm install                      # tesseract.js 5.1.1 + sharp (node_modules is gitignored)
    python gen.py 25 7               # dev set → out/   (Pillow + numpy, Windows fonts)
    python gen.py 25 99 out/holdout  # holdout set with another seed

The first run downloads `rus`/`eng` traineddata into this folder (gitignored).

## Run

    node tests/ocr-bench/run.js            # dev set: table + summary
    node tests/ocr-bench/run.js -v         # also pass 1 / pass 2 / final text vs truth for failures
    sh tests/ocr-bench/bench.sh            # dev + holdout
    node tests/ocr-bench/dump.js p03       # lines, columns, blocks and scores for one photo (from the cache)

Tesseract answers are cached in `out/cache` (keyed by image bytes, crop and options), so changes to
`js/ocr.js` re-run in seconds. Options: `--workers N`, `--only p03,p07`, `--dir out/holdout`,
`--ocr file` (another ocr.js, e.g. `out/ocr.orig.js`), `--parse file` (a frozen parse.js copy),
defaults match app.js (Sauvola thresholding, `--pass2 both` = `secondReading`); experiments: `--pass2 app|repick|conf|both`,
`--set "thresholding_method=2"`, `--max1/--max2` (maxSide of pass 1/2), `--target` (photoPart's 1800),
`--prep app|plain|sharp`, `--psm2 6`, `--langs`.

## What the photos have

Pages in Times/Georgia/Bookman/Cambria, italic Latin vertex letters with small lowered index 1 (or plain
`A1`), bold task numbers, 1–4 tasks (two-column problem-book pages with more), theory paragraphs,
headings, figures with letters, footnotes under a rule, page numbers; a strip of the facing page,
curl and gutter shadow near the spine, rotation ±4°, keystone, uneven light and shadows, wood/cloth/desk
background, blur, noise, JPEG 55–92. Two pages per set have no section task (the right answer is
«не нашёл»). `out/truth.json` has every block's text and box; section tasks carry the expected
`parseTask` result.

## Measures

- **pick**: the frame covers ≥60 % of the true section task and no other block (or, with no section
  task, `found` is false);
- **acc**: character accuracy of the final text vs the true task text;
- **e2e**: `parseTask` gives the right solid, labels and points and `buildTask` solves it
  (`~~` = same construction, but a point got another name, e.g. Q read as O).

## PaddleOCR (paddle/)

The same photos through PaddleOCR (PP-OCRv5 mobile det + eslav mobile rec, ONNX, Apache-2.0, from
huggingface.co/PaddlePaddle) with onnxruntime-node; the engine and the constrained decoder are the browser's
own `js/ocr-paddle.js`, the lines go into the same `ocrLines`/`pickTask`/`secondReading`, the measures are
run.js's (`report`).

    # models (once, ~13 MB; paddle/models is gitignored)
    for r in PP-OCRv5_mobile_det_onnx eslav_PP-OCRv5_mobile_rec_onnx; do mkdir -p paddle/models/$r
      for f in inference.onnx inference.yml; do curl -sL -o paddle/models/$r/$f https://huggingface.co/PaddlePaddle/$r/resolve/main/$f; done; done
    node paddle/run-paddle.js --decode constrained            # dev; --dir out/holdout; -v as in run.js
    node paddle/time-web.js p03.jpg [--threads 4]             # speed with onnxruntime-web (wasm, as a browser)

Readings are cached in `out/cache-paddle` (boxes + the useful part of the CTC probabilities), so decoders
re-run in seconds. Options: `--decode plain|constrained`, `--pass2 both|none|reuse`, `--det1/--det2` (side
of the detection image, 1600), `--sq1/--sq2` (squeeze recognition strips), `--rec eslav|cyrillic`,
`--prep raw|app`, `--idx`/`--boost` (constrained decoder), `--par N`.
