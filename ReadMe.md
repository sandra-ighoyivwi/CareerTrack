# CareerTrack

CareerTrack is a simple and responsive web application for tracking job,
internship, scholarship and fellowship applications.

This project was developed for the MLH Global Hack Week: Open Source
challenge using GitHub Copilot as a coding assistant.

## Features

- Add, edit and delete opportunities.
- Track application deadlines and statuses.
- Search opportunities by title or organisation.
- Filter opportunities by type and status.
- View application statistics on a dashboard.
- Track upcoming deadlines within seven days.
- Access application websites directly.
- Automatically normalise website addresses.
- Save opportunities using browser LocalStorage.
- Responsive desktop, tablet and mobile interface with opportunity notes and
  pagination.
- Install CareerTrack as a standalone app and use it offline after the first
  successful online visit.

## Technologies Used

- HTML5
- CSS3
- Vanilla JavaScript
- LocalStorage
- Git and GitHub
- GitHub Copilot

## Getting Started

1. Clone or download this repository.
2. Open the project in Visual Studio Code.
3. Use Live Server or another local web server to open the app. Service workers
   require HTTPS or localhost, so opening `index.html` directly will not enable
   installation or offline support.

No dependencies or backend installation are required.

## Install CareerTrack

Visit the production site over HTTPS:
[https://sandra-ighoyivwi.github.io/CareerTrack/](https://sandra-ighoyivwi.github.io/CareerTrack/).
Use the **Install app** button to accept your browser's native install prompt
when available. When the app is installed or an install prompt is unavailable,
the header provides a **Your Opportunities** shortcut instead.

- **iPhone or iPad:** Open the site in Safari, tap **Share**, choose **Add to
  Home Screen**, then confirm.
- **Android:** In a supported browser, use the install prompt or choose
  **Install app** / **Add to Home screen** from the browser menu.
- **Desktop:** In a supported browser, use the install prompt or the install
  control in the address bar or browser menu.

After the site has loaded successfully online and its service worker has
installed, CareerTrack's app files are available offline. Open the installed
app (or revisit it in the same browser) to view and manage saved opportunities.
Opportunities remain in that browser's LocalStorage; installation and app
updates do not clear them or sync them between devices.

The service worker caches the application shell, not application data. To
ensure future app updates are picked up, increment the cache version in
`service-worker.js` when changing the cached app files.

## GitHub Copilot

GitHub Copilot was used to assist with HTML structure, CSS styling,
JavaScript functionality and implementation guidance.

The generated code was reviewed, tested and refined during development.

## Limitations

Application data is stored locally in the user's browser.
Data is not automatically synchronised across devices.

## Author

Sandra Ighoyivwi

GitHub: https://github.com/sandra-ighoyivwi/CareerTrack.git
