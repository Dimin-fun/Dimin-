# DIMIN brand and interface

[Interactive guide](http://localhost:3000/docs/brand) · [CSS tokens](../src/styles/tokens.css) · [Palette values](../src/config/brand.js)

## Artwork

The files supplied in the original handoff decode as PNGs. The three WebP filenames in the brief were absent from the project and the available download folders. The original PNGs remain byte-for-byte intact. The file with a .jpg extension has a PNG signature. There was no conversion, tracing, retouching, colour adjustment or image generation in Phase 02.

| Supplied filename                 | Project copy                               | Pixel format     | Placement                                                                        |
| --------------------------------- | ------------------------------------------ | ---------------- | -------------------------------------------------------------------------------- |
| Dimin Favicoin'.png               | [favicon.png](../public/brand/favicon.png) | 180 × 180 RGB    | Browser tab and fallback /favicon.ico                                            |
| `Dimin_Logo_transparent  png.png` | [mark.png](../public/brand/mark.png)       | 2048 × 2048 RGBA | Desktop and mobile headers, menu, footer, Docs, workspace sidebar, loading state |
| Dimin Logo.jpg                    | [square.png](../public/brand/square.png)   | 2048 × 2048 RGB  | Guide preview, Open Graph and Twitter summary image                              |

The alpha bounds of the mark are x 657–1402, y 616–1446 inclusive. The surrounding transparent margins are 657px left, 645px right, 616px top and 601px bottom. There are 4,024,634 fully transparent pixels, 9,677 partial-alpha pixels and 159,993 fully opaque pixels. The mark is displayed at a uniform 2.23× within a square CSS frame. The visible leaf tips remain inside the frame with room to spare. Use the `Mark` component without filters, shadows, stretching or replacement shapes. The full square stays uncropped.

The favicon's green ink spans approximately x 28–150, y 21–158 using a red-channel cutoff of 140. Its corners are #F9F4E4. The design retains this original cream variation. The square image has a lightly textured outer field. Corner samples clockwise from top left are #F9F2E4, #F8F6E7, #F9F5E6 and #F8F7E9.

For social sharing, configure the exact public HTTPS origin in `APP_ORIGIN` before building. The metadata uses that value first, then the Vercel host, then localhost:3000 for local previews. Remote cards require a publicly reachable host. The square logo is excluded from the ordinary first screen and fetched for its preview when the Logos tab is opened.

## Measured colours

Measured 8-bit RGB values from the original files. The transparent mark contains exactly one RGB triple at full opacity. The interior leaf sample (34–66% width, 32–49% height) confirmed it in 127,428 opaque green pixels. The green mask required G below 105, G−R above 20 and G−B above 15. The most frequent RGB triple in the outer tenth of the square occurred 625,229 times. This avoids choosing a single noisy edge pixel.

| Role         | CSS token   | Hex     | Use                                                    |
| ------------ | ----------- | ------- | ------------------------------------------------------ |
| Paper        | --paper     | #F9F6E6 | Measured cream page background                         |
| Leaf         | --leaf      | #284E2E | Measured green for primary actions, wordmark and focus |
| Forest       | --ink       | #132F20 | Headings, dark surfaces                                |
| Secondary    | --secondary | #506451 | Body copy and secondary controls                       |
| Soft sage    | --sage      | #E6EBD9 | Hover surfaces and selection                           |
| Border       | --line      | #D4D9C5 | Decorative rules                                       |
| Energy       | --energy    | #C5DE81 | Small accents on Forest                                |
| Soft surface | --surface   | #FFFDF4 | Fields, dialogs and scrolled header                    |
| Control edge | --edge      | #7B8974 | Visible boundaries of interactive controls             |
| Error        | --error     | #793F2C | Muted earth tone paired with explicit error text       |

Local sRGB contrast checks give 13.30:1 for Forest on Paper, 8.72:1 for Leaf on Paper, 5.90:1 for secondary text on Paper, 9.72:1 for Energy on Forest and 3.41:1 for the control edge on Paper. Reserve the pale decorative rule for separation. State labels always include readable text.

## Type and layout

- The local Geist Sans variable font supplies headings, body and actions. The hero uses weight 510, line height 1.045 and tightly spaced display type. It scales from 44 to 58px on mobile, 44 to 60px on tablets, and 80 to 100px from 1024px. Page titles range from 42 to 76px. Body copy scales from 16 to 19px with line height 1.58 and a 62ch reading measure.
- Geist Mono supplies 12–14px technical labels, colour values and metadata. Labels use 0.09em tracking. The main navigation uses 15px type. Compact UI text uses 13–14px.
- The rail is capped at 1280px with at least 20px mobile gutters. A 12-column grid becomes four columns at 760px and below. On compact desktops the hero uses seven columns for its title to preserve two lines. The header is sticky at 68px, with scroll padding for anchor targets.
- Tailwind theme thresholds at the default root size are 541px (compact), 761px (tablet), 921px (desktop navigation), 1024px (desktop type), 1200px (wide) and 1440px (canvas). CSS Modules use these boundaries for the relevant layouts.
- The spacing scale follows a 4px step from 4 to 64px, with fluid section spacing. Corner radii are 5, 9 and 14px. Elevation is reserved for the scrolled header, disclosures, transient feedback and dialogs.
- Motion uses 130, 220 and 360ms durations. Reduced motion removes transitions and loading animation. Use a 3px focus outline with a 4px gap and 44px control targets. Header, tooltip, toast and skip link layers are 10, 20, 30 and 40. Native dialogs use the browser top layer.

## Reusable components

All paths below are relative to [src/components/ui](../src/components/ui). Keep interactive state inside the client boundary. Server-rendered content can compose the presentational components.

| Module         | Exports                                                           | Usage                                                                                                  |
| -------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Button.jsx     | Button, IconButton, NavigationLink                                | Actions, named icon controls, active links and direct API navigation. Loading disables repeat actions. |
| Feedback.jsx   | SectionHeading, StatusIndicator, Skeleton, EmptyState, ErrorState | Heading levels, explicit status, accessible loading, empty content and retry                           |
| Fields.jsx     | Input, SearchField, Dropdown                                      | Visible labels, hint and error associations, search clearing and native selection                      |
| Disclosure.jsx | Tabs, Accordion                                                   | Arrow keys, Home and End for tabs, native details for disclosure                                       |
| Overlays.jsx   | Tooltip, Modal, Drawer, Toast                                     | Focus and hover help, native modal focus management, Escape dismissal and temporary feedback           |
| CopyButton.jsx | CopyButton                                                        | Clipboard success or a recoverable manual-copy message                                                 |
| DataTable.jsx  | DataTable                                                         | Caption, row headers, column headers and a scrollable region                                           |

Use the guide to filter real token values, test two opaque hexadecimal colours, inspect the font samples, download the three originals and open the square preview. The UI tests simulate clipboard success and rejection so they leave the user's clipboard intact.

With JavaScript disabled the guide provides the full colour table, both type samples and direct downloads. With scripting enabled the filters persist across tabs. Escape dismisses hover help, and dismissing clipboard feedback returns focus to the copy control. The contrast tool compares the unrounded ratio against 4.5 and uses `<4.50` for failing values that would round up to the threshold.
