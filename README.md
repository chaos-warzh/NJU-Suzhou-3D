# Nanjing University Suzhou Campus in 3D

An explorable 3D campus for the browser, built with three.js. Walk, cycle or fly a drone, follow three starting quests, activate teleport points and take photos. Interface in Chinese and English.

Unofficial project, not affiliated with Nanjing University.

## Publish on GitHub Pages

1. Put every file in this folder at the top level of a repository.
2. Open **Settings > Pages**. Under **Source**, choose **Deploy from a branch**.
3. Choose the branch `main` and the folder `/ (root)`, then **Save**.

The site needs no build step on GitHub: `app.js` is already built.

## Change the code

Edit the source modules, not `app.js`. Then run:

```
npm install
npm run build
```

Commit the new `app.js` and `index.html` together with your changes.

To run it locally, start a web server in this folder, for example `npx serve` or `python3 -m http.server`. Opening `index.html` directly from disk does not work.

| File | Contents |
| --- | --- |
| `main.js` | Game loop, camera, controls, settings, photo mode |
| `quests.js` | The three quests, their people and props |
| `map.js`, `nav.js` | Campus map, teleport points, route guidance |
| `core.js`, `data.js` | Campus plan data and shared functions |
| `terrain.js`, `buildings.js`, `places.js`, `nature.js`, `sky.js` | The world |
| `people.js`, `student.js` | Students, traffic, animation |
| `i18n.js` | Chinese and English text |

## Credits

See `CREDITS.txt`. Keep that file in the repository: the licence of the student models requires its notice.
