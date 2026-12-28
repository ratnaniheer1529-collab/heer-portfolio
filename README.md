# Behind the Doors — Heer Ratnani

Portfolio of **Heer Ratnani**, forward deployed designer. Each project sits behind a door on the home page.

## What's inside

| Page | File |
|---|---|
| Home: the doors, my story, workflow, toolkit, contact | `index.html` |
| Warranty Keeper case study | `Project01.html` |
| Warranty Keeper clickable prototype (33 linked screens) | `ProtoWK.html` |
| Hisaabi case study | `Project02.html` |
| Hisaabi clickable prototype | `ProtoHisaabi.html` |
| JobPilot case study (working web app on localhost, with walkthrough video) | `Project03.html` |
| Workflows and toolkit | `WorkflowA.html`, `WorkflowB.html`, `WorkflowC.html`, `Toolkit.html` |
| Contact | `Contact.html` |

Images and videos are in `assets/`. `dc.js` is a small script that runs the interactive parts (the light cord, locked doors, contact form, prototypes and case study steppers).

## View it

The site is plain HTML, CSS and JavaScript, with no build step. To see it on the web, turn on **GitHub Pages** (Settings → Pages → Deploy from branch → `main` / root).

To run it on your own computer, serve the folder rather than double-clicking the files, because the prototypes load their screens with `fetch`:

```
python3 -m http.server
```

Then open http://localhost:8000.

## Contact

- Email: ratnaniheer1529@gmail.com
- LinkedIn: https://www.linkedin.com/in/heer-ratnani-125291378/
