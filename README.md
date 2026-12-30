# Lumina · Diamond Painting

[Open Lumina](https://roel1980.github.io/Diamond-painting/)

In Safari on iPad, use **Share → Add to Home Screen**. Launch the app from that icon. Portrait and landscape are supported.

## Add artwork

- If you already have a pattern, select **Add artwork → Choose image** and choose the .lumina.json file in Files. Lumina opens it as a new artwork, keeping its colors, grid and any saved progress.
- For a new pattern, choose a target of 100 to 50,000 diamonds. The default is 15,000 and the palette setting is fixed at 45 colors. The actual grid size depends on the aspect ratio.
- Tap **Copy full prompt**, attach your photo in an AI chat that can create files, paste the prompt and send it. The prompt includes a sample JSON object and all file requirements. You can read it with **Show full prompt**. Download the resulting file to Files, return to Lumina and tap **Choose image**.
- **Use a photo without AI** creates a pattern locally using Oklab color clustering. For images with very few colors, Lumina uses closely related shades to reach 45. Lumina also accepts older patterns with smaller palettes.

## Paint

Select a symbol and tap a matching circle with Apple Pencil. Each tap places one diamond. The number below a symbol shows how many are left. Completed colors get a gray check and the panel stays in place. Choose your next color manually.

Drag with one finger. Pinch or rotate with two. The target finds a remaining spot. The button between minus and plus fits the artwork on screen. Under **Settings**, enable **Left-handed mode** to put the palette on the right, or leave it off for the left. You can also enable finger placement and toggle highlights, placement sparkles and movement sparkles independently.

## Storage

Lumina saves work in IndexedDB and caches the application for offline use. **My account** lets you sign in with Google and copy local artwork to your account. Signing out returns to the local copies. Use the three dots in the gallery to save a backup. Keep your original photo separately.

Pattern files use version 1 and include a title, dimensions, RGB palette, row-major zero-based cell indices, the placement history in `undo` and the selected index. A new pattern starts with an empty history. The file format is shared between backups and new patterns.

## Development

Serve the project directory with `python3 -m http.server 8080` and open http://localhost:8080. Bump the cache version in sw.js with each release. WebGL 2 renders the facets and reflections, with Canvas 2D as a fallback. DM Sans is licensed under the [OFL](./OFL.txt).

## Google sign-in and sync

1. Register a web app in the [Firebase console](https://console.firebase.google.com/) and use its public configuration in firebase-config.js. Never commit service account credentials.
2. Enable Google in Authentication and add roel1980.github.io to the authorized domains.
3. Create a default Cloud Firestore database and publish [firestore.rules](./firestore.rules). The rules limit access to the matching user ID. Firebase Hosting and Cloud Storage are optional.
4. Publish the static files to GitHub Pages.

The app stores one document per artwork at `lumina/{uid}/works/{workId}`. It batches progress updates and checks for changes when a session starts, the app returns to the foreground or the gallery reopens.

## Firebase bundle

The web client is bundled locally for offline startup. See [Apache License 2.0](./LICENSE-Firebase.txt). To rebuild it, run the following in a temporary build directory and copy the resulting firebase.js into the project.
```sh
npm install @firebase/app@0.13.2 @firebase/auth@1.10.8 @firebase/firestore@4.8.0 esbuild@0.28.2
cat > vendor.js <<'JS'
export {initializeApp} from '@firebase/app';
export {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from '@firebase/auth';
export {getFirestore,collection,doc,getDocs,runTransaction} from '@firebase/firestore/lite';
JS
npx esbuild vendor.js --format=esm --minify --bundle --platform=browser --outfile=firebase.js --legal-comments=eof
```
