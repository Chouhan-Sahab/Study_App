# Study Platform — Local Development

A local-first online study video platform. Admins can upload and manage lectures; students can sign in, browse subjects, watch lectures, resume playback, and track learning.

## What is included

- React + Vite + TypeScript frontend
- Express + TypeScript API
- SQLite database managed by Prisma (no separate database server required)
- Admin and student authentication
- Admin dashboard, video library, uploads, taxonomy management, student management and analytics
- Public, private, unlisted and draft video visibility with server-side access checks
- Chunked video upload, thumbnails, subtitles (`.srt` / `.vtt`), additional quality variants and study materials
- Video playback controls, speed selector, available quality selector, captions, seeking, fullscreen, picture-in-picture where supported
- Watch progress, resume playback, favourites, history, bookmarks, notes and lecture quizzes
- Responsive layout and light/dark theme

## Requirements

- Windows 10/11, macOS or Linux
- Node.js 20 or newer (Node.js 22 LTS recommended)
- npm (included with Node.js)

FFmpeg is optional. It is not required for basic uploads/playback; it is only useful for generating a tiny demo video or future transcoding workflows.

## First-time setup (Windows — easiest)

1. Extract the entire `Study_App` folder from the ZIP to a normal writable folder, for example `C:\Study_App`. Do not run it from inside the ZIP preview.
2. Install Node.js 20+ from https://nodejs.org/ if it is not installed.
3. Double-click `setup-study-app.bat` and wait for it to finish. It creates `backend\.env`, installs dependencies, generates Prisma Client, creates the SQLite database and seeds demo accounts.
4. Double-click `start-study-app.bat`.
5. Open **http://localhost:5173** in your browser.

Keep the terminal window open while using the website. To stop the servers, press `Ctrl+C` in that window.

## Setup from terminal

Open PowerShell or a terminal in the extracted project folder:

```powershell
# Create local environment file (run only if it does not already exist)
Copy-Item .env.example backend/.env

npm run setup
npm run dev
```

If `backend/.env` already exists, do not overwrite it; keep your current settings. `npm run setup` installs dependencies, generates Prisma Client, synchronizes the local schema, and seeds demo data.

## Local URLs and demo accounts

- Website: http://localhost:5173
- API health check: http://localhost:4000/api/health
- Admin: `admin@study.local` / `Admin123!`
- Student: `student@study.local` / `Student123!`

These demo passwords are for local development only. Change them before exposing any deployment to the internet. The localhost URLs work on your own computer; they are not public internet links.

If the demo accounts were changed or removed, run `npm run db:seed` to seed them again. The seed script uses the values in `backend/.env`.

## Upload and watch a lecture

1. Sign in using the admin credentials.
2. Open the admin **Upload** page.
3. Enter a title, select a subject and visibility, choose a video file, and save/publish it.
4. Optionally attach a thumbnail, `.srt`/`.vtt` captions, additional quality variants, or study materials from the video edit page.
5. Sign out and sign in as the demo student.
6. Open Home or Subjects and play the published public lecture.
7. Test seeking, playback speed, captions, refresh/resume, bookmarks, notes and completion tracking.

### Video quality note

The quality selector only lists variants that actually exist. Uploading one MP4 does not magically create 720p or 1080p versions. To offer multiple resolutions, upload separately encoded variants. Automatic HLS transcoding is not implemented in this local MVP.

### Visibility behavior

| Mode | Listed in student library | Direct watch access |
|---|---|---|
| Public + published | Yes | Allowed according to platform access rules |
| Unlisted + published | No | Requires a signed-in student with the link |
| Private + published | No | Admin or explicitly authorized students |
| Draft | No | Admin only |

The backend checks visibility for metadata and media endpoints; hiding a link in the UI alone is not used as access control.

## Useful commands

```bash
npm run dev          # Start frontend and API
npm run dev:frontend # Frontend only
npm run dev:backend  # API only
npm run build        # Build backend and frontend for production
npm run test         # Backend API tests
npm run db:generate  # Regenerate Prisma Client
npm run db:migrate   # Synchronize local SQLite schema
npm run db:seed      # Seed demo accounts and sample curriculum
```

## Troubleshooting

- **`node` or `npm` is not recognized:** Install Node.js 20+ and reopen the terminal.
- **Port 5173 or 4000 is already in use:** Close the other process or change `PORT` in `backend/.env` and update the frontend proxy/configuration if you change the API port.
- **Prisma/database errors:** Ensure `backend/.env` exists, then run `npm run db:generate`, `npm run db:migrate`, and `npm run db:seed` from the project root.
- **Upload fails:** Check the maximum file size in `backend/.env` (`MAX_VIDEO_MB`) and ensure the disk has enough free space.
- **No subtitle button/track:** Attach a valid `.srt` or `.vtt` subtitle file to that video.
- **Only one quality appears:** Upload additional encoded variants; the player intentionally does not show unavailable resolutions.
- **Private video not visible to a student:** This is expected unless the admin grants that student access.

## Architecture and production notes

- Media files are stored under `backend/storage/`, outside the frontend's public directory. The API supports authorized range requests for seeking.
- SQLite and local disk storage are intended for development and small local use. For a public production deployment, use PostgreSQL, object storage (such as S3-compatible storage), HTTPS, a strong unique `JWT_SECRET`, backups, and preferably a CDN.
- Password-reset token display is development-oriented and no email delivery service is configured.
- Quiz data/API functionality exists, but a full polished quiz authoring and student quiz experience may need further refinement.
- The code is provided as a runnable project package, but deployment-scale behavior and every browser/device combination must be tested in the target environment before production use.

## Video upload troubleshooting (updated)

The admin video editor now has a prominent **+** button and a **Select file from computer** button. Either opens your system file picker. You can also drag a video into the dashed upload area. The selected filename and size appear before upload, and the progress bar updates as each chunk finishes.

The upload flow sends the video in 1 MB chunks, retries an individual failed chunk up to three times, and verifies that the full expected file size reached the server before finalizing it. If an upload fails, keep the lecture details on the page and use the retry button; the draft ID is retained so retries do not create duplicate draft lectures. If the connection remains interrupted, select the file again and retry.

Supported extensions: `.mp4`, `.webm`, `.ogg`, `.mov`, and `.mkv`. The configured maximum size is 2048 MB (`MAX_VIDEO_MB` in `backend/.env`). Videos are stored locally under `backend/storage/videos` by default. Keep the terminal window running while uploading and do not close the browser tab until the upload completes.

If upload still fails:
1. Confirm the API is reachable at `http://localhost:4000/api/health`.
2. Sign in with an administrator account before opening `/admin/upload`.
3. Check that there is enough free disk space and that the selected file is not empty.
4. Read the error shown under the upload progress bar and the backend terminal output.
5. If a file is over the configured size limit, increase `MAX_VIDEO_MB` in `backend/.env` and restart the app.
