# Portfolio

Eight apps and two websites to try in the browser: **[maxb612.github.io/portfolio](https://maxb612.github.io/portfolio/)**

The screens and code are those of the real apps. **All the data is fake**, except the match in Highlights.

| App | What it does |
| --- | --- |
| MyMoney | Turns a budget spreadsheet into a dashboard |
| MyYear | Tells the story of a life logged hour by hour |
| Delegation | Shows live which AI is working and on what |
| RuckLab | Tags a rugby match from the keyboard and computes the stats |
| XV Vision | Gets a story and key moments out of a match video |
| Third-Half | Groups rugby news by story |
| MyMusic | Turns Spotify listening into rankings and cards to share, with a back room where the stats play techno |
| Highlights | Plays the moments XV Vision found in a real match, from the official World Rugby video on YouTube |
| Trente ans | A birthday invitation shaped like a house: notes, photo memories, candles, a quiz, a mini-game, a cherry hunt and a hidden chest |
| Websites | A roofer’s site and a beekeeper’s site, each in two versions |

RuckLab, XV Vision, Third-Half and Highlights are parts of one app, Ovalyse, and share the Rugby folder (`rugby/`). Trente ans is in the Websites folder (`sites/`). The portfolio, MyMoney, MyYear, Highlights, Trente ans and the websites are in English and French. The other apps are in French.

The businesses in `sites/` do not exist: names, logos, addresses, contacts and places are made up.

## How the demos work

The site is static and needs no build. In each folder of `demos/`, a `demo.js` file replaces the app's server and supplies the fake data. Nothing is sent anywhere, and what you type stays in the page. The rugby match in RuckLab and XV Vision is an animated diagram. No match footage is stored in this repository: Highlights embeds the YouTube player.

To open it on a computer, run `python3 -m http.server` and go to http://localhost:8000. That small server cannot seek in the match video, but the online site can.
