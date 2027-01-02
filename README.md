# Lumina · Diamond Painting

[Open Lumina](https://roel1980.github.io/Diamond-painting/)

In Safari on iPad, use **Share → Add to Home Screen**. Launch the app from that icon. Portrait and landscape are supported.

## Add artwork

1. Set **Diamond count** from 0 to 50,000 (default 15,000). The slider moves in steps of 1,000. Type a precise target in the number field. Only gallery thumbnails are cropped to squares. The grid follows the photo’s aspect ratio, so the final total can differ slightly. Zero uses the available image resolution up to the limit.
2. Set **Number of colors** from 0 to 64 (default 64). Zero lets Lumina use up to 64 colors without adding shades to simple images. A specific count uses nearby shades if necessary, with at most one color per cell.
3. Tap **Choose image** and use Photo Library, Camera or Files on iPad. Lumina creates the pattern on your device. Check the preview and title, then tap **Start painting**.

Use **Settings → Open backup** for an existing .lumina.json file. Its grid, palette and progress are preserved.

## Paint

Select a symbol and tap a matching circle with Apple Pencil. Each tap places one diamond. The number below a symbol shows how many are left. Completed colors get a gray check and the panel stays in place. Press a letter or number on your Magic Keyboard to select the matching color. The up and down arrows move through the palette, including symbols, and scroll the selection into view. They skip completed colors in Easy mode.

Drag with one finger. Pinch or rotate with two. In Easy mode the target finds a remaining spot. The button between minus and plus fits the artwork on screen. Under **Settings**, enable **Left-handed mode** to put the palette and zoom controls on the right and the target on the left. Turn it off to mirror the bottom controls and palette. You can also enable finger placement and toggle highlights, placement sparkles and movement sparkles independently.

**Hardcore mode** is the default. All colors remain available. Place a diamond on any empty symbol. Counts, checkmarks, highlighting and the target are hidden. Double-tap a placed diamond to restore its original symbol. The tap that placed it does not count toward the double-tap. **Undo** removes the most recent remaining diamond, including after reopening the painting. Replacing a diamond puts it last in the replay. A full board unlocks Replay regardless of the colors used. Switching modes retains your work and restores your previous highlight preference.

**Easy mode** in Settings restricts placement to matching colors. Remaining counts, completion checks and the target appear in this mode. Placed diamonds stay in place. Turn Easy mode off to return to Hardcore.

**Square diamonds** switches between round stones and edge-to-edge square stones with a square center and twelve facets. It also updates the empty cells, palette and Replay. Both switches are saved on this device. Neither changes the pattern, placement history or saved colors.

Hold the space bar on your Magic Keyboard to move the canvas with Apple Pencil. You can lift the Pencil and drag again while holding the space bar. Release it to resume placing diamonds with individual taps. An optional iPad host can also enable panning with Apple Pencil Pro squeeze.

## Finish and replay

Placing the last diamond launches a short fireworks display. Mute it under **Settings → Firework sounds**. Reduced motion uses a still celebration.

**Replay** appears on the canvas and the gallery card only for completed paintings. It draws the saved placement order over 30 seconds. Pause, resume, replay again or close without changing your work.

## Storage

Lumina saves work in IndexedDB and caches the application for offline use. **My account** lets you sign in with Google and copy local artwork to your account. Signing out returns to the local copies. Use the three dots in the gallery to save a backup. Keep your original photo separately.

Pattern files use version 1 and include a title, dimensions, RGB palette, row-major zero-based cell indices, the placement history in `undo` and the selected index. Optional `ink` stores the actual palette index per cell for custom placements, leaving the original pattern intact. A new pattern starts with an empty history. The file format is shared between backups and new patterns.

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
