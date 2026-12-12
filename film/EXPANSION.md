# Expansion Round film

The 44-second portrait cut uses the site's type and colors, the original sound generator, recorded decisions and four real console screenshots. The screenshots and rendered movie stay local. For a new cut, use console captures from your own workspace. Check that no account details appear.

1. Under `film/public/capture/graphs`, place the graph list and three completed run panels at 5120 by 2576 pixels. The filenames in order are `01-overview.jpg`, `02-paywall.jpg`, `03-mandate.jpg` and `04-second-read.jpg`. Check the crop coordinates in `src/Expansion.tsx` and update the results copy if the input data changes.
2. Install FFmpeg. In the film folder run `npm ci`, then `npm run audio`. The Remotion config points at Chrome on macOS. The font loader uses the same families as the site.
3. Render and prepare for streaming with the commands below.

```sh
npx remotion render Expansion out/countersign-expansion.mp4 --crf=17 --concurrency=4
ffmpeg -i out/countersign-expansion.mp4 -c:v copy -af 'volume=9dB,afade=t=out:st=42.7:d=1.25' -c:a aac -b:a 160k -ar 48000 -movflags +faststart out/Countersign-Expansion-final.mp4
```

The opening shows P2b and P2a from the 66 recorded checks. Console captures illustrate separate graph runs. The ID change uses D1b from the independent 24-case study. The web verifier repeats the signature check in the browser.
