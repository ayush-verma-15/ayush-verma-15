# How the workspace updates

The README is ordinary GitHub Markdown with linked SVGs. GitHub never needs to run JavaScript in the page. The four rooms, avatar, icons, terminal and orbits are hand-authored SVG shapes. Motion is decorative and stays off when reduced motion is requested. The visible scene reflects the last successful run. GitHub scheduling and image caching can delay a change.

## Run locally

Use Node.js 22 or newer. There are no dependencies to install.

- `npm test` runs the built-in test suite.
- `npm run banner` selects a room using the current time in India.
- `npm run update` refreshes all snapshots. GraphQL requires a GitHub token in the process environment. Without it the city stays unchanged and the script reports failure. No token belongs in a file or commit.

Update public fields in `data/` and the matching human-written sections in README together. The JSON examples are static. The only automatically edited README region is between the two activity markers.

## Motion

Some browsers report reduced motion inside an embedded SVG even when the page allows motion. Each picture selects the same file with the #play fragment when the page allows animation. The SVG root then matches :target. The plain fallback respects reduced motion. Test both settings on the profile page.

## Clock

India uses UTC + 05:30 year-round. Subtract five hours and thirty minutes from the local boundary to get the workflow schedule.

| IST | UTC | Room |
| --- | --- | --- |
| 06:00 | 00:30 | [Morning](assets/banners/morning.svg) |
| 12:00 | 06:30 | [Afternoon](assets/banners/afternoon.svg) |
| 18:00 | 12:30 | [Evening](assets/banners/evening.svg) |
| 21:00 | 15:30 | [Night](assets/banners/night.svg) |

## City

The GitHub GraphQL contribution calendar supplies per-day counts. A public event feed is incomplete and cannot reconstruct those counts. The script adds each week's counts, keeps the newest 32 weeks and draws one building per week. Height is `min(150, 12 + 5 × weekly total)`. Zero weeks have no windows. The number is GitHub's visible calendar count, which can include anonymized contributions depending on profile settings. It isn't a measure of skill.

## Daily refresh

The morning run also reads GitHub's public REST endpoints for events, the user profile and repositories. Activity shows up to five recent pushes, creations, issues, releases and PR events, from the repositories in `data/projects.json`, grouped by UTC date, type and repository. Only identifiers and fixed labels are printed. No commit messages are used. Primary-language counts omit unclassified repositories. The last row of the stats panel uses the project names from that same file.

After approval and integration on the default branch, GitHub Actions can run on schedule or manually. The workflow uses the built-in token, stages only four paths, and skips empty commits. Failed generators keep their last valid files. Successful ones can still be saved. A failed step stays visible in Actions. The workflow has no push trigger. Branch protections may require an alternative review process.
