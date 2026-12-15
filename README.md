# Ekaterina Melnikova

[Visit the portfolio](https://kerse.github.io/melnikova-portfolio/)

A static product design portfolio with four case studies and an about page. HTML, CSS and JavaScript are served directly from the root of the main branch on GitHub Pages. No build or account credentials are required.

## Local preview

Run `python -m http.server 8000` from this folder and open [localhost](http://localhost:8000).

## Files

- Each HTML file is a complete page. The project cards in `index.html` and the next-project links connect the case studies.
- `assets/site.css` defines the responsive layout. The home page uses a monochrome studio portrait regenerated from the original photograph with ImageGen. The original color photograph is on the about page.
- `assets/site.js` supports four levels of image zoom, swipeable phone galleries, keyboard navigation and muted project previews. Visible demos run once and pause off screen. Tap a demo or use Space or Enter to pause, resume or replay. Reduced motion and data saver preferences disable automatic playback.
- `assets/images` and `assets/videos` contain the portfolio artwork, demonstration clips and stills from those clips. The videos have no audio track.
- The display variants in `assets/display` keep the original artwork in `assets/images` available for zoom. Inline previews appear while the larger images load. Only nearby video posters and MP4 headers are warmed.
- Manrope and Newsreader are hosted locally with their SIL Open Font Licenses in `assets/fonts`.

The portfolio content and artwork are presented for review. Product names and marks belong to their respective owners.
