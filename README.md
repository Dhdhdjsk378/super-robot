# Prompt Video Studio

A real browser-based prompt-to-video website. It lets users:

- Enter a video prompt
- Choose 9:16 vertical or 16:9 landscape
- Choose a duration from 5 seconds to 5 minutes
- Generate animated prompt-based scenes
- Add prompt-based captions
- Add generated background audio
- Download the finished video as `.mp4` when the browser supports MP4 recording, with `.webm` fallback
- Optionally protect generation with your own Terminal-generated API key

## Important note

This website can create real downloadable animated videos locally in the browser using Canvas + MediaRecorder. The included API key protects your own backend endpoint. It does **not** magically create access to Sora, Runway, Higgsfield, or other private AI video servers. Photorealistic AI video generation requires either your own hosted model or a real provider API.

## Create your own API key in Terminal

Open Terminal inside this folder and run:

```bash
npm run generate:key
```

Or use OpenSSL:

```bash
openssl rand -hex 32
```

Copy the generated key.

## Turn on API key protection

Create your local `.env` file:

```bash
cp .env.example .env
```

Open `.env` and replace the placeholder:

```bash
VIDEO_API_KEY=your_generated_key_here
```

Start the website with the backend:

```bash
npm start
```

Open:

```text
http://localhost:3000
```

When API protection is on, the website will show a **Private API key** box. Paste the same key before generating a video.

## API endpoints

### Check backend config

```bash
curl http://localhost:3000/api/config
```

### Create an authorized video job

```bash
curl -X POST http://localhost:3000/api/create-job \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_KEY_HERE" \
  -d '{"prompt":"A cinematic space app ad","duration":30,"aspect":"9:16","style":"space","fps":30}'
```

The backend validates your key and the video settings. The actual video render still happens in the browser so users can download the result.

## Static GitHub Pages mode

You can still upload only these files to GitHub Pages:

- `index.html`
- `styles.css`
- `app.js`
- `README.md`

In GitHub Pages mode, there is no Node backend, so API key protection is off. The generator still works locally in the browser.

## Backend hosting mode

To use the API key online, host the whole folder on a platform that can run Node.js, then set the environment variable:

```bash
VIDEO_API_KEY=your_generated_key_here
```

Do not put your real key inside public frontend JavaScript.

## Export format

The site now tries to export **MP4 first** because MP4 is the most compatible format for iPhone, QuickTime, Instagram, TikTok, and YouTube.

Browser support depends on the device:

- Safari/iPhone often supports MP4 recording.
- Chrome/Edge/Firefox often export WebM instead.
- If the downloaded file is still `.webm`, open the website in Safari/iPhone or convert it to MP4.

Terminal conversion option:

```bash
ffmpeg -i prompt-video.webm -c:v libx264 -pix_fmt yuv420p -c:a aac prompt-video.mp4
```

After conversion, open or upload the `.mp4` file.
